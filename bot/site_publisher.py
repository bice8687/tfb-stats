"""Publishes the website's data file (season.json) to GitHub after games are logged.

When it runs:
  * a few seconds after every successful /log_game (the MMR tab needs a moment to recalculate)
  * when a scorekeeper runs /refresh
  * every 15 minutes, but only if the sheet changed since the last check

Every run reads Game_Log, the MMR tab and MMR_History_Log, builds season.json with
tfb_export, and validates it. If validation fails nothing is published: the site keeps
the last good file and the errors are posted in Discord. The GitHub token lives only in
the bot's environment (GITHUB_TOKEN); the website never sees it.

Settings (environment variables):
  GITHUB_TOKEN        fine-grained token with "Contents: read and write" on the site repo only
  GITHUB_REPO         e.g. bice8687/tfb-stats
  GITHUB_BRANCH       default: main
  GITHUB_DATA_PATH    default: docs/data/season.json
  SITE_REPORT_CHANNEL_ID  channel for export errors (default: DM to BOT_OWNER_ID)
  SITE_CHECK_MINUTES  default: 15
"""
from __future__ import annotations

import asyncio
import base64
import datetime as dt
import hashlib
import json
import logging
import os
from pathlib import Path

import aiohttp

import tfb_export

log = logging.getLogger("tfb-stats-bot.site")

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "").strip()
GITHUB_REPO = os.getenv("GITHUB_REPO", "").strip()
GITHUB_BRANCH = os.getenv("GITHUB_BRANCH", "main").strip()
GITHUB_API_URL = os.getenv("GITHUB_API_URL", "https://api.github.com").rstrip("/")
GITHUB_DATA_PATH = os.getenv("GITHUB_DATA_PATH", "docs/data/season.json").strip()
REPORT_CHANNEL_ID = int(os.getenv("SITE_REPORT_CHANNEL_ID", "0") or 0)
CHECK_MINUTES = max(5, int(os.getenv("SITE_CHECK_MINUTES", "15")))
LAST_GOOD = Path(os.getenv("SITE_LAST_GOOD_FILE", "site_data/season.json"))
# Fingerprint of the last file that actually reached GitHub. Kept apart from
# LAST_GOOD, which is also written when publishing is off.
PUBLISHED_MARK = LAST_GOOD.with_name("published.sha256")

# Tabs by sheet id first (survives renames), then by name.
TABS = {
    "game_log": (1000004, "Game_Log"),
    "mmr": (432938759, "MMR Season 1 (May 2nd, 2026 - TBD)"),
    "history": (3000001, "MMR_History_Log"),
}


def _now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _digest(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


class SitePublisher:
    def __init__(self, bot, sheets, sheet_url: str, owner_id: int):
        self.bot = bot
        self.sheets = sheets
        self.sheet_url = sheet_url
        self.owner_id = owner_id
        self.lock = asyncio.Lock()
        self.last_raw_digest: str | None = None
        self.last_content_digest: str | None = None
        self.last_result: str = "Not run yet."
        # asyncio only keeps weak references to tasks: hold them here so a
        # waiting background task can't be garbage-collected and vanish.
        self._tasks: set[asyncio.Task] = set()
        try:
            self.last_content_digest = PUBLISHED_MARK.read_text(encoding="utf-8").strip() or None
        except OSError:
            self.last_content_digest = None

    @property
    def configured(self) -> bool:
        return bool(GITHUB_TOKEN and GITHUB_REPO)

    # ------------------------------------------------------------------ reading
    def _read_tabs(self) -> dict[str, list[list[str]]]:
        sh = self.sheets.sh
        try:
            self.sheets.gc.set_timeout(30)  # a stuck Google request fails instead of hanging forever
        except Exception:  # noqa: BLE001
            pass
        out = {}
        for key, (gid, title) in TABS.items():
            try:
                ws = sh.get_worksheet_by_id(gid)
            except Exception:  # noqa: BLE001
                ws = sh.worksheet(title)
            out[key] = ws.get_all_values()
            log.info("Read %s: %d rows", key, len(out[key]))
        return out

    # ------------------------------------------------------------------ main entry
    async def run(self, reason: str, *, force: bool = False) -> str:
        """Build, validate and (if changed) publish. Returns a one-paragraph status."""
        async with self.lock:
            log.info("Website update started (%s)", reason)
            try:
                tabs = await asyncio.wait_for(asyncio.to_thread(self._read_tabs), timeout=150)
            except asyncio.TimeoutError:
                return await self._fail(reason, ["Reading the sheet took longer than 2.5 minutes."])
            except Exception as e:  # noqa: BLE001
                return await self._fail(reason, [f"Couldn't read the sheet: {e}"])

            raw_digest = await asyncio.to_thread(_digest, tabs)
            if not force and raw_digest == self.last_raw_digest:
                self.last_result = f"{reason}: sheet unchanged, nothing to publish."
                log.info(self.last_result)
                return self.last_result

            # Building is pure CPU and slow on a small server: do it off the
            # event loop so the bot keeps answering Discord meanwhile.
            payload, rep = await asyncio.to_thread(
                tfb_export.build_season, tabs["game_log"], tabs["mmr"], tabs["history"],
                generated_at=_now_iso(), sheet_url=self.sheet_url)
            del tabs
            log.info("Built season.json: %d games, %d players, %d error(s), %d note(s)",
                     payload["summary"]["total_games"], payload["summary"]["players"], len(rep.errors), len(rep.warnings))
            if not rep.ok:
                self.last_raw_digest = raw_digest  # don't re-report the same broken sheet every 15 min
                return await self._fail(reason, rep.errors, rep.warnings)

            content_digest = _digest({k: v for k, v in payload.items() if k != "generated_at"})
            self.last_raw_digest = raw_digest
            if not force and content_digest == self.last_content_digest:
                self.last_result = f"{reason}: no stats changed since the last publish, nothing to do."
                log.info(self.last_result)
                return self.last_result

            text = tfb_export.to_json(payload)
            if not self.configured:
                self._save_last_good(text)
                self.last_raw_digest = None  # try again once publishing is switched on
                self.last_result = (f"{reason}: built and validated ({payload['summary']['total_games']} games), "
                                    "but GITHUB_TOKEN / GITHUB_REPO aren't set, so it was only saved on the bot.")
                log.info(self.last_result)
                return self.last_result
            log.info("Built and checked season.json (%d bytes); uploading to GitHub", len(text))
            try:
                await self._push(text, f"Update stats: {reason} ({payload['summary']['total_games']} games)")
            except Exception as e:  # noqa: BLE001
                self.last_raw_digest = None  # retry on the next check
                return await self._fail(reason, [f"GitHub upload failed: {e}"])
            self._save_last_good(text)
            self.last_content_digest = content_digest
            try:
                PUBLISHED_MARK.write_text(content_digest, encoding="utf-8")
            except OSError:
                log.exception("Couldn't save the published fingerprint")
            warn = f" {len(rep.warnings)} data note(s)." if rep.warnings else ""
            self.last_result = (f"{reason}: published {payload['summary']['total_games']} games and "
                                f"{payload['summary']['players']} players.{warn} The site picks it up within about 2 minutes.")
            log.info(self.last_result)
            return self.last_result

    def _save_last_good(self, text: str) -> None:
        try:
            LAST_GOOD.parent.mkdir(parents=True, exist_ok=True)
            LAST_GOOD.write_text(text, encoding="utf-8")
        except OSError:
            log.exception("Couldn't save the local copy of season.json")

    # ------------------------------------------------------------------ GitHub
    async def _push(self, text: str, message: str) -> None:
        url = f"{GITHUB_API_URL}/repos/{GITHUB_REPO}/contents/{GITHUB_DATA_PATH}"
        headers = {
            "Authorization": f"Bearer {GITHUB_TOKEN}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "tfb-stats-bot",
        }
        timeout = aiohttp.ClientTimeout(total=30)
        async with aiohttp.ClientSession(headers=headers, timeout=timeout) as s:
            sha = None
            async with s.get(url, params={"ref": GITHUB_BRANCH}) as r:
                if r.status == 200:
                    sha = (await r.json()).get("sha")
                elif r.status != 404:
                    raise RuntimeError(f"HTTP {r.status} reading the current file: {(await r.text())[:200]}")
            body = {"message": message, "branch": GITHUB_BRANCH,
                    "content": base64.b64encode(text.encode("utf-8")).decode("ascii")}
            if sha:
                body["sha"] = sha
            async with s.put(url, json=body) as r:
                if r.status not in (200, 201):
                    raise RuntimeError(f"HTTP {r.status}: {(await r.text())[:200]}")

    # ------------------------------------------------------------------ reporting
    async def _fail(self, reason: str, errors: list[str], warnings: list[str] | None = None) -> str:
        lines = [f"**Website update failed** ({reason}). The site is still showing the last good data."]
        lines += [f"• {e}" for e in errors[:10]]
        if warnings:
            lines.append(f"_{len(warnings)} data note(s) as well._")
        msg = "\n".join(lines)[:1900]
        self.last_result = msg
        log.warning(msg)
        await self._report(msg)
        return msg

    async def _report(self, msg: str) -> None:
        try:
            if REPORT_CHANNEL_ID:
                ch = self.bot.get_channel(REPORT_CHANNEL_ID) or await self.bot.fetch_channel(REPORT_CHANNEL_ID)
                await ch.send(msg)
            else:
                user = self.bot.get_user(self.owner_id) or await self.bot.fetch_user(self.owner_id)
                await user.send(msg)
        except Exception:  # noqa: BLE001
            log.exception("Couldn't post the website error to Discord")

    # ------------------------------------------------------------------ schedules
    def _keep(self, coro) -> asyncio.Task:
        task = asyncio.create_task(coro)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return task

    def start(self) -> None:
        """Start the 15-minute check. Call once, from setup_hook."""
        self._keep(self.loop())

    async def loop(self) -> None:
        await self.bot.wait_until_ready()
        log.info("Website updater running (publishing %s, checks every %d min).",
                 "on" if self.configured else "off", CHECK_MINUTES)
        await asyncio.sleep(20)
        while not self.bot.is_closed():
            try:
                await self.run("scheduled check")
            except Exception:  # noqa: BLE001
                log.exception("Scheduled website update crashed")
            await asyncio.sleep(CHECK_MINUTES * 60)

    def after_log_game(self, game_id) -> None:
        async def later():
            await asyncio.sleep(15)  # let the sheet's formulas recalculate
            try:
                await self.run(f"game {game_id} logged")
            except Exception:  # noqa: BLE001
                log.exception("Website update after /log_game crashed")
        self._keep(later())

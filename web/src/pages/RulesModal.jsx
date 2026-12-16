import { AlertTriangle, Info } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { Modal } from "../components/ui.jsx";

export default function RulesModal({ open, onClose }) {
  const { raw } = useData();
  const r = raw.rules || {};
  const P = r.points;
  const sign = (n) => (n > 0 ? `+${n}` : `${n}`);
  const notes = (r.lines || []).filter((l) => !/^(Major|Coop|Minor)\s/i.test(l) && !/^(MVP|Winning Draft Captain)\s*=/i.test(l) && !/^Draw\s*=/i.test(l));

  return (
    <Modal open={open} onClose={onClose} title="Disclaimer & rules">
      {r.disclaimer && (
        <div className="mb-5 flex gap-3 rounded-lg border border-amber/40 bg-amber-soft p-3 text-sm text-amber">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <p>{r.disclaimer}</p>
        </div>
      )}

      <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-ink-200">MMR points</h3>
      {P ? (
        <table className="mb-2 w-full text-sm">
          <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400"><th className="py-1 text-left">Role</th><th className="py-1 text-right">Win, games 1–10</th><th className="py-1 text-right">Loss, games 1–10</th><th className="py-1 text-right">Win, 11+</th><th className="py-1 text-right">Loss, 11+</th></tr></thead>
          <tbody className="font-mono">
            {[["Major", "Major"], ["Coop", "Co-op"], ["Minor", "Minor"]].map(([k, label]) => (
              <tr key={k} className="border-t border-ink-800">
                <td className="py-1.5 font-sans">{label}</td>
                <td className="py-1.5 text-right text-win-ink">{sign(P[k].under10.W)}</td>
                <td className="py-1.5 text-right text-loss-ink">{sign(P[k].under10.L)}</td>
                <td className="py-1.5 text-right text-win-ink">{sign(P[k].over10.W)}</td>
                <td className="py-1.5 text-right text-loss-ink">{sign(P[k].over10.L)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <ul className="mb-5 space-y-1 text-sm text-ink-300">
        {(r.lines || []).filter((l) => /^(MVP|Winning Draft Captain|Draw)\s*=/i.test(l)).map((l) => <li key={l}>• {l}</li>)}
        {r.threshold_note && <li className="text-ink-400">• {r.threshold_note}</li>}
        <li className="text-ink-400">• Allied and Axis MMR each start at 1000; Total MMR is the two together plus MVP and captain bonuses, minus penalties.</li>
      </ul>

      {notes.length > 0 && (
        <>
          <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-ink-200">From the sheet</h3>
          <ul className="mb-5 space-y-2 text-sm text-ink-300">{notes.map((l) => <li key={l}>{l}</li>)}</ul>
        </>
      )}
      {r.tiebreak && (
        <p className="mb-5 text-sm text-ink-300"><span className="font-semibold text-ink-100">Rank tiebreakers:</span> {r.tiebreak}</p>
      )}

      <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-ink-200">How this site counts</h3>
      <ul className="mb-5 space-y-1 text-sm text-ink-300">
        <li>• MMR, rank, Major Wins, MVPs, captain wins and penalties are copied from the MMR tab.</li>
        <li>• Records, win rates, nations, roles and streaks come from Game_Log.</li>
        <li>• Win rate = wins ÷ (wins + losses). Draws don't count toward it. The number in brackets is the sample size.</li>
        <li>• Best/worst lists need 10+ games overall, or 3+ games for one nation, side or role.</li>
        <li>• A DNF is not counted as a game played. A draw ends a streak.</li>
      </ul>

      {raw.notices?.length > 0 && (
        <>
          <h3 className="mb-2 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-ink-200"><Info size={14} className="text-amber" />Data notes</h3>
          <ul className="space-y-1.5 text-xs text-ink-400">{raw.notices.map((n) => <li key={n}>• {n}</li>)}</ul>
        </>
      )}
    </Modal>
  );
}

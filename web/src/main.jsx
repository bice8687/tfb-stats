import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App.jsx";
import { DataProvider, BASE } from "./lib/data.jsx";
import { seasonBase, seasonFromPath } from "./lib/seasons.js";
import "./index.css";

// GitHub Pages deep links: 404.html sends /repo/player/X here as /repo/?/player/X.
// Put the real path back now. This runs after the page's assets have loaded, so
// their relative URLs are already resolved.
(function (l) {
  if (l.search[1] === "/") {
    const decoded = l.search.slice(1).split("&").map((s) => s.replace(/~and~/g, "&")).join("?");
    window.history.replaceState(null, "", l.pathname.slice(0, -1) + decoded + l.hash);
  }
})(window.location);

const useHash = import.meta.env.VITE_ROUTER === "hash";
const Router = useHash ? HashRouter : BrowserRouter;
// An archived season is the whole site under /season/<id>/. Read after the address is restored above.
const season = useHash ? null : seasonFromPath(window.location.pathname, BASE);
const routerProps = useHash ? {} : { basename: seasonBase(BASE, season).replace(/\/$/, "") || "/" };

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Router {...routerProps}>
      <DataProvider season={season}>
        <App />
      </DataProvider>
    </Router>
  </React.StrictMode>
);

import { useState } from "react";
import type { Wallet } from "./lib/genlayer";
import { CONTRACT, EXPLORER, NETWORK } from "./lib/genlayer";
import { short } from "./lib/format";
import { href, useRoute } from "./lib/route";
import Home from "./pages/Home";
import HearthPage from "./pages/HearthPage";
import ReportPage from "./pages/ReportPage";
import NewHearth from "./pages/NewHearth";

export default function App() {
  const route = useRoute();
  const [wallet, setWallet] = useState<Wallet | null>(null);

  return (
    <div className={`page-${route.page}`}>
      <div className="topbar"><header className="top">
        <a className="wordmark" href={href.home}>
          <svg className="mark" viewBox="0 0 24 28" aria-hidden="true"><path d="M12 1c4 6 10 9.5 10 17a10 10 0 0 1-20 0c0-4.3 2.2-7 4.3-9.2 0 3.6 1.4 5.7 3.6 6.4C8.5 9.5 10 5.2 12 1z" /></svg>
          Hearth
        </a>
        <nav className="nav" aria-label="Main">
          <a href={href.home} aria-current={route.page === "home" ? "page" : undefined}>Communities</a>
          <a href={href.found} aria-current={route.page === "new" ? "page" : undefined}>Start a community</a>
          {wallet ? <span className="net">{short(wallet.address)}</span> : <span className="net">GenLayer {NETWORK}</span>}
        </nav>
      </header></div>

      {route.page === "home" && <Home />}
      {route.page === "hearth" && <HearthPage key={route.id} id={route.id} wallet={wallet} onWallet={setWallet} />}
      {route.page === "report" && <ReportPage key={route.id} id={route.id} wallet={wallet} onWallet={setWallet} />}
      {route.page === "new" && <NewHearth wallet={wallet} onWallet={setWallet} />}

      <footer className="foot">
        <p>
          Contract <a href={`${EXPLORER}/address/${CONTRACT}`} target="_blank" rel="noreferrer">{short(CONTRACT ?? "0x")}</a> on
          GenLayer {NETWORK}, GenVM v0.4. Test GEN only. Every validator reads reported posts from GitHub's public API.{" "}
          <a href="https://github.com/moltaphet/Hearth" target="_blank" rel="noreferrer">Source</a>
        </p>
      </footer>
    </div>
  );
}

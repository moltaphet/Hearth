import { useCallback, useEffect, useState } from "react";
import type { Community, Report, Wallet } from "../lib/genlayer";
import { getHearth, getReport } from "../lib/genlayer";
import { date, gen, short } from "../lib/format";
import { href } from "../lib/route";
import { STAGE_TEXT, useWrite } from "../lib/useWrite";
import Case from "../components/Case";
import Connect from "../components/Connect";

type Props = { id: number; wallet: Wallet | null; onWallet: (w: Wallet) => void };

export default function ReportPage({ id, wallet, onWallet }: Props) {
  const [r, setR] = useState<Report | null>(null);
  const [h, setH] = useState<Community | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const rep = await getReport(id);
      setR(rep);
      setH(await getHearth(rep.hearth));
    } catch (e) {
      setLoadError(String(e).slice(0, 200));
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const w = useWrite(wallet, load);

  if (loadError) return <main><p className="error" role="alert">Report {id} could not be read from GenLayer: {loadError}. Reload to try again.</p></main>;
  if (!r || !h) return <main><p className="muted">Reading report {id} from GenLayer…</p></main>;

  const money = r.outcome === "strike"
    ? `${gen(r.slashed)} was slashed from @${r.accused_handle}'s stake and went to the reporter, with the ${gen(r.bond)} bond refunded.${r.removed ? " It was their last strike: they were removed and the rest of their stake returned." : ""}`
    : r.outcome === "warning" ? `The reporter's ${gen(r.bond)} bond was refunded. The warning stays on @${r.accused_handle}'s record.`
    : r.outcome === "deleted" ? `The reporter's ${gen(r.bond)} bond was refunded.`
    : r.outcome ? `The reporter's ${gen(r.bond)} bond went to @${r.accused_handle}.` : "";

  return (
    <main className="report-page">
      <a className="back" href={href.hearth(h.id)}>Back to {h.name}</a>
      <p className="r-no">Report {r.id}, filed {date(r.filed_at)} by {short(r.reporter)} against @{r.accused_handle}</p>
      <h1>{r.status === "OPEN" ? "Waiting for a ruling" : `Ruled ${date(r.ruled_at)}`}</h1>
      {r.note && <p className="r-note">The reporter's note: “{r.note}”</p>}

      <Case r={r} h={h} />

      {r.status === "RULED" && (
        <section className="r-detail" aria-label="Details">
          <p>{money}</p>
          <p className="muted">{r.llm
            ? "Every validator read the post, applied the rule and agreed on the ruling. The quote was checked against the post they read."
            : "Decided on the facts alone; no model was asked."}</p>
          {r.reasons.length > 1 && <ul className="reasons">{r.reasons.slice(1).map((x) => <li key={x}>{x}</li>)}</ul>}
        </section>
      )}

      {r.status === "OPEN" && (
        <section className="r-detail" aria-labelledby="ask">
          <h2 id="ask">Ask for the ruling</h2>
          <p>Anyone can ask. Every validator reads the post on GitHub, checks it is by @{r.accused_handle} and judges it under rule {r.rule_id}. It takes about a minute.</p>
          {!wallet && <Connect onWallet={onWallet} why="Connect to ask the validators for the ruling." />}
          {wallet && <button type="button" className="btn btn-primary" disabled={w.busy} onClick={() => w.run("Ruled. The ruling is above.", "rule", [r.id])}>Ask for the ruling</button>}
          {w.stage && <p className="stage" role="status">{STAGE_TEXT[w.stage]}…</p>}
          {w.error && <p className="error" role="alert">{w.error}</p>}
          {w.notice && <p className="notice" role="status">{w.notice}</p>}
        </section>
      )}
    </main>
  );
}

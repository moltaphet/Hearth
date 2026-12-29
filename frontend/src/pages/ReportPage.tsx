import { useCallback, useEffect, useState } from "react";
import type { Community, Report, Wallet } from "../lib/genlayer";
import { getHearth, getReport } from "../lib/genlayer";
import { date, gen, OUTCOME, short } from "../lib/format";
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

  const refund = r.outcome === "strike" || r.outcome === "warning" || r.outcome === "deleted" || r.outcome === "edited" || r.outcome === "expired";
  const title = r.outcome === "deleted" ? "Deleted before the ruling"
    : r.outcome === "edited" ? "Edited after the report"
    : r.outcome === "dismissed" ? "Report dismissed"
    : r.outcome === "expired" ? "Closed without a ruling"
    : r.outcome ? `${OUTCOME[r.outcome].word} under rule ${r.rule_id}` : `Waiting for a ruling under rule ${r.rule_id}`;

  return (
    <main className="report-page">
      <a className="back" href={href.hearth(h.id)}>Back to {h.name}</a>
      <p className="r-no">Report {r.id}, filed {date(r.filed_at)} by {short(r.reporter)} against @{r.accused_handle}</p>
      <h1 className={`out-${r.outcome || "open"}`}>{title}</h1>
      {r.note && <p className="r-note">The reporter's note: “{r.note}”</p>}

      <Case r={r} h={h} verdict={false} />

      {r.status === "RULED" && (
        <section className="r-detail settle" aria-labelledby="settle">
          <div>
            <h2 id="settle">Who was paid</h2>
            <dl className="ledger">
              <div><dt>Reporter {short(r.reporter)}</dt><dd>{gen((refund ? r.bond : 0n) + r.slashed)}</dd>
                <dd className="why">{r.outcome === "strike" ? `${gen(r.bond)} bond back and ${gen(r.slashed)} slashed from the stake` : refund ? "Bond back" : "Lost the bond"}</dd></div>
              <div><dt>@{r.accused_handle}</dt><dd>{refund ? (r.slashed ? `−${gen(r.slashed)}` : gen(0n)) : gen(r.bond)}</dd>
                <dd className="why">{r.outcome === "strike" ? (r.removed ? "Last strike: removed, the rest of the stake returned" : "Taken from the stake, plus a strike on the record") : r.outcome === "warning" ? "A warning on the record" : refund ? "Nothing changes" : "The reporter's bond"}</dd></div>
            </dl>
          </div>
          <div>
            <h2>How it was decided</h2>
            <p>{r.llm
              ? "Every validator read the comment, applied this one rule and had to agree on the outcome. The quote was checked against the comment they read."
              : r.outcome === "expired" ? "It was not. Validators could not reach a ruling within 30 days." : "On the facts alone. No model was asked."}</p>
            <p className="muted">Ruled {date(r.ruled_at)}.</p>
            {r.reasons.length > 1 && <ul className="reasons">{r.reasons.slice(1).map((x) => <li key={x}>{x}</li>)}</ul>}
          </div>
        </section>
      )}

      {r.status === "OPEN" && (
        <section className="r-detail" aria-labelledby="ask">
          <h2 id="ask">Ask for the ruling</h2>
          <p>Anyone can ask. Every validator reads the post on GitHub, checks it is by @{r.accused_handle} and judges it under rule {r.rule_id}. It takes about a minute.</p>
          {!wallet && <Connect onWallet={onWallet} why="Connect to ask the validators for the ruling." />}
          {wallet && <button type="button" className="btn btn-primary" disabled={w.busy} onClick={() => w.run("Ruled. The ruling is above.", "rule", [r.id])}>Ask for the ruling</button>}
          {wallet && Date.now() / 1000 > r.filed_at + 30 * 86_400 && <button type="button" className="btn" disabled={w.busy} onClick={() => w.run("Closed. The reporter's bond is theirs to claim.", "expire", [r.id])}>Close without a ruling</button>}
          {w.stage && <p className="stage" role="status">{STAGE_TEXT[w.stage]}…</p>}
          {w.error && <p className="error" role="alert">{w.error}</p>}
          {w.notice && <p className="notice" role="status">{w.notice}</p>}
        </section>
      )}
    </main>
  );
}

import { useCallback, useEffect, useState } from "react";
import type { Community, Member, Report, Wallet } from "../lib/genlayer";
import { addTestGen, claimableOf, getBalance, getHearth, GEN, membersOf, reportsOf } from "../lib/genlayer";
import { date, day, gen, OUTCOME, short } from "../lib/format";
import { href } from "../lib/route";
import { STAGE_TEXT, useWrite } from "../lib/useWrite";
import Connect from "../components/Connect";

type Props = { id: number; wallet: Wallet | null; onWallet: (w: Wallet) => void };

export default function HearthPage({ id, wallet, onWallet }: Props) {
  const [h, setH] = useState<Community | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [owed, setOwed] = useState<bigint>(0n);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [proof, setProof] = useState("");
  const [accused, setAccused] = useState("");
  const [postUrl, setPostUrl] = useState("");
  const [ruleId, setRuleId] = useState("1");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      setH(await getHearth(id));
      setMembers(await membersOf(id));
      setReports(await reportsOf(id));
      if (wallet) {
        setBalance(await getBalance(wallet.address));
        setOwed(await claimableOf(wallet.address));
      }
    } catch (e) {
      setLoadError(String(e).slice(0, 200));
    }
  }, [id, wallet]);
  useEffect(() => { load(); }, [load]);
  const w = useWrite(wallet, load);

  if (loadError) return <main><p className="error" role="alert">Community {id} could not be read from GenLayer: {loadError}. Reload to try again.</p></main>;
  if (!h) return <main><p className="muted">Reading the rulebook from GenLayer…</p></main>;

  const me = wallet?.address.toLowerCase() ?? "";
  const mine = members?.find((m) => m.address === me && m.status === "ACTIVE");
  const reportable = (members ?? []).filter((m) => m.status === "ACTIVE" && m.handle && m.address !== me);
  const byRule = (rid: string) => (reports ?? []).filter((r) => r.rule_id === rid);
  const active = (members ?? []).filter((m) => m.status === "ACTIVE");
  const gone = (members ?? []).filter((m) => m.status !== "ACTIVE");

  return (
    <main className="hearth-page">
      <a className="back" href={href.home}>All communities</a>
      <header className="h-head">
        <h1>{h.name}</h1>
        <p className="h-terms">
          Founded {day(h.created_at)} by {short(h.founder)}. Members stake {gen(h.join_stake)}; a report costs {gen(h.report_bond)}.
          A strike slashes {h.slash_bps / 100}% of the stake, {h.strikes_to_remove} strike{h.strikes_to_remove === 1 ? "" : "s"} remove a member
          {h.warnings_to_strike ? `, and ${h.warnings_to_strike} warnings make a strike` : ""}. Strikes and warnings fade after {h.decay_days} days.
        </p>
        <p className="h-spaces">Posts are read from {h.spaces.map((s, i) => <span key={s}>{i ? ", " : ""}<a href={`https://github.com/${s}/issues`} target="_blank" rel="noreferrer">{s}</a></span>)}.</p>
      </header>

      <div className="h-grid">
      <section className="rulebook" aria-labelledby="rules">
        <h2 id="rules">The rules</h2>
        {!reports && <p className="muted loading">Reading the rulings under each rule…</p>}
        <ol className="rules">
          {h.rules.map((rule) => {
            const cases = byRule(rule.id);
            const current = rule.versions.at(-1)!;
            return (
              <li key={rule.id} className="rule">
                <span className="rule-no">{rule.id}</span>
                <div className="rule-body">
                  <p className="rule-text">{current.text}</p>
                  {rule.versions.length > 1 && (
                    <details className="versions">
                      <summary>Amended {rule.versions.length === 2 ? "once" : `${rule.versions.length - 1} times`}. Older posts are judged by the older text.</summary>
                      <ol>{rule.versions.map((v) => <li key={v.v}><span className="muted">Version {v.v}, from {date(v.from)}:</span> {v.text}</li>)}</ol>
                    </details>
                  )}
                  {cases.length > 0 && (
                    <ul className="case-law" aria-label={`Rulings under rule ${rule.id}`}>
                      {cases.map((r) => (
                        <li key={r.id} className={`out-${r.outcome || "open"}`}>
                          <a href={href.report(r.id)}>
                            <span className="cl-word">{r.outcome ? OUTCOME[r.outcome].word : "Open"}</span>
                            <span className="cl-quote">{r.quote ? `“${r.quote}”` : r.status === "OPEN" ? `Reported ${day(r.filed_at)}, waiting for a ruling` : r.reasons[0] ?? ""}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <aside className="h-side">
      <section className="you" aria-labelledby="you">
        <h2 id="you">{mine ? "Your membership" : "Join"}</h2>
        {!wallet && <Connect onWallet={onWallet} why="Connect to join, report a post or ask for a ruling. Every step is a GenLayer transaction." />}
        {wallet && (
          <p className="hint">You are {short(wallet.address)}. Balance {balance === null ? "…" : gen(balance)}.{" "}
            {wallet.kind === "temporary" && <button type="button" className="link" onClick={async () => { await addTestGen(wallet.address, 5n * GEN); load(); }}>Add 5 test GEN</button>}</p>
        )}
        {wallet && owed > 0n && (
          <div className="panel claim">
            <p><b>{gen(owed)}</b> is yours to claim.</p>
            <button type="button" className="btn btn-primary" disabled={w.busy}
              onClick={() => w.run("Claimed. The GEN is in your wallet.", "claim", [], 0n, [wallet.address])}>Claim {gen(owed)}</button>
          </div>
        )}

        {wallet && !mine && (
          <form className="panel" onSubmit={(e) => { e.preventDefault(); w.run("You joined. Welcome in.", "join", [h.id, proof.trim()], h.join_stake); }}>
            <p>To be answerable for what you post, prove your GitHub handle: comment anywhere on GitHub with exactly this text, then paste the comment's link.</p>
            <p className="proof-text"><code>Joining {h.name} as {me}</code></p>
            <label>Link to your comment <span className="hint">(optional: without it you can report, but nothing you post can be attributed to you)</span>
              <input value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://github.com/owner/repo/issues/1#issuecomment-…" />
            </label>
            <button type="submit" className="btn btn-primary" disabled={w.busy}>Join and stake {gen(h.join_stake)}</button>
          </form>
        )}

        {wallet && mine && (
          <>
            <p className="standing-line">
              {mine.handle ? <>Registered as <b>@{mine.handle}</b>. </> : "No handle registered. "}
              Stake {gen(mine.stake)}, {mine.active_strikes} active strike{mine.active_strikes === 1 ? "" : "s"}, {mine.active_warnings} active warning{mine.active_warnings === 1 ? "" : "s"}.
            </p>
            <form className="panel" onSubmit={(e) => { e.preventDefault(); w.run("Reported. Anyone can now ask for the ruling.", "report", [h.id, accused, postUrl.trim(), ruleId, note], h.report_bond); }}>
              <h3>Report a comment</h3>
              <label>Member
                <select value={accused} onChange={(e) => setAccused(e.target.value)} required>
                  <option value="">Choose a member</option>
                  {reportable.map((m) => <option key={m.address} value={m.address}>@{m.handle} ({short(m.address)})</option>)}
                </select>
              </label>
              <label>Link to the comment on GitHub
                <input value={postUrl} onChange={(e) => setPostUrl(e.target.value)} required placeholder={`https://github.com/${h.spaces[0]}/issues/1#issuecomment-…`} />
              </label>
              <label>The rule it breaks
                <select value={ruleId} onChange={(e) => setRuleId(e.target.value)}>
                  {h.rules.map((r) => <option key={r.id} value={r.id}>{r.id}. {r.versions.at(-1)!.text.slice(0, 70)}</option>)}
                </select>
              </label>
              <label>Note for the other members <span className="hint">(shown on the report; validators judge the post, not the note)</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} />
              </label>
              <p className="hint">If the report fails, your {gen(h.report_bond)} bond goes to the member you reported.</p>
              <button type="submit" className="btn btn-primary" disabled={w.busy || !accused || !postUrl}>Report and post {gen(h.report_bond)}</button>
            </form>
            <p className="hint leave">
              <button type="button" className="link" disabled={w.busy || mine.open_against > 0}
                onClick={() => w.run("You left. Your stake is ready to claim.", "leave", [h.id])}>Leave and take back {gen(mine.stake)}</button>
              {mine.open_against > 0 && " You can leave once the reports against you are ruled."}
            </p>
          </>
        )}
        {w.stage && <p className="stage" role="status">{STAGE_TEXT[w.stage]}…</p>}
        {w.error && <p className="error" role="alert">{w.error}</p>}
        {w.notice && <p className="notice" role="status">{w.notice}</p>}
      </section>

      <section className="roster" aria-labelledby="roster">
        <h2 id="roster">Members</h2>
        {!members && <p className="muted">Reading members…</p>}
        {members?.length === 0 && <p className="muted">Nobody has joined yet.</p>}
        <ul className="members">
          {[...active, ...gone].map((m) => (
            <li key={m.address} className={`m-${m.status.toLowerCase()}`}>
              <span className="m-who">{m.handle ? `@${m.handle}` : short(m.address)}<span className="muted">{m.handle ? ` ${short(m.address)}` : ""}</span></span>
              <span className="notches" role="img" aria-label={`${m.active_strikes} of ${h.strikes_to_remove} strikes`}>
                {Array.from({ length: h.strikes_to_remove }, (_, i) => <span key={i} className={i < m.active_strikes ? "on" : ""} />)}
              </span>
              <span className="m-state">
                {m.status === "ACTIVE" ? `${gen(m.stake)} staked${m.active_warnings ? `, ${m.active_warnings} warning${m.active_warnings === 1 ? "" : "s"}` : ""}` : m.status === "REMOVED" ? "Removed by a ruling" : "Left"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      </aside>
      </div>
    </main>
  );
}

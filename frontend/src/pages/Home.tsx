import { useEffect, useState } from "react";
import type { Community, Report } from "../lib/genlayer";
import { listHearths, reportsOf } from "../lib/genlayer";
import { gen } from "../lib/format";
import { href } from "../lib/route";
import Case from "../components/Case";

export default function Home() {
  const [hearths, setHearths] = useState<Community[] | null>(null);
  const [featured, setFeatured] = useState<{ r: Report; h: Community } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const hs = await listHearths();
        setHearths(hs);
        // The hero shows a real case: the newest strike on a post short enough to read whole, else the
        // newest strike, else the newest ruling.
        for (const h of hs) {
          const rs = await reportsOf(h.id);
          const strikes = rs.filter((r) => r.outcome === "strike" && r.quote);
          const pick = strikes.find((r) => (r.post?.text.length ?? 0) <= 280) ?? strikes[0] ?? rs.find((r) => r.status === "RULED");
          if (pick) { setFeatured({ r: pick, h }); break; }
        }
      } catch (e) {
        setError(String(e).slice(0, 200));
      }
    })();
  }, []);

  return (
    <main className="home">
      <section className="hero">
        <div className="wrap hero-grid">
          <h1>House rules that bind the mods too.</h1>
          <div>
            <p className="lede">
              A community writes its rules in plain English and members stake to join. When someone reports a comment,
              GenLayer validators read it on GitHub and rule on it. To punish anyone, they must quote the exact words
              that break the rule.
            </p>
            <div className="actions">
              <a className="btn btn-light" href={featured ? href.hearth(featured.h.id) : href.found}>{featured ? "Read the demo rulebook" : "Start a community"}</a>
              <a className="btn-text" href="#how" onClick={(e) => { e.preventDefault(); document.getElementById("how")?.scrollIntoView({ behavior: "smooth" }); }}>How a report is ruled</a>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
      <section className="featured" aria-label="A real ruling">
        {featured
          ? <><Case r={featured.r} h={featured.h} />
              <p className="featured-link">A real ruling from {featured.h.name}. <a href={href.report(featured.r.id)}>See who was paid</a></p></>
          : <div className="case case-wait"><p className="muted">{error ? "The latest ruling could not be read." : hearths ? "The first ruling will appear here." : "Reading the latest ruling from GenLayer…"}</p></div>}
      </section>

      <section className="communities" aria-labelledby="communities">
        <div className="section-head">
          <h2 id="communities">Communities</h2>
          <a href={href.found}>Start a community</a>
        </div>
        {error && <p className="error" role="alert">The communities could not be read from GenLayer: {error}. Reload to try again.</p>}
        {!hearths && !error && <p className="muted">Reading communities from GenLayer…</p>}
        {hearths?.length === 0 && <p className="muted">There are no communities yet. <a href={href.found}>Start the first one.</a></p>}
        <ul className="hearth-list">
          {hearths?.map((h) => (
            <li key={h.id}>
              <a href={href.hearth(h.id)}>
                <span className="hl-name">{h.name}</span>
                <span className="hl-meta">{h.rules.length} rules, {h.member_count} member{h.member_count === 1 ? "" : "s"}, {h.report_count} report{h.report_count === 1 ? "" : "s"}</span>
                <span className="hl-terms">{gen(h.join_stake)} to join, {h.slash_bps / 100}% per strike, out at {h.strikes_to_remove}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section id="how" className="how" aria-labelledby="how-title">
        <h2 id="how-title">How a report is ruled</h2>
        <ol className="steps">
          <li><b>A member reports a post under one rule</b> and puts up a small bond. Moderators file reports the same way; nobody can punish on their own.</li>
          <li><b>Validators read the post on GitHub.</b> If it was deleted, or edited clean after the report, the bond is refunded. A post by someone else, last written before the member joined, or older than the rule is dismissed without asking a model.</li>
          <li><b>They judge it under the rule as it read when it was written.</b> Rules can be amended, but never reach back. Editing a post counts as writing it again.</li>
          <li><b>Each validator's model picks no violation, warning or strike,</b> and they have to agree. A warning or strike must quote words that are really in the post.</li>
          <li><b>Settlement follows the community's ladder.</b> A strike slashes part of the stake to the reporter; enough warnings become a strike; enough strikes remove the member. A report that fails pays its bond to the accused.</li>
        </ol>
      </section>
      </div>
    </main>
  );
}

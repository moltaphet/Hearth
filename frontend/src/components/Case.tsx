import type { Community, Report } from "../lib/genlayer";
import { date, OUTCOME, ruleText, splitQuote } from "../lib/format";

type Props = { r: Report; h: Community; size?: "full" | "brief" };

/** A ruling as a case: the rule as it read when the post was written, the post with the words the
 *  validators quoted marked in place, and the ruling. */
export default function Case({ r, h, size = "full" }: Props) {
  const rule = h.rules.find((x) => x.id === r.rule_id);
  const version = r.rule_version || rule?.versions.at(-1)?.v || 1;
  const text = ruleText(rule, version);
  const amended = rule && rule.versions.length > version;
  const parts = r.post ? splitQuote(r.post.text, r.quote) : null;
  const outcome = r.outcome ? OUTCOME[r.outcome] : null;
  const body = r.post?.text ?? "";
  const shown = size === "brief" && body.length > 280 && !parts ? body.slice(0, 280) + "…" : body;

  return (
    <article className={`case case-${size} out-${r.outcome || "open"}`}>
      <div className="case-rule">
        <span className="rule-no">{r.rule_id}</span>
        <div>
          <p className="rule-text">{text}</p>
          <p className="case-meta">
            Rule {r.rule_id}{r.rule_version ? `, version ${version}` : ""}{amended ? ", since amended" : ""}
          </p>
        </div>
      </div>

      <blockquote className="post">
        {r.post ? (
          parts
            ? <p className="post-text">{parts[0]}<mark>{parts[1]}</mark>{parts[2]}</p>
            : <p className="post-text">{shown}</p>
        ) : (
          <p className="post-text post-gone">{r.status === "OPEN" ? "The validators read the post when someone asks for a ruling." : "The post no longer exists."}</p>
        )}
        <footer className="case-meta">
          {r.post ? <>@{r.post.author}, {date(r.post.created_at)}. </> : <>@{r.accused_handle}. </>}
          <a href={r.post_url} target="_blank" rel="noreferrer">Open on GitHub</a>
        </footer>
      </blockquote>

      <div className="ruling">
        <p className="ruling-word">{outcome ? outcome.word : "Waiting for a ruling"}{r.escalated ? `, escalated after ${h.warnings_to_strike} warnings` : ""}</p>
        {size === "full" && outcome && <p className="ruling-line">{outcome.line}</p>}
        {r.reasons[0] && <p className="ruling-reason">{r.reasons[0]}</p>}
      </div>
    </article>
  );
}

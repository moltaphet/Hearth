import type { Community, Report } from "../lib/genlayer";
import { date, OUTCOME, ruleText, splitQuote } from "../lib/format";

type Props = { r: Report; h: Community; verdict?: boolean };

const CONTEXT = 160;   // characters kept on each side of the quoted words; the whole post is one link away

/** The words around the quote, cut at a space, so one long post cannot push the violation off the screen. */
function around(before: string, after: string): [string, string] {
  const b = before.length > CONTEXT ? "[…] " + before.slice(-CONTEXT).replace(/^\S*\s+/, "") : before;
  const a = after.length > CONTEXT ? after.slice(0, CONTEXT).replace(/\s+\S*$/, "") + " […]" : after;
  return [b, a];
}

/** A ruling as a case: the rule as it read when the post was written, the post with the words the
 *  validators quoted marked in place, and the ruling. */
export default function Case({ r, h, verdict = true }: Props) {
  const rule = h.rules.find((x) => x.id === r.rule_id);
  const version = r.rule_version || rule?.versions.at(-1)?.v || 1;
  const text = ruleText(rule, version);
  const amended = rule && rule.versions.length > version;
  const parts = r.post ? splitQuote(r.post.text, r.quote) : null;
  const [before, after] = parts ? around(parts[0], parts[2]) : ["", ""];
  const outcome = r.outcome ? OUTCOME[r.outcome] : null;

  return (
    <article className={`case out-${r.outcome || "open"}`}>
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
            ? <p className="post-text">{before}<mark>{parts[1]}</mark>{after}</p>
            : <p className="post-text">{r.post.text}</p>
        ) : (
          <p className="post-text post-gone">{r.status === "OPEN" ? "The validators read the post when someone asks for a ruling." : "The post no longer exists."}</p>
        )}
        <footer className="case-meta">
          {r.post ? <>@{r.post.author}, {date(r.post.created_at)}{r.post.edited_at ? `, edited ${date(r.post.edited_at)}` : ""}. </> : <>@{r.accused_handle}. </>}
          <a href={r.post_url} target="_blank" rel="noreferrer">Open on GitHub</a>
        </footer>
      </blockquote>

      <div className="ruling">
        {verdict && <p className="ruling-word">{outcome ? outcome.word : "Waiting for a ruling"}{r.escalated ? `, escalated after ${h.warnings_to_strike} warnings` : ""}</p>}
        {r.reasons[0] && <p className="ruling-reason">{r.reasons[0].charAt(0).toUpperCase() + r.reasons[0].slice(1)}</p>}
      </div>
    </article>
  );
}

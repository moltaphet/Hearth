import { GEN } from "./genlayer";
import type { Outcome, Rule } from "./genlayer";

export function gen(amount: bigint, digits = 3): string {
  const whole = amount / GEN;
  const frac = Number(amount % GEN) / 1e18;
  return `${(Number(whole) + frac).toLocaleString("en-US", { maximumFractionDigits: digits })} GEN`;
}

export function short(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function date(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
  }) + " UTC";
}

export function day(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const OUTCOME: Record<Exclude<Outcome, "">, { word: string; line: string }> = {
  strike: { word: "Strike", line: "The post breaks the rule. Part of the member's stake goes to the reporter." },
  warning: { word: "Warning", line: "The post arguably breaks the rule. The reporter's bond is refunded and the warning goes on the record." },
  no_violation: { word: "No violation", line: "The post doesn't break this rule. The reporter's bond goes to the accused." },
  deleted: { word: "Deleted", line: "The post was deleted before the ruling. Deleting counts as self-moderation, so the bond is refunded." },
  edited: { word: "Edited", line: "The post was edited after it was reported and no longer breaks the rule. The bond is refunded, so cleaning up a post earns nothing." },
  dismissed: { word: "Dismissed", line: "The facts didn't fit the report, so no model was asked. The reporter's bond goes to the accused." },
  expired: { word: "Expired", line: "Validators could not reach a ruling within 30 days, so nobody was judged and the bond is refunded." },
};

export function ruleText(rule: Rule | undefined, version?: number): string {
  if (!rule) return "";
  const v = version ? rule.versions.find((x) => x.v === version) : rule.versions.at(-1);
  return (v ?? rule.versions.at(-1))?.text ?? "";
}

/** Split the post so the quoted words, found ignoring case and spacing, can be marked. */
export function splitQuote(text: string, quote: string): [string, string, string] | null {
  if (!quote) return null;
  const words = quote.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const m = new RegExp(words.join("\\s+"), "i").exec(text);
  if (!m) return null;
  return [text.slice(0, m.index), m[0], text.slice(m.index + m[0].length)];
}

// GenLayer access for Hearth (genlayer-js 2.0.0, Consensus v0.6).
//
// - every write carries fees from estimateTransactionFeesForWrite;
// - a transaction counts as done only when isSuccessful(tx): status
//   ACCEPTED/FINALIZED and execution FINISHED_WITH_RETURN;
// - time comes from the contract's get_time() view, never the local clock.

import { createAccount, createClient, encodeExternalMessageFeeParams, generatePrivateKey, isSuccessful } from "genlayer-js";
import { studioDevnet, studionet } from "genlayer-js/chains";

export const CONTRACT = import.meta.env.VITE_HEARTH_ADDRESS as `0x${string}`;
export const GEN = 10n ** 18n;
export const NETWORK = (import.meta.env.VITE_HEARTH_NETWORK as string) === "studio-dev" ? "studio-dev" : "studionet";
const CHAIN = NETWORK === "studio-dev" ? studioDevnet : studionet;
export const EXPLORER = NETWORK === "studio-dev" ? "https://explorer-studio-dev.genlayer.com" : "https://explorer-studio.genlayer.com";

const BURNER_KEY = "hearth.burnerKey";

type Client = ReturnType<typeof createClient>;
export type WalletKind = "metamask" | "temporary";

export interface Wallet {
  kind: WalletKind;
  address: `0x${string}`;
  client: Client;
}

const reader = createClient({ chain: CHAIN, account: createAccount(generatePrivateKey()) });

declare global {
  interface Window {
    ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
  }
}

export function hasInjectedWallet(): boolean {
  return typeof window !== "undefined" && !!window.ethereum;
}

export async function connectMetaMask(): Promise<Wallet> {
  if (!window.ethereum) throw new Error("No browser wallet found. Install MetaMask or use a temporary account.");
  const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
  const address = accounts[0] as `0x${string}`;
  const client = createClient({ chain: CHAIN, account: address, provider: window.ethereum as never });
  await client.connect(NETWORK === "studio-dev" ? "studioDevnet" as never : "studionet");
  return { kind: "metamask", address, client };
}

export function openTemporaryAccount(): Wallet {
  let key = localStorage.getItem(BURNER_KEY) as `0x${string}` | null;
  if (!key) {
    key = generatePrivateKey();
    localStorage.setItem(BURNER_KEY, key);
  }
  const account = createAccount(key);
  return { kind: "temporary", address: account.address, client: createClient({ chain: CHAIN, account }) };
}

// ---------------------------------------------------------------- reads

const RATE_LIMITED = /rate limit|-32029|-32429|\b429\b/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Studio limits requests per IP (about 30 a minute). Reads are safe to repeat, so a rate-limited
// read waits and tries again instead of failing the page.
async function read<T>(functionName: string, args: unknown[] = []): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return (await reader.readContract({ address: CONTRACT, functionName, args: args as never })) as T;
    } catch (err) {
      if (attempt >= 4 || !RATE_LIMITED.test(String(err))) throw err;
      await sleep(8000 * (attempt + 1));
    }
  }
}

function plain(value: unknown): unknown {
  if (value instanceof Map) return Object.fromEntries([...value.entries()].map(([k, v]) => [k, plain(v)]));
  if (Array.isArray(value)) return value.map(plain);
  return value;
}
const big = (v: unknown) => (typeof v === "bigint" ? v : BigInt(String(v ?? 0)));
const num = (v: unknown) => Number(v ?? 0);

export interface RuleVersion { v: number; text: string; from: number }
export interface Rule { id: string; versions: RuleVersion[] }
export interface Community {
  id: number; founder: string; name: string; spaces: string[]; rules: Rule[]; join_stake: bigint; report_bond: bigint;
  slash_bps: number; strikes_to_remove: number; warnings_to_strike: number; decay_days: number;
  member_count: number; report_count: number; created_at: number;
}
export type MemberStatus = "ACTIVE" | "LEFT" | "REMOVED";
export interface Member {
  address: string; stake: bigint; handle: string; joined_at: number; status: MemberStatus; strikes: number[]; warnings: number[];
  active_strikes: number; active_warnings: number; open_against: number;
}
export type Outcome = "" | "no_violation" | "warning" | "strike" | "deleted" | "edited" | "dismissed" | "expired";
export interface Post { author: string; created_at: number; edited_at: number; text: string }
export interface Report {
  id: number; hearth: number; reporter: string; accused: string; accused_handle: string; post_url: string; rule_id: string;
  note: string; bond: bigint; filed_at: number; status: "OPEN" | "RULED"; outcome: Outcome; escalated: boolean; llm: boolean;
  rule_version: number; post: Post | null; quote: string; reasons: string[]; slashed: bigint; removed: boolean; ruled_at: number;
}

type Obj = { [k: string]: unknown };
const strs = (v: unknown) => ((v as unknown[]) ?? []).map(String);
const nums = (v: unknown) => ((v as unknown[]) ?? []).map(num);

function toCommunity(raw: unknown): Community {
  const h = plain(raw) as Obj;
  return {
    id: num(h.id), founder: String(h.founder), name: String(h.name), spaces: strs(h.spaces),
    rules: ((h.rules as Obj[]) ?? []).map((r) => ({ id: String(r.id), versions: ((r.versions as Obj[]) ?? []).map((v) => ({ v: num(v.v), text: String(v.text), from: num(v.from) })) })),
    join_stake: big(h.join_stake), report_bond: big(h.report_bond), slash_bps: num(h.slash_bps),
    strikes_to_remove: num(h.strikes_to_remove), warnings_to_strike: num(h.warnings_to_strike), decay_days: num(h.decay_days),
    member_count: num(h.member_count), report_count: num(h.report_count), created_at: num(h.created_at),
  };
}

function toMember(raw: unknown): Member {
  const m = plain(raw) as Obj;
  return {
    address: String(m.address), stake: big(m.stake), handle: String(m.handle ?? ""), joined_at: num(m.joined_at),
    status: String(m.status) as MemberStatus, strikes: nums(m.strikes), warnings: nums(m.warnings),
    active_strikes: num(m.active_strikes), active_warnings: num(m.active_warnings), open_against: num(m.open_against),
  };
}

function toReport(raw: unknown): Report {
  const r = plain(raw) as Obj;
  const p = r.post as Obj | null;
  return {
    id: num(r.id), hearth: num(r.hearth), reporter: String(r.reporter), accused: String(r.accused),
    accused_handle: String(r.accused_handle ?? ""), post_url: String(r.post_url), rule_id: String(r.rule_id), note: String(r.note ?? ""),
    bond: big(r.bond), filed_at: num(r.filed_at), status: String(r.status) as Report["status"], outcome: String(r.outcome ?? "") as Outcome,
    escalated: Boolean(r.escalated), llm: Boolean(r.llm), rule_version: num(r.rule_version),
    post: p ? { author: String(p.author), created_at: num(p.created_at), edited_at: num(p.edited_at), text: String(p.text ?? "") } : null,
    quote: String(r.quote ?? ""), reasons: strs(r.reasons), slashed: big(r.slashed), removed: Boolean(r.removed), ruled_at: num(r.ruled_at),
  };
}

export async function getTime(): Promise<number> { return num(await read("get_time")); }
export async function listHearths(): Promise<Community[]> { return ((plain(await read("list_hearths")) as unknown[]) ?? []).map(toCommunity); }
export async function getHearth(id: number): Promise<Community> { return toCommunity(await read("get_hearth", [id])); }
export async function membersOf(id: number): Promise<Member[]> { return ((plain(await read("members_of", [id])) as unknown[]) ?? []).map(toMember); }
export async function reportsOf(id: number): Promise<Report[]> { return ((plain(await read("reports_of", [id])) as unknown[]) ?? []).map(toReport); }
export async function getReport(id: number): Promise<Report> { return toReport(await read("get_report", [id])); }
export async function claimableOf(address: string): Promise<bigint> { return big(await read("claimable_of", [address.toLowerCase()])); }

export async function getBalance(address: string): Promise<bigint> {
  return (await reader.getBalance({ address: address as `0x${string}` })) as bigint;
}

// ---------------------------------------------------------------- writes

export type Stage = "estimating" | "signing" | "deciding" | "done";

export interface WriteResult { ok: boolean; hash: string; error?: string }

// claim sends GEN with Account.emit_transfer: external messages paid from the
// transaction's message budget, one allocation per recipient, or the VM stops with
// `fee below_minimum`. Unused budget is refunded.
const TRANSFER_GAS = 100_000n;

async function transferOptions(client: Client, recipients: `0x${string}`[]) {
  if (recipients.length === 0) return {};
  const { policy } = await client.estimateTransactionFees();
  const maxGasPrice = (BigInt(policy.receiptGasPrice) * 12n) / 10n; // 20% over the live price
  const budget = TRANSFER_GAS * maxGasPrice;
  return {
    totalMessageFees: budget * BigInt(recipients.length),
    messageAllocations: recipients.map((recipient) => ({
      messageType: 0, // External
      onAcceptance: false,
      recipient,
      budget,
      feeParams: encodeExternalMessageFeeParams({ gasLimit: TRANSFER_GAS, maxGasPrice }),
    })),
  };
}

export async function write(
  wallet: Wallet,
  functionName: string,
  args: unknown[],
  value: bigint,
  onStage: (s: Stage) => void,
  recipients: `0x${string}`[] = [],
): Promise<WriteResult> {
  onStage("estimating");
  const options = await transferOptions(wallet.client, recipients);
  let estimate;
  try {
    estimate = await wallet.client.estimateTransactionFeesForWrite({
      address: CONTRACT, functionName, args: args as never, value, ...(options as object),
    });
  } catch (err) {
    // Studio's simulator can fail on nondeterministic writes with a server error (-32603).
    // Fall back to the generic preset: a larger deposit, the unused part is refunded.
    // Contract errors ([EXPECTED] ...) are not server errors and still stop the write.
    if (!/internal error|-32603/i.test(String(err))) throw err;
    estimate = await wallet.client.estimateTransactionFees(options as never);
  }
  onStage("signing");
  const hash = (await wallet.client.writeContract({
    address: CONTRACT, functionName, args: args as never, value,
    fees: {
      distribution: estimate.distribution,
      feeValue: estimate.feeValue,
      ...(estimate.messageAllocations ? { messageAllocations: estimate.messageAllocations } : {}),
    } as never,
  })) as string;
  onStage("deciding");
  const tx = await wallet.client.waitForTransactionReceipt({ hash: hash as never, waitUntil: "decided", interval: 3000, retries: 150 });
  onStage("done");
  const ok = isSuccessful(tx);
  return { ok, hash, error: ok ? undefined : describeFailure(tx) };
}

const MARKER = /\[(EXPECTED|EXTERNAL|TRANSIENT|LLM_ERROR)\][^\u0000"]*/;

/** The contract's own error text in a receipt: a 1-byte tag plus the message, base64, somewhere under consensus_data. */
function contractError(tx: unknown): string | null {
  const seen = new Set<unknown>();
  const stack: unknown[] = [tx];
  while (stack.length) {
    const v = stack.pop();
    if (v === null || typeof v !== "object" || seen.has(v)) {
      if (typeof v === "string") {
        const hit = v.match(MARKER);
        if (hit) return hit[0];
        if (v.length >= 8 && v.length < 4000 && /^[A-Za-z0-9+/=]+$/.test(v)) {
          try { const h = atob(v).match(MARKER); if (h) return h[0]; } catch { /* not base64 */ }
        }
      }
      continue;
    }
    seen.add(v);
    for (const child of Object.values(v as Record<string, unknown>)) stack.push(child);
  }
  return null;
}

function describeFailure(tx: unknown): string {
  const t = tx as Record<string, unknown>;
  const status = String(t.statusName ?? t.status_name ?? "");
  if (status === "UNDETERMINED") return "Validators did not agree, so nothing was recorded. That is by design: try again and a new round of validators decides.";
  const err = contractError(tx);
  if (err?.startsWith("[TRANSIENT]")) return `A signal source was unreachable (${err.replace("[TRANSIENT] ", "")}). Outages never decide a petition: nothing was recorded, try again in a minute.`;
  if (err?.startsWith("[LLM_ERROR]")) return "A validator's model answered in the wrong shape. Nothing was recorded; try again.";
  if (err) return `The contract refused: ${err.replace(/^\[\w+\] /, "")}. Nothing changed.`;
  return "The network accepted the transaction, but the contract rejected it. Nothing changed.";
}

// Studio test networks fund accounts on request (sim_fundAccount). Test GEN only.
export async function addTestGen(address: string, amount = 2n * GEN): Promise<void> {
  await reader.request({ method: "sim_fundAccount", params: [address, Number(amount)] } as never);
}

export function explain(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  const m = text.match(/\[(EXPECTED|EXTERNAL|TRANSIENT|LLM_ERROR)\][^"\\]*/);
  if (m) return m[0].replace(/^\[\w+\] /, "");
  if (/user rejected|denied/i.test(text)) return "You cancelled the signature.";
  if (/rate limit|-32029|-32429|\b429\b/i.test(text)) {
    if (/per hour/i.test(text)) return "GenLayer Studio allows 500 requests an hour from one connection, and yours has used them. Reload in a few minutes.";
    return "GenLayer Studio is limiting requests from your connection right now. If your request was already sent it will still be processed: wait a minute and reload before trying again.";
  }
  return text.length > 220 ? text.slice(0, 220) + "…" : text;
}


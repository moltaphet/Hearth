import { useState } from "react";
import type { Wallet } from "../lib/genlayer";
import { GEN } from "../lib/genlayer";
import { href } from "../lib/route";
import { STAGE_TEXT, useWrite } from "../lib/useWrite";
import Connect from "../components/Connect";

type Props = { wallet: Wallet | null; onWallet: (w: Wallet) => void };
const toWei = (v: string) => BigInt(Math.round(Number(v || 0) * 1e6)) * (GEN / 1_000_000n);

export default function NewHearth({ wallet, onWallet }: Props) {
  const [name, setName] = useState("");
  const [rules, setRules] = useState<string[]>(["No price predictions or calls to buy or sell any token.", ""]);
  const [space, setSpace] = useState("");
  const [stake, setStake] = useState("2");
  const [bond, setBond] = useState("1");
  const [slash, setSlash] = useState("25");
  const [strikes, setStrikes] = useState("3");
  const [warnings, setWarnings] = useState("2");
  const [decay, setDecay] = useState("90");
  const w = useWrite(wallet, () => {});

  const written = rules.map((r) => r.trim()).filter(Boolean);
  const spaces = space.split(",").map((s) => s.trim().replace(/^https:\/\/github\.com\//, "")).filter(Boolean);
  const problems = [
    name.trim().length < 2 && "Give the community a name.",
    written.length === 0 && "Write at least one rule.",
    written.some((r) => r.length < 10) && "Each rule needs at least 10 characters.",
    spaces.length === 0 && "Name at least one GitHub repository where the community talks.",
  ].filter(Boolean) as string[];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await w.run("Started.", "create_hearth", [name.trim(), JSON.stringify(written), JSON.stringify(spaces),
      toWei(stake), toWei(bond), Math.round(Number(slash) * 100), Number(strikes), Number(warnings), Number(decay)]);
    if (ok) window.location.hash = href.home;
  }

  return (
    <main className="new">
      <h1>Write the rules everyone lives by.</h1>
      <p className="lede">You can amend a rule later, but each post is judged by the text in force when it was written. As founder you have no power to punish: you report like any member.</p>
      <form className="form" onSubmit={submit}>
        <label>Community name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme builders" maxLength={60} /></label>
        <fieldset>
          <legend>Rules <span className="hint">(one per line, judged one at a time)</span></legend>
          {rules.map((r, i) => (
            <div key={i} className="rule-row">
              <span className="rule-no">{i + 1}</span>
              <input value={r} onChange={(e) => setRules(rules.map((x, j) => (j === i ? e.target.value : x)))} maxLength={400} placeholder="Disclose paid promotions." aria-label={`Rule ${i + 1}`} />
            </div>
          ))}
          {rules.length < 12 && <button type="button" className="link" onClick={() => setRules([...rules, ""])}>Add a rule</button>}
        </fieldset>
        <label>Where the community talks <span className="hint">GitHub repositories, comma separated. Only posts there can be reported.</span>
          <input value={space} onChange={(e) => setSpace(e.target.value)} placeholder="acme/community" />
        </label>
        <div className="grid3">
          <label>Stake to join (GEN)<input inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} /></label>
          <label>Report bond (GEN)<input inputMode="decimal" value={bond} onChange={(e) => setBond(e.target.value)} /></label>
          <label>Slash per strike (%)<input inputMode="decimal" value={slash} onChange={(e) => setSlash(e.target.value)} /></label>
          <label>Strikes before removal<input inputMode="numeric" value={strikes} onChange={(e) => setStrikes(e.target.value)} /></label>
          <label>Warnings that make a strike<input inputMode="numeric" value={warnings} onChange={(e) => setWarnings(e.target.value)} /></label>
          <label>Days before they fade<input inputMode="numeric" value={decay} onChange={(e) => setDecay(e.target.value)} /></label>
        </div>
        {problems.length > 0 && <ul className="hint problems">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        {!wallet ? <Connect onWallet={onWallet} why="Connect to start the community." /> : (
          <div><button type="submit" className="btn btn-primary" disabled={w.busy || problems.length > 0}>Start {name.trim() || "the community"}</button></div>
        )}
        {w.stage && <p className="stage" role="status">{STAGE_TEXT[w.stage]}…</p>}
        {w.error && <p className="error" role="alert">{w.error}</p>}
      </form>
    </main>
  );
}

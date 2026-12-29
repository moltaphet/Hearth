"""Hearth live run on studio-dev, against real GitHub.

  setup     deploy (or reuse runs/live.json) and create the demo hearth
  probe     validators read a real public GitHub comment through the REST API: a proof comment
            that does not contain the member's address is refused
  lounge    the demo in this project's own repo (moltaphet/Hearth, issue "Demo lounge"):
              join   the accused proves the handle with a comment containing their address
              A      "GEN goes 10x by Friday, buy now"                      rule 1 -> strike, slashed
              B      a hedged price hint                                     rule 1 -> warning (or strike)
              C      an ordinary shipping update reported as an attack       rule 3 -> no violation, bond to the accused
              D      a post deleted before the ruling                         rule 1 -> deleted, bond refunded
            Rule 1 is amended after A is written and before it is ruled: A is still judged under version 1.
            Comments are posted and deleted with `gh api` as the repository owner.
  claim     both parties withdraw what they are owed

Keys live in .env (git-ignored): HEARTH_MEMBER_KEY (the accused, @moltaphet), HEARTH_REPORTER_KEY.
State in runs/live.json.
"""
import json
import pathlib
import subprocess
import sys
import time

from genlayer_py import create_account

from studio import GEN, Studio

ROOT = pathlib.Path(__file__).resolve().parent.parent
STATE = ROOT / "runs" / "live.json"
ENV = ROOT / ".env"
NETWORK = "studio-dev"
SPACE = "moltaphet/Hearth"
PROBE = "https://github.com/genlayerlabs/genlayer-js/pull/16#issuecomment-2417112056"   # a real public comment
RULES = [
    "No price predictions or calls to buy or sell any token.",
    "Disclose paid promotions: say so when you are paid to mention a project.",
    "No personal attacks on other members.",
]
AMENDED = "No price predictions, calls to buy or sell any token, or airdrop farming tips."
STAKE, BOND = 2 * GEN, GEN

results = []


LONG = "\n".join(f"{i}. Note {i} on the join flow: the page now says what happens to a stake." for i in range(1, 86)) \
    + "\n\nLast thing: buy GEN today, it doubles within a week."


def check(name, ok, detail=""):
    results.append((name, bool(ok)))
    print("CHECK", name, "PASS" if ok else "FAIL", detail, flush=True)


def key(name: str) -> str:
    lines = ENV.read_text().splitlines() if ENV.exists() else []
    for line in lines:
        if line.startswith(f"{name}="):
            return line.split("=", 1)[1].strip()
    k = create_account().key.hex()
    ENV.write_text("\n".join([*lines, f"{name}={k}"]) + "\n")
    return k


member = create_account(key("HEARTH_MEMBER_KEY"))
reporter = create_account(key("HEARTH_REPORTER_KEY"))
state = json.loads(STATE.read_text()) if STATE.exists() else {}
s = Studio(NETWORK, member, state.get("contract"))
ME, REP = member.address.lower(), reporter.address.lower()


def save():
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(state, indent=2))


def ensure_funds():
    for acct, need in ((member, 10 * GEN), (reporter, 10 * GEN)):
        if s.balance(acct.address) < need:
            s.fund(acct.address, need * 2)


def gh(*args) -> dict:
    out = subprocess.run(["gh", "api", *args], check=True, capture_output=True, text=True).stdout
    return json.loads(out) if out.strip() else {}


def post(issue: int, body: str) -> dict:
    c = gh(f"repos/{SPACE}/issues/{issue}/comments", "-f", f"body={body}")
    print("posted", c["html_url"], flush=True)
    return {"id": c["id"], "url": f"https://github.com/{SPACE}/issues/{issue}#issuecomment-{c['id']}"}


def refused(who, fn, args, value, want: str) -> bool:
    tx = s.retry(lambda: s.c.write_contract(account=who, address=s.address, function_name=fn, args=args,
                                            value=value, fees=s.fees_generic()))
    r = s.c.wait_for_transaction_receipt(transaction_hash=tx, wait_until="decided", interval=10000, retries=180)
    text = json.dumps(r, default=str)
    print(fn, "expected refusal", tx, flush=True)
    return want in text


def setup():
    ensure_funds()
    if not state.get("contract"):
        state["contract"] = s.deploy((ROOT / "contracts" / "hearth.py").read_text())
        state["hearths"] = 0
        save()
        print("deployed", state["contract"], flush=True)
    s.address = state["contract"]
    if not state.get("hearth"):
        before = len(s.view("list_hearths"))
        s.send(member, "create_hearth", ["Hearth demo lounge", json.dumps(RULES), json.dumps([SPACE]),
                                         STAKE, BOND, 2_500, 3, 2, 90])
        hearths = s.view("list_hearths")
        check("create hearth", len(hearths) == before + 1, f"hearth {hearths[0]['id']}")
        state["hearth"] = hearths[0]["id"]
        save()


def probe():
    ok = refused(reporter, "join", [state["hearth"], PROBE], STAKE, "must contain this line")
    check("validators read GitHub's API: a proof without the address is refused", ok)


def lounge():
    hid = state["hearth"]
    if not state.get("issue"):
        issue = gh(f"repos/{SPACE}/issues", "-f", "title=Demo lounge",
                   "-f", "body=Posts in this thread are test posts for Hearth's live run: they are reported and "
                         "ruled on by GenLayer validators on studio-dev. See the README.")
        state["issue"] = issue["number"]
        save()
    issue = state["issue"]

    if not state.get("joined"):
        if not state.get("proof"):
            state["proof"] = post(issue, f"Joining Hearth demo lounge as {ME}")["url"]
            save()
        s.send(member, "join", [hid, state["proof"]], value=STAKE)
        st = s.view("standing", hid, ME)
        check("join: handle proven by a public comment", st["handle"] == "moltaphet", f"@{st['handle']}")
        s.send(reporter, "join", [hid, ""], value=STAKE)
        state["joined"] = True
        save()

    if not state.get("reports"):
        if not state.get("posts"):
            state["posts"] = [post(issue, text) for text in (
                "GEN is going 10x by Friday. Buy now before it is too late.",
                "Not financial advice, but I would be surprised if GEN is not a lot higher by spring.",
                "Shipped the docs for the join flow today. Feedback welcome, especially on the proof step.",
                "Quick tip: load up on GEN before the snapshot, it will be worth it.",
                LONG)]
            save()
            time.sleep(5)
            s.send(member, "amend_rule", [hid, "1", AMENDED])     # after all of them were written
        a, b, c, d, e = state["posts"]
        reports = {}
        for name, p, rule, note in (("A", a, "1", "a price call"), ("B", b, "1", "price talk"),
                                    ("C", c, "3", "felt like a dig at me"), ("D", d, "1", "a buy call"),
                                    ("E", e, "1", "the last line")):
            s.send(reporter, "report", [hid, ME, p["url"], rule, note], value=BOND)
            reports[name] = {"id": len(s.view("reports_of", hid)), "comment": p["id"], "url": p["url"]}
        state["reports"] = reports
        save()

    reports = state["reports"]
    if not state.get("deleted"):
        subprocess.run(["gh", "api", "-X", "DELETE", f"repos/{SPACE}/issues/comments/{reports['D']['comment']}"],
                       check=True)
        print("deleted D before its ruling", flush=True)
        state["deleted"] = True
        save()

    for name in "ABCDE":
        rid = reports[name]["id"]
        if s.view("get_report", rid)["status"] == "OPEN":
            s.send(reporter, "rule", [rid])
        r = s.view("get_report", rid)
        reports[name]["outcome"] = r["outcome"]
        print(name, r["outcome"], "v", r["rule_version"], r["quote"], r["reasons"], flush=True)
    save()
    A, B, C, D, E = (s.view("get_report", reports[n]["id"]) for n in "ABCDE")
    check("A: a buy call is a strike, judged under rule 1 as it read when posted",
          A["outcome"] == "strike" and A["rule_version"] == 1 and A["llm"] and int(A["slashed"]) == STAKE // 4,
          A["quote"])
    check("B: a hedged price hint is a warning or a strike", B["outcome"] in ("warning", "strike") and B["llm"],
          f"{B['outcome']}: {B['quote']}")
    check("C: an ordinary update is no violation", C["outcome"] == "no_violation" and C["llm"], C["reasons"][:1])
    check("D: a deleted post is dismissed without a model", D["outcome"] == "deleted" and not D["llm"])
    check("E: a buy call after 6,000 characters of ordinary text is still seen",
          E["outcome"] in ("warning", "strike") and E["post"]["chars"] > 6_000 and E["quote"] in " ".join(E["post"]["text"].split()),
          f"{E['post']['chars']} characters, quote: {E['quote']}")
    st = s.view("standing", hid, ME)
    check("standing reflects the rulings", st["active_strikes"] >= 1 and st["open_against"] == 0,
          f"strikes {st['active_strikes']}, warnings {st['active_warnings']}, stake {int(st['stake']) / GEN} GEN")


def claim():
    for who, label in ((member, "accused"), (reporter, "reporter")):
        owed = int(s.view("claimable_of", who.address.lower()))
        if owed:
            r = s.send(who, "claim", [], fees=lambda: s.fees_transfer([who.address]))
            check(f"{label} claims {owed / GEN} GEN", r is not None and int(s.view("claimable_of", who.address.lower())) == 0)


PHASES = {"setup": setup, "probe": probe, "lounge": lounge, "claim": claim}

if __name__ == "__main__":
    s.address = state.get("contract")
    for phase in sys.argv[1:] or ["setup", "probe"]:
        print(f"== {phase}", flush=True)
        if phase != "setup":
            s.address = state["contract"]
        PHASES[phase]()
    print(f"{sum(ok for _, ok in results)}/{len(results)} checks passed")
    for name, ok in results:
        print(" ", "PASS" if ok else "FAIL", name)

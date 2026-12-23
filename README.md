# Hearth

**Community rules that apply to everyone, including the mods.** A community writes its house rules in plain English. Members join by posting a small stake. When a public post is reported, GenLayer validators read the post and the rules and decide: no violation, warning, or strike (with a slash). Every ruling is on-chain and appealable, and the community can see exactly why.

> Project 6 of 6 · GenLayer Intelligent Contract · GenVM v0.4 · Studio v0.123+

---

## The problem

Moderation in crypto communities is a black box run by a handful of admins:

- Bans happen without explanation; favourites get a pass.
- Rules exist in a pinned message nobody can point to when they are actually enforced.
- Moderators burn out, and members burn trust.
- For token-gated or DAO communities this is worse: membership has economic value, and arbitrary removal is a real loss.

## The idea

A **Hearth** is a community with a written constitution and a stake-backed membership:

- **House rules:** a numbered list in plain English ("1. No unsolicited DMs offering services. 2. No price predictions in #dev. 3. Disclose paid promotions...").
- **Penalty ladder:** a warning, then a strike that slashes X% of the stake, then removal at N strikes. Strikes decay after a defined period.
- **Membership:** members join by staking. The stake is what makes penalties meaningful and reports costly to abuse.
- **Reports:** any member can report a **public post URL** (forum post, public channel message mirror, X post) under a specific rule. The reporter also posts a small report bond.

Validators judge each report: does this post, in its visible context, violate rule *k* as written? The outcome is `no_violation`, `warning` or `strike`. If the report is upheld, the reporter's bond is refunded plus a share of any slash. If it is frivolous, the reporter's bond goes to the reported member.

Moderators still exist, but they **file reports like everyone else**. Their power becomes curation, not unilateral punishment.

## Actors

| Actor | Role |
|---|---|
| **Founders** | Create the Hearth, write the initial rules and penalty ladder, set the stake and bond sizes |
| **Members** | Stake to join, post in community spaces, report violations |
| **Validators** | Judge each report against the specific rule cited |
| **Members, by vote** (stretch) | Amend rules; amendments only apply to posts after the amendment |

## How it works

1. `create_hearth(rules_json, ladder_json, join_stake, report_bond, decay_days, allowed_domains_json)`.
2. `join(hearth_id)` is payable and carries the join stake. `leave(hearth_id)` returns the stake, but only when the member has no open reports against them (no exit-to-dodge).
3. `report(hearth_id, accused, post_url, rule_id, note)` is payable and carries the report bond.
4. `rule(report_id)`:
   - **Leader:**
     1. Fetch the post (domain allow-listed) and extract the author handle, timestamp and text.
     2. Check deterministically that the post belongs to the accused. Each member registers their handles on join, and those mappings are verified.
     3. The LLM applies **only the cited rule**, as written at the post's timestamp, and returns `{"ruling": "no_violation|warning|strike", "quote": "...", "reasons": [...]}`.
   - **Validator:** reruns the pipeline. `ruling` must match exactly, and the extracted author and timestamp are compared with `strict_eq`.
5. Settlement is deterministic from the ruling plus the member's current strike count (with decay applied):
   - slash the configured percentage of the stake and split it between the reporter and the community pool;
   - remove the member at N strikes, refunding whatever stake is left;
   - handle the reporter's bond as described above.

## Why GenLayer (the boundary)

| Owner | Responsibilities |
|---|---|
| **Frontend / bot** | Join flow, report button (Discord/Telegram bot posts a public mirror), rule book, member standing page |
| **Hearth contract** | Rules (versioned), stakes, rulings, strike counts, slashes, removals |
| **External sources** | The reported post, fetched by validators from allow-listed public surfaces |

The authority here is legitimacy: nobody can say "the mod just didn't like me" when a validator set applied a public, versioned rule to a public post.

## Consensus design

- **Identity and timestamp layer:** `strict_eq`. Validators must agree on who posted what, and when.
- **Judgment layer:** comparative on the `ruling` enum. The leader's quote must be a literal substring of the fetched text, which the validator checks, so the leader cannot invent a quote.
- **Narrow scope:** validators judge the cited rule only, not the member's general conduct. This keeps rulings predictable and appeals well-defined.
- **Versioned rules:** rule text is stored as versions with effective-from timestamps. A post is judged under the version that was active when it was posted.
- **Error classes:**
  - `[EXPECTED]`: not a member, unknown rule, duplicate report for the same post and rule, or bond missing;
  - `[EXTERNAL]`: the post was deleted (404). The report is dismissed and the bond refunded, because the content is gone and deleting counts as self-moderation;
  - `[TRANSIENT]`: retry;
  - `[LLM_ERROR]`: rotation.

## Contract sketch

```python
# v0.4.0
# { "Depends": "py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0" }

import genlayer as gl
from genlayer.types import *
from genlayer.storage import DynArray, TreeMap

class Hearth(gl.contract.Contract):
    hearths: TreeMap[u256, Community]      # founders, ladder JSON, stake, bond, decay, domains, pool
    rule_versions: TreeMap[str, str]       # f"{hearth}:{rule}:{version}" -> JSON {text, effective_from}
    members: TreeMap[str, Member]          # f"{hearth}:{address}" -> stake, handles JSON, strikes JSON
    handle_owner: TreeMap[str, str]        # f"{hearth}:{platform}:{handle}" -> address
    reports: TreeMap[u256, Report]         # hearth, reporter, accused, url, rule, bond, ruling, quote
    next_hearth_id: u256
    next_report_id: u256

    @gl.public.write.payable
    def create_hearth(self, rules_json: str, ladder_json: str, join_stake: u256,
                      report_bond: u256, decay_days: u256, allowed_domains_json: str) -> u256: ...

    @gl.public.write.payable
    def join(self, hearth_id: u256, handles_json: str) -> None: ...

    @gl.public.write
    def leave(self, hearth_id: u256) -> None: ...

    @gl.public.write.payable
    def report(self, hearth_id: u256, accused: Address, post_url: str,
               rule_id: str, note: str) -> u256: ...

    @gl.public.write
    def rule(self, report_id: u256) -> None: ...

    @gl.public.view
    def standing(self, hearth_id: u256, member: str) -> dict: ...
```

## MVP scope

- One public surface: a simple forum or mirror page format hosted for the demo.
- Handle registration: self-declared, plus a proof post containing the member's address, which is verified on join.
- A demo Hearth with five rules and four reports: clear violation, borderline (warning), no violation (frivolous report), and a deleted post.
- Direct tests:
  - stake, bond and slash maths, strike decay, removal at N, the leave-with-open-report guard, rule versioning by timestamp;
  - validator replay with a fabricated quote, which must be rejected.

## Stretch

- Rule amendments by member vote (stake-weighted, or one-member-one-vote).
- A Discord/Telegram bot that mirrors reported messages to a public, immutable page so validators can read them.
- Cross-community reputation: standing in one Hearth visible to others (opt-in).

## Open questions

- Where does the community pool's share of slashes go: a treasury, burned, or redistributed to members in good standing?
- How do we handle context such as reply chains? MVP: only the reported post itself plus its direct parent, if the surface exposes it.

---

## Build baseline (applies to every project in this series)

- **Contract header (GenVM v0.4):**
  ```python
  # v0.4.0
  # { "Depends": "py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0" }
  ```
- **API:** `import genlayer as gl`, `gl.contract.Contract`, and `from genlayer.storage import DynArray, TreeMap`.
  - Storage dataclasses use `@gl.storage.allow`.
  - Value is sent with `gl.chain.Account(addr).emit_transfer(v)`.
  - Methods that receive value use `@gl.public.write.payable`.
  - `__receive__` does not exist on v0.4.
- **Tooling:** genlayer CLI 0.40.x, genlayer-js 2.x, genlayer-py 0.19.x, genlayer-test 0.30.x, genvm-linter ≥ 0.11.1 (`pip install -U --pre`).
- **Fees:** every deploy and write carries fees. Estimate them first (`estimateTransactionFees` / `estimate_transaction_fees` / `genlayer estimate-fees`); otherwise the transaction fails with `FeesDistributionMissing`. Commit a `fee-profile.json` generated with `gltest --fee-profile`.
- **Success check:** a transaction succeeded only if its status is `ACCEPTED` or `FINALIZED` **and** its execution result is `FINISHED_WITH_RETURN`.
- **Workflow:**
  1. architecture note;
  2. `genvm-lint check`;
  3. direct tests;
  4. a free dry-run on the target network (`gen_getContractSchemaForCode` on Studio);
  5. integration tests;
  6. deploy.

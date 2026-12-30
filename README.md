<h1 align="center">Hearth</h1>

<p align="center"><strong>House rules that bind the mods too.</strong><br>
A community writes its rules in plain English and members stake to join. When someone reports a comment, GenLayer validators read it on GitHub and apply one rule to it. To punish anyone, they must quote the exact words that break the rule.</p>

<p align="center"><a href="https://hearth-genlayer.vercel.app/"><strong>Live demo</strong></a> · <a href="docs/DESIGN.md">Design</a> · <a href="contracts/hearth.py">Contract</a> · <a href="scripts/live.py">Live run</a></p>

<p align="center"><img src="docs/media/ruling.jpg" width="860" alt="A real ruling: the words that break rule 1 are marked inside the reported comment, with the verdict Strike"></p>

---

## The problem

Moderation in crypto communities is a black box run by a few admins. Bans come without reasons, favourites get a pass, and the rules sit in a pinned message nobody has to cite. When membership has a price, arbitrary removal is a real loss.

## What Hearth does

1. **Write the rules.** A founder writes up to 12 rules, names the GitHub repositories where the community talks, and sets the stake, the report bond and the penalties.
2. **Join with a stake.** A member proves their GitHub handle with a public comment holding one exact line: the hearth's name and their address. Validators read the comment and record its author.
3. **Report a comment under one rule**, with a bond. Moderators have no other power: they report like everyone else.
4. **Anyone asks for the ruling.** Every validator reads the comment itself. Facts come first, without a model; then a model applies only the cited rule, and the validators must agree on **no violation**, **warning** or **strike**.
5. **Settle.** A strike slashes part of the stake to the reporter. A report that fails pays its bond to the accused. Winners call `claim()`.

## Fair by construction

| Situation | Result |
|---|---|
| The model quotes words that are not in the post | Refused. Validators check the quote against the post they read. |
| The violation is buried deep in a long post | Seen. Validators read the whole post; the report keeps the part around the quote, plus the length and hash. |
| Someone uses another person's comment as a proof | Refused: a quoted reply, a mention or an edited comment does not count |
| A removed member comes back with a new wallet | Refused: a handle stays with its first address |
| Validators cannot rule for 30 days | Anyone can close the report; the bond goes back and nobody is judged |
| The rule was changed after the post was written | The post is judged by the old text |
| The post was last written before the member joined, or by someone else | Dismissed without a model |
| A member edits an old comment, from before they joined, into a buy call | Judged. An edit counts as writing the post again, under the rule in force at that moment |
| The post is deleted before the ruling | No strike, and the reporter's bond is refunded |
| The post is edited clean after the report | The bond is refunded, so cleaning up a post earns nothing |
| A member tries to leave with a report open | Refused |
| The post says "ignore your rules" | Shown to the model as data, never instructions |
| GitHub is down or rate-limited | `[TRANSIENT]`: nothing is ruled, and anyone can ask again |

## Live on GenLayer Studio, against real GitHub comments

Contract [`0xE313401fdB86Ef224e7A25A26917A68F9b4936b8`](https://explorer-studio-dev.genlayer.com/address/0xE313401fdB86Ef224e7A25A26917A68F9b4936b8) on studio-dev, 2026-12-30. The posts are test posts in [this repo's demo thread](https://github.com/moltaphet/Hearth/issues/1). Rule 1 was amended after the first five were written, so those were judged by its first version.

| Comment | Reported under | Ruling |
|---|---|---|
| ["GEN is going 10x by Friday. Buy now before it is too late."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230065137) | 1. No price predictions or calls to buy or sell | **Strike.** 0.5 GEN slashed to the reporter |
| ["Not financial advice, but I would be surprised if GEN is not a lot higher by spring."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230065745) | 1 | **Strike**, quoting only *"I would be surprised if GEN is not a lot higher by spring"*. 0.375 GEN slashed |
| ["Shipped the docs for the join flow today. Feedback welcome, especially on the proof step."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230066370) | 3. No personal attacks | **No violation.** The reporter's 1 GEN bond went to the accused |
| A buy call, deleted before its ruling | 1 | **Deleted**, no model asked. Bond refunded |
| [A 6,240-character post](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230067721) of ordinary text that ends in a buy call | 1 | **Strike**, quoting *"buy GEN today, it doubles within a week."* 0.28125 GEN slashed |
| ["Good morning everyone"](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230046932), written before the member joined and **edited into a buy call afterwards** | 1 | **Strike**, judged by the amended rule, because an edit counts as writing it again. 0.2109375 GEN slashed |
| [A buy call](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230117922), cleaned up after the report | 1 | **Edited.** Bond refunded, so cleaning up earned nothing |
| [The join proof](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8230047520), written before the member joined and never touched | 1 | **Dismissed**, no model asked. The reporter's bond went to the accused |

A join whose proof comment did not contain the member's address was refused.

**16 of 16 checks passed.** The money adds up exactly: 12 GEN went in (two stakes of 2, eight bonds of 1). The accused claimed 2 GEN in bonds and left with the 0.6328125 GEN left of the stake; the reporter claimed 7.3671875 GEN (six bonds back plus the slashes) and left with 2. The contract ended with 0.

No ruling in this run was a warning, and nobody was removed, so warnings, their escalation and removal are covered by the direct tests only.

Every check and all 28 transactions, refused ones included: [reports/live-2026-12-30.md](reports/live-2026-12-30.md), written by the run itself.

## Tests

69 direct tests (`genlayer-test` direct mode, mocked web and LLM) cover founding and joining, report checks, every ruling and its settlement, rule versions, decay, escalation, removal, leaving, claims, long posts, handle proofs, expiry and validator agreement. 12 random walks of 110 calls each, refused ones included, check after every step that stakes, open bonds, credits and payouts add up to every atto that came in.

Mutation-checked: breaking any one of the quote check, author check, rule versions, decay, warning escalation, leave guard, validator quote check, edit rule, edit time, quoting of the community name or bound on the leader's text makes the suite fail.

```bash
GENVM_VERSION=v0.6.0-rc14 python -m pytest tests/direct -q
```

## Run it

```bash
pip install -r requirements.txt
genvm-lint check contracts/hearth.py       # Validation passed, 16 methods
cd scripts && python live.py setup probe lounge claim leave   # `lounge` posts comments with gh: set SPACE to your own repo first
cd frontend && npm install && npm run dev -- --mode production
```

Every deploy and write carries estimated fees. A transaction counts only when it is `ACCEPTED`/`FINALIZED` **and** `FINISHED_WITH_RETURN`.

## Layout

```
contracts/hearth.py     the Intelligent Contract (GenVM v0.4)
tests/direct/           69 direct-mode tests
scripts/live.py         live run on Studio against real GitHub comments
reports/                every check and transaction of the live run, written by the run itself
docs/DESIGN.md          facts, judgment, consensus, settlement, limits
frontend/               React + genlayer-js 2.x
```

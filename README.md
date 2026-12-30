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
| The post was written before the member joined, or by someone else | Dismissed without a model |
| The post is deleted before the ruling | No strike, and the reporter's bond is refunded |
| The post is edited clean after the report | The bond is refunded, so cleaning up a post earns nothing |
| A member tries to leave with a report open | Refused |
| The post says "ignore your rules" | Shown to the model as data, never instructions |
| GitHub is down or rate-limited | `[TRANSIENT]`: nothing is ruled, and anyone can ask again |

## Live on GenLayer Studio, against real GitHub comments

Contract [`0x9cF33a13a3BBd09a1cb5e92C70A4C9dB1963c30E`](https://explorer-studio-dev.genlayer.com/address/0x9cF33a13a3BBd09a1cb5e92C70A4C9dB1963c30E) on studio-dev, 2026-12-30. The posts are test posts in [this repo's demo thread](https://github.com/moltaphet/Hearth/issues/1). Rule 1 was amended after they were written, so all of them were judged by its first version.

| Comment | Reported under | Ruling |
|---|---|---|
| ["GEN is going 10x by Friday. Buy now before it is too late."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8227852634) | 1. No price predictions or calls to buy or sell | **Strike.** 0.5 GEN slashed to the reporter |
| ["Not financial advice, but I would be surprised if GEN is not a lot higher by spring."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8227853837) | 1 | **Strike**, quoting only *"I would be surprised if GEN is not a lot higher by spring."* 0.375 GEN slashed |
| ["Shipped the docs for the join flow today. Feedback welcome, especially on the proof step."](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8227855607) | 3. No personal attacks | **No violation.** The reporter's 1 GEN bond went to the accused |
| A buy call, deleted before its ruling | 1 | **Deleted**, no model asked. Bond refunded |
| [A 6,240-character post](https://github.com/moltaphet/Hearth/issues/1#issuecomment-8227857157) of ordinary text that ends in a buy call | 1 | **Strike**, quoting *"Last thing: buy GEN today, it doubles within a week."* 0.28125 GEN slashed |

The third strike removed the member and released the rest of the stake. A join whose proof comment did not contain the member's address was refused.

The money adds up exactly: the accused claimed 1.84375 GEN (the stake left after three slashes, plus the bond won), the reporter claimed 5.15625 GEN (four bonds back plus the slashes), and the contract holds 2 GEN, the reporter's own stake.

No ruling in this run was a warning, so warnings, their escalation and the edit rule are covered by the direct tests only.

`scripts/live.py setup probe lounge claim`: **11/11 checks passed**.

<details><summary>Transactions</summary>

| Step | Hash |
|---|---|
| create the community | `0xa419a7e776991b05e4c7ef86257b60ebff8c31c20a202954e930d53d7ac49d69` |
| join refused, proof without the address | `0x610e43fc004532e20efb38d3a7e0df1617963d9159b5669c03a32721cda6eed1` |
| join as @moltaphet | `0x2240a8896410e572dc542b1865f87a5e37f94302f027f57e6dce52b60ae40783` |
| the reporter joins | `0xd8d727410ea8a8a923b2ad929007d8c44f2c603a9887d2745fe463ec335df7d5` |
| amend rule 1 | `0xc570050f01f347c416d7c370a6aa6b075a4632ba8766768c71c988b194a47203` |
| ruling 1, strike | `0xd88fbb84d9a3558963f547b58e2bc7ef1a96a80d61d4e6d4b57fbbc8b209afa0` |
| ruling 2, strike | `0xe2c704f7ade64982bcc36a775a2188d82de077a3223fca07ac3806d6527cae12` |
| ruling 3, no violation | `0xc08feafc53e6fce7d40be606ec8eaf2a6de4e5e1f75fd67226eb72f5a036f2d0` |
| ruling 4, deleted | `0xb8967c7553480d03dcb9c8bf2508551fccacd18f3edc70d300ecd0b72291ab96` |
| ruling 5, long post, strike and removal | `0x547dfd59df92cbe64164da8bae634ac3a301042ef4b83425cdaa0c258a6903eb` |
| accused claims 1.84375 GEN | `0x4b31b871c7313aa38a8c2599c63e3e04e4d29d541a21ad01742b9213073c4342` |
| reporter claims 5.15625 GEN | `0x564690e3ae65700aeb70a84fdf3ba16d22110dbda4a5ed1afc8bc1bf907388dc` |

</details>

## Tests

48 direct tests (`genlayer-test` direct mode, mocked web and LLM) cover founding and joining, report checks, every ruling and its settlement, rule versions, decay, escalation, removal, leaving, claims, long posts, handle proofs, expiry and validator agreement.

Mutation-checked: breaking any one of the quote check, author check, rule versions, decay, warning escalation, leave guard, validator quote check or edit rule makes the suite fail.

```bash
GENVM_VERSION=v0.6.0-rc14 python -m pytest tests/direct -q
```

## Run it

```bash
pip install -r requirements.txt
genvm-lint check contracts/hearth.py       # Validation passed, 16 methods
cd scripts && python live.py setup probe   # `lounge` posts comments with gh: set SPACE to your own repo first
cd frontend && npm install && npm run dev -- --mode production
```

Every deploy and write carries estimated fees. A transaction counts only when it is `ACCEPTED`/`FINALIZED` **and** `FINISHED_WITH_RETURN`.

## Layout

```
contracts/hearth.py     the Intelligent Contract (GenVM v0.4)
tests/direct/           48 direct-mode tests
scripts/live.py         live run on Studio against real GitHub comments
docs/DESIGN.md          facts, judgment, consensus, settlement, limits
frontend/               React + genlayer-js 2.x
```

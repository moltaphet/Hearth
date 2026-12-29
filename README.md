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

Contract `0x1aE6949b3081d9e454551e0b9Fe02AB39EC1A4Df` on studio-dev. The posts are test posts in [this repo's demo thread](https://github.com/moltaphet/Hearth/issues/1). Rule 1 was amended after they were written, so all of them were judged by its first version.

| Comment | Reported under | Ruling |
|---|---|---|
| "GEN is going 10x by Friday. Buy now before it is too late." | 1. No price predictions or calls to buy or sell | **Strike.** 0.5 GEN slashed to the reporter |
| "Not financial advice, but I would be surprised if GEN is not a lot higher by spring." | 1 | **Strike**, quoting only *"I would be surprised if GEN is not a lot higher by spring."* 0.375 GEN slashed |
| "Shipped the docs for the join flow today. Feedback welcome, especially on the proof step." | 3. No personal attacks | **No violation.** The reporter's 1 GEN bond went to the accused |
| A buy call, deleted before its ruling | 1 | **Deleted**, no model asked. Bond refunded |

A join whose proof comment did not contain the member's address was also refused.

We expected the second comment to get a warning; the validators agreed it was a plain prediction. No ruling in this run was a warning, so warnings, their escalation, removal and the edit rule are covered by the direct tests only.

`scripts/live.py setup probe lounge claim`: **10/10 checks passed**.

<details><summary>Transactions</summary>

| Step | Hash |
|---|---|
| create the community | `0xa756410e12bcfd22bd03f627ac0192ea2fbc5fcc63aa41fea836c011d2e3c949` |
| join refused, proof without the address | `0xf2ccf47228083c16eb2dc412dae9c072f3d3b97196bc3418df615234cca38301` |
| join as @moltaphet | `0x3f666b988644c423364458552d1432dd37b33403870f8aedfc6bad733e63ec9a` |
| amend rule 1 | `0x070680d04143e453a10cf38bd4974dd39b8873f4d52fe2b176f5f6d733e21b15` |
| ruling 1, strike | `0x87a13c6e09511746b90c4bf64f7e61118428d08dbd10a664df6d7c3eeeefaf55` |
| ruling 2, strike | `0x251db46990d4a45f1520676bf452f2f63fc6eec6302f488f1d8c0ec295315719` |
| ruling 3, no violation | `0x4f240996a02217f7607f98084c2f55cb4aaa028d916f67bee22b84815d51b829` |
| ruling 4, deleted | `0x9b508b70f66b54ff7fffbb92c52db3c169a99415c5dd0577628b680c392d0aa2` |
| accused claims 1 GEN | `0xa6c1f347961da04c94814a75b4452465c3369fd95a3f69abf34561948b26130b` |
| reporter claims 3.875 GEN | `0x84cca336a68ea59fdc6cc69eb4f39c86ce9de14b8e69dec387bd23cbbc070deb` |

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

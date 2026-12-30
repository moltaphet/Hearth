# Hearth design

## 1. What it decides

One narrow question per report: **does this post break this rule, as the rule read when the post
was written?** The answer moves money between two members, so neither they nor a moderator can be
the judge. Validators never judge a member's general conduct.

## 2. Lifecycle

```
create_hearth ──▶ community (rules v1, spaces, stake, bond, penalty ladder)
join (stake, optional handle proof) ──▶ ACTIVE ──leave──▶ LEFT
report (bond) ──▶ OPEN ──rule (anyone)──▶ RULED   (balances credited)
strike limit reached ──▶ REMOVED (rest of the stake returned)
anyone with a balance ──claim──▶ GEN sent
```

| Rule | Why |
|---|---|
| Only members report, each with a bond | Reports cost something, so they are not a weapon |
| The founder can amend rules but not punish | Moderators file reports like everyone else |
| No leaving while a report against you is open | No exit to dodge a strike |
| One report per post and rule | A post cannot be punished twice for the same thing |
| A removed member cannot rejoin; one who left can, with their strikes | Leaving does not wash a record |

## 3. Identity

`join(hearth, proof_url)` takes a public GitHub comment with this exact line, never edited:
`Joining <hearth name> as <address>`. A quoted reply or a mention does not count, and a repository
maintainer who can edit other people's comments cannot use one as a proof. Every
validator reads it, and its author becomes the member's handle. A handle stays with the first
address that proves it, so a removed member cannot come back with a new wallet.
Joining without a proof is allowed: that member can report, but no post can be attributed to them.

## 4. Evidence

Every validator reads the comment from `api.github.com`, which gives its author, creation time,
last edit time and text. The checks below are plain code, in this order, and no model is asked:

| Fact | Outcome | Bond goes to |
|---|---|---|
| The comment is gone (404 or 410) | `deleted` | reporter |
| Written by someone other than the accused | `dismissed` | accused |
| Last written before the accused joined | `dismissed` | accused |
| The rule did not exist when it was last written | `dismissed` | accused |

Any other failure, including GitHub's rate limits (403 and 429), is `[TRANSIENT]`: nothing is
ruled and anyone can ask again.

**An edit counts as writing the post again.** "When it was written" means GitHub's last edit time, or the
creation time if it was never edited. Otherwise a member could take a comment from before they joined,
edit it into a buy call, and collect the bond of whoever reports it. The same holds for rules: a post is
judged by the rule in force when its current text was written.

**Editing after a report.** If the comment was edited after the report was filed and is now clean,
the ruling is `edited` and the bond is refunded. Without this, a member could clean up a reported
post and collect the reporter's bond. If the edited text still breaks the rule, it is ruled as
usual. Only comments can be reported, because an issue's `updated_at` moves with any activity.

## 5. Judgment

The model sees the community name and the post, both quoted inside `» «` as data and unable to close
their quotes, and the cited rule in the version in force when the post was last written. It answers
`{"ruling": "no_violation|warning|strike", "quote": "...", "reasons": [...]}`. A warning or strike
whose quote is not in the post is `[LLM_ERROR]`.

## 6. Validator equivalence

| | Rule |
|---|---|
| Post (author, times, full text by length and SHA-256), rule version, `llm` | exactly equal |
| Stored excerpt | rebuilt by each validator from its own copy |
| Reasons, when no model was asked | exactly equal |
| Outcome | exactly equal |
| Quote | must be in the post the validator read; it need not be the same quote |
| Reasons, from a model | free text, at most 3 of 200 characters |

Leader errors: same `[EXPECTED]`/`[EXTERNAL]` text, any `[TRANSIENT]` pair, any `[LLM_ERROR]` pair.

## 7. Settlement (integer atto maths)

| Outcome | Reporter | Accused |
|---|---|---|
| no violation, dismissed | nothing | the bond |
| warning, deleted, edited | the bond | nothing |
| strike | the bond + `⌊stake × slash_bps / 10000⌋` | nothing |
| strike that reaches the limit | same | the rest of the stake, and removal |

A warning that reaches `warnings_to_strike` active warnings becomes a strike and clears them.
Strikes and warnings older than `decay_days` stop counting. The whole slash goes to the reporter:
there is no pool that a founder could control.

Stakes, open bonds, credits and payouts always add up to what came in. The tests check this after every
step of 12 random walks over all calls, refused ones included, and then pay out whatever is left.

## 8. Limits

- Posts are read whole. The report keeps up to 4,000 characters around the quote, plus the length and hash.
- A report that validators cannot rule on for 30 days can be closed by anyone with `expire`: the bond
  goes back and the accused is free to leave.
- GitHub lets repository maintainers edit comments and does not say who edited. A hearth trusts the
  maintainers of the spaces it names.
- Rejoining starts a new membership: posts last written before it are not judged.
- Fixing a typo in an old post also counts as writing it again, so today's rules apply to it.
- Ruling a borderline post takes agreement between models. If they disagree, nothing is settled.
- A member can always avoid a strike by deleting the post before the ruling. That is deliberate.
- Validators read one comment, not the thread around it.
- The reporter keeps the slash, so a community should set a bond that makes speculative reports costly.
- GitHub allows 60 unauthenticated API requests an hour per IP address.

## 9. Not in the MVP

Rule changes by member vote, a Discord or Telegram mirror that validators can read, and standing
shared between communities.

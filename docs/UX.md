# UX framework

How to find the changes that transform the experience, not just the defects.
docs/CRITIQUE.md checks that what exists is correct; this framework decides
what should exist. Both answer to docs/PRINCIPLES.md.

The app is one Hypercerts app for everyone on the network. Its hardest
problem is balance: the demo data has one account that did the work and
writes most of the records, and every screen is tempted to grow around that
account. This framework keeps the others in view.

## 1. Who is on the network

Hypercerts connect the work with those who review it, vouch for it and back
it, so that trust can be built and funding can follow
([hypercerts.org](https://hypercerts.org)). Apps on the network show the
same people in different places: Ma Earth gathers land projects for
crowdfunding with matching funds; Silvi records tree planting and its
stewardship, pays by milestones and shows supporters on hyperboards;
GainForest lets evaluation data flow between apps; Certified shows a
profile, its record of work and its supporters.

The app has no roles (principle 4). These are patterns of records, and one
account often follows several of them:

| Takes part by | Writes | Comes to |
| --- | --- | --- |
| Doing the work | activity claims, locations, features, measurements, attachments, contributor records, rights | record the work once; see who has written about it; answer; show it to those who fund it |
| Contributing | acknowledgements | see the claims that name it; acknowledge or reject being named |
| Measuring | measurements, attachments (reports) | see the work its data serves, and whether it was acknowledged |
| Evaluating and certifying | evaluations, badge definitions and awards | find work to assess; see the answers to its assessments |
| Gathering | collections, boards | follow what is written about everything it gathered |
| Funding | funding receipts | see what it funded and what has been recorded about it since |
| Following and reading | follows, likes, reposts | find work and read who vouches for it |
| Writing through another app | any record | have it read alike here (principle 5) |

## 2. Jobs

The jobs are the same for every account: what differs is how often each one
happens, which the app learns from records, never from a role.

| Job | Records involved | Most often for |
| --- | --- | --- |
| J1 Record work | activity claim, contribution, contributor information, rights, location, feature | doing the work |
| J2 Add evidence and data | attachment, measurement, location, feature | doing the work, measuring |
| J3 Assess others' work | evaluation, measurement, badge award, attachment | evaluating, measuring |
| J4 Answer what is said about yours | acknowledgement, badge response | doing the work, contributing |
| J5 Gather and present | collection, board, display profile, tags | gathering |
| J6 Fund and record funding | funding receipt | funding |
| J7 Find and follow | follow, entity follow, like, repost, search | everyone |
| J8 Understand: where, when, how much | location, measurement, records by date | everyone |
| J9 Own: export, edit, version, delete | every type | everyone, rarely, and it must never fail |
| J10 Read the trust trail: who wrote what about this work, who answered, what funded it | every record about a piece of work | funding, evaluating, reading |
| J11 Talk the work over in private: ask, explain, share a record | messages in a conversation space (`com.example.chat`) | everyone, daily |
| J12 Keep up with what is new about you | every record written about you or your records, likes, reposts, follows | everyone, daily |

## 3. Balances

What the structure must hold level, and what holds it. A design that tips
one of these is redesigned, whatever it scores.

| Balance | The pull | What holds it |
| --- | --- | --- |
| One account and every account | Screens grow around the account with the most records | The same Home and profile for every account; `tests/everyone.test.ts` builds each demo account's, and `demo/expected.mjs` must state what every account finds |
| The writer and the subject | Anyone may write about anything | The lexicons' relations decide who is asked (`src/lib/relations.ts`); the subject's answer travels with the record; work pages show each contributor's answer |
| Attention and noise | Everything that mentions you could ask for you | Only the lexicons' own cases ask (`AWAITED` in `src/lib/answers.ts`); use never asks |
| Work and its parts | Every record could be a card | Claims and collections are work; another record is work only when others wrote about it directly (a feature, a location). A record's story is two levels deep and never runs through a collection (`src/lib/involvement.ts`) |
| Social familiarity and Hypercerts meaning | Likes and follower counts are what social apps sort by | Patterns are borrowed for interaction only: nothing is ordered by popularity (principle 8) |
| Yours and the network's | A feed mixes both | Home is yours, Explore is the network's, a profile is any account as anyone sees it |
| One record and a thousand | A funder with one receipt, a doer with seventy claims | Lists sort by latest activity, page in fifteens, filter by tie only when there is something to filter |
| Public record and private conversation | Chat wants to feel private; the network is public by default | Conversations are atproto spaces kept apart from the public store and its index (`src/state/spaces.tsx`); only members' spaces are ever exposed; every conversation and the record review say who can read; space data is not encrypted, and the app says so (`tests/spaces.test.ts`) |
| What needs you and what is new | Every notification could ask for attention | Home counts only what waits for an answer; Notifications counts what is new; Chat counts unread conversations. Three counts, three meanings, each said in words |

## 4. Lenses

Walk each job end to end, on a phone first, and ask:

1. **Entry.** Where does the job start? Is that where attention already is
   (the inbox, the work card, the record), or does it need a detour?
2. **Cost.** How many presses and how many inputs? Is there a budget in
   `scripts/tasks.py`, and is the job inside it?
3. **Language.** Is every word a lexicon name, an AT Protocol term or a plain
   interface word? Would a newcomer know what each action does?
4. **Feedback.** Does the result appear in place? Is there a message, and
   can it be undone?
5. **State.** Can people see what waits for them, what they have answered
   and how others answered, without opening anything?
6. **Clutter.** What on the screen could a link carry instead? What would be
   missed if it went?
7. **Familiarity.** Which pattern does this job already know (section 5)?
8. **Trust.** Are author, date, answer, validity and version visible where a
   decision is made?
9. **Scale.** Does the same view work for one record, a collection and a
   repo?
10. **Reach.** All widths, all themes, keyboard and screen reader.
11. **Balance.** Would this serve a funder with one record as well as a doer
    with a thousand? Does it assume who is signed in? Walk it as at least
    three of the accounts in section 7 (their profiles' Work tab is the
    list their Home shows).

Each "no" or "not yet" is an opportunity. Write it down with the job, the
lens and the screen.

## 5. Patterns by job

Each job gets the pattern people already know for it (principle 15).
Bluesky's design system is the visual language; its information
architecture is not the model.

| Job | Pattern | Where |
| --- | --- | --- |
| J4 What needs your answer | Inbox: answered in place, a run from one account at once, empties as you answer | Top of Home; count on the Home tab |
| J1–J6 Your work | Cards, each saying how you are tied (wrote, contributed, wrote about, named, gathered, funded, following) and what was last written about it | Home; a profile's Work tab |
| J10 Who wrote about a piece of work | A list of participants with what each wrote and paid | Work pages: "Who wrote about it" |
| J4, J10 Contributors' answers | Signatures on a document: acknowledged, rejected, not answered yet, not on the network | Work pages: Contributors |
| J10 What is said about an account | References, grouped by who wrote them, never scored | Profiles: About |
| J6 Funding | Ledger, totals by currency | Receipts; stats; "Who wrote about it" |
| J8 Places | Map | Explore: Map |
| J8 Time | Timeline by month | Explore: By date |
| J8 Numbers | Small multiples, a series per metric | Explore: Measurements |
| J3, J4 An exchange | Thread: a record, what is about it, the answers | Record pages |
| J7 Pointers | One press each: like, repost, follow | Action bar, menus, profiles |
| J1–J6 Writing | Compose button; a form from the lexicon; a review that says the record is public and whom it asks | Everywhere |
| J11 Talking it over | Bluesky's chat: conversations with their last message and an unread dot; bubbles, yours on the right; a shared record as a card; one press to send | Chat; "Send in a message" in every record's menu; "Message" on profiles |
| J12 What is new | Notifications grouped ("and 2 others"), new ones marked in words, a tab of what waits | Notifications (the bell) |

Interaction patterns kept from social apps: a message with Undo for every
write, an overflow menu for secondary actions, drafts kept on the device,
values in use offered while typing, recent searches, relative time, a
strong reference shown as the record it points at.

Not borrowed: a following timeline as Home, pinned records, algorithmic
ordering, read receipts and typing indicators (no record says them), and
end-to-end encryption (spaces give access control, not confidentiality).

## 6. Foundations review

### Round 7: notifications and chat (December 2026)

Atproto Spaces went into public beta on 1 December 2026: non-public data in
per-space repos on each member's PDS, readable only by a space's members,
named `at:space/{authority}/{type}/{key}` and declared by a lexicon of type
`space`. Chat is built on them, after Bluesky's chat in look and structure.

| Structure | Finding | Decision |
| --- | --- | --- |
| Notifications | Folding everything into Home's inbox drove action, but left nowhere to see everything written about you, likes and follows included. | A Notifications tab (the bell) as well: all of it, grouped, new ones marked and counted, with a tab of what waits, answered in place as on Home. Home keeps its inbox. |
| Chat | No way to talk the work over: questions about an evaluation, a payment or a plan went outside the network. | Conversations as atproto spaces (`com.example.chat`, lexicons/README.md): each member writes messages to its own repo in the space; only members read them. Messages may share a public record. |
| Privacy | Every record had been public. | Space records stay out of the public store and index; only spaces the viewer is a member of are exposed; each conversation says who can read it and that it is not encrypted; a conversation one is not in is "not found", the same as one that does not exist. |
| Navigation | Three tabs. | Bluesky's five: Home, Explore, Chat, Notifications, Profile, each counting what it means. |
| Sharing | A record could be linked, not sent. | "Send in a message" in every record's menu, as Bluesky sends a post; "Message" on every other account's profile. |

### Round 6: a Hypercerts app for everyone (December 2026)

| Structure | Finding | Decision |
| --- | --- | --- |
| Principles | Shaped by Bluesky's information architecture (a following timeline as Home, a notifications tab), and silent on what Hypercerts are for. | Rewritten around the purpose (work found, trusted and funded) in four groups; Bluesky is the visual language only (principle 15). |
| References | Every reference counted alike: a claim using a tag asked the tag's author to acknowledge it (8 false asks), and an evaluation citing measurements asked their measurer (1). | A grammar read from the lexicons: *about*, *names*, *answers*, *uses*, *points*. Only the lexicons' own cases ask. |
| Home | A timeline of followed accounts: useful to the account that did the work, nearly empty for a funder or an evaluator that follows no one. | Needs your answer, then the work you are tied to, each card saying how. The same Home for every account. |
| Notifications | A tab mixing likes and follows with what asks for an answer. | Folded into Home's inbox; likes and follows are counts where they point. `/notifications` opens Home. |
| Navigation | Home, Search, Locations, Notifications, Profile. | Home, Explore (Search, Map, By date, Measurements, Collections, sharing `?of=`), Profile. |
| Profiles | Tabs for activity claims and collections: the shape of the account that did the work. A funder's profile had one tab of raw records. | Work (the list that account's Home shows), About (what others wrote, by who wrote it, with its answers; use counted apart), All records. |
| Work pages | Records about the work grouped by type; not who stands behind them. | "Who wrote about it": each account, what it wrote and what it paid. Each contributor's answer to being named. |
| Cards | Claim images sat where an author's picture sits. | The author's picture leads; the claim's image is media in the card. |
| Writing | The review showed the stored record, not that it is public or whom it will ask. | The review says the record is public and names the accounts it will ask to answer. |
| Tests | Only the signed-in account's experience was tested. | Every demo account's Home, inbox and profile are tested, against what `demo/expected.mjs` says each should find. |

### Earlier rounds

| Structure | Finding | Decision |
| --- | --- | --- |
| Navigation (round 3) | Organized by record type: a database browser. | Organized by intent. |
| Writing (round 3) | A like took a type choice, a form and a review. | Pointers take one press (principle 13). |
| Feedback (round 3) | Writes happened silently; deleting asked instead of offering undo. | A message with Undo for every write. |
| Record pages (round 3) | Edit, write, delete and the raw record all on the page. | Action bar; edit, delete and copy in the menu; details folded. |
| Editor (round 3) | No memory of types, values or unfinished work. | Recent types, values in use, you first among accounts, Today, drafts. |
| Aggregation (round 2) | Measurements one record at a time. | Scopes: the same map and charts for a record, a collection or an account. |

## 7. Tested with every account

What each demo account finds, from `tests/everyone.test.ts` (which checks
`demo/expected.mjs`). Only the first account signs in to the app; the
others' Homes are built by the test, and the app shows the same work list
on each one's profile.

| Account | Takes part by | Waits for its answer | Home: work, ties | Wrote about it | Only uses its records | Conversations (unread) |
| --- | --- | --- | --- | --- | --- | --- |
| Ken Henderson | doing the work | 11 evaluations | 22: wrote, following | 7 accounts | – | 6 (2) |
| Parcelmark Clearinghouse | evaluating | – | 7: wrote about | 1 account (answers) | 8 claims use its tags | 1 (1) |
| Loamline Analytics | measuring, evaluating | – | 15: wrote about, following | 2 accounts | 1 evaluation cites it | 2 (2) |
| Halvard Assurance | certifying | – | 2: wrote about | 1 account (answers) | – | 2 (1) |
| Loess & Lime Soil Laboratory | measuring, contributing | 1 claim naming it | 7: contributed, wrote about | 1 account | – | 1 (1) |
| Willowbend Conservation District | evaluating, funding | – | 1: wrote about, funded | – | – | 1 (1) |
| Cardinal Valley Grain Cooperative | gathering, funding, contributing, measuring | 1 claim naming it | 16: wrote, contributed, wrote about, named, gathered, funded, following | 1 account | – | 1 (0) |
| Maya Ortiz | contributing, evaluating | 1 claim naming her | 15: contributed, wrote about, following | 1 account | – | 1 (0) |

One conversation, between Halvard Assurance and Loamline Analytics, has no
other member: the tests check that no other account can see it.

Accounts the demo lacks are tested with neutral records: one that only
funds, one that only follows, one with nothing, and one named through a
contributor information record.

## 8. Scoring

Score each opportunity before building it:

- **Reach** (1–3): how many jobs, and how many of section 1's ways of
  taking part, it touches.
- **Frequency** (1–3): how often those jobs happen.
- **Gain** (1–3): how much friction or confusion it removes.
- **Effort** (1–3): how much it costs to build and keep.

Priority = Reach × Frequency × Gain ÷ Effort. An opportunity that breaks a
principle or tips a balance (section 3) is not scored; it is redesigned
until it does not.

## 9. Process

1. **Walk** every job with every lens (section 4), on a phone, as more than
   one account.
2. **Score** the opportunities (section 8) and list them below.
3. **Sketch** the top ones against a pattern from section 5.
4. **Build** them, and add a task with a press budget to `scripts/tasks.py`
   for each job they change.
5. **Measure**: `tests/everyone.test.ts` passes for every account, tasks
   within budget, `scripts/critique.py` clean. A new demo account gets its
   entry in `demo/expected.mjs` first.
6. **Log** what changed in docs/critique-log.md, and update this backlog.

## 10. Backlog

### Round 7 (built)

| # | Opportunity | Jobs | R | F | G | E | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| O32 | Notifications tab: everything new about you, grouped, counted | J12 J4 | 3 | 3 | 2 | 1 | 18 |
| O33 | Chat in atproto spaces, after Bluesky's | J11 | 3 | 3 | 3 | 3 | 9 |
| O34 | Share any record in a conversation; message any account from its profile | J11 J10 | 3 | 2 | 2 | 1 | 12 |

### Round 6 (built)

| # | Opportunity | Jobs | R | F | G | E | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| O20 | Ask only where the lexicons ask (relation grammar) | J3 J4 | 3 | 3 | 3 | 2 | 13.5 |
| O21 | Home as your inbox and your work, the same for every account | all | 3 | 3 | 3 | 3 | 9 |
| O22 | Profiles: Work, About, All records | J7 J10 | 3 | 2 | 3 | 2 | 9 |
| O23 | Who wrote about it, and each contributor's answer, on work pages | J4 J10 | 3 | 2 | 3 | 2 | 9 |
| O24 | Explore: search, map, time, numbers and collections in one place | J7 J8 | 2 | 3 | 2 | 2 | 6 |
| O25 | The review says a record is public and whom it asks | J1–J6 | 3 | 2 | 2 | 1 | 12 |
| O26 | Tests and expectations for every demo account | all | 3 | 1 | 3 | 1 | 9 |

### Next

| # | Opportunity | Jobs | R | F | G | E | Priority | Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O27 | A ledger of funding for any scope: receipts, totals by currency, by funder | J6 J10 | 2 | 2 | 3 | 2 | 6 | Totals exist in stats and "Who wrote about it"; a ledger view would join them. |
| O28 | Linked wallets on profiles (`app.certified.link.evm`) | J6 J10 | 2 | 1 | 2 | 1 | 4 | Shown under All records today. |
| O29 | Boards as their own view (`org.hyperboards.board`) | J5 J10 | 2 | 1 | 2 | 2 | 2 | Today a board is a record page and a "gathered" tie. |
| O30 | Off-network contributors: invite them to answer with an account | J4 | 1 | 1 | 3 | 3 | 1 | Contributors named by a web address show "Not on the network to answer". |
| O15 | Swipe an inbox item to acknowledge or reject (phones) | J4 | 2 | 3 | 2 | 3 | 4 | Needs a gesture that never fires by accident while scrolling. |
| O16 | First-run guide for an empty repo | J1 J7 | 2 | 1 | 3 | 2 | 3 | Empty states explain each screen; a guide would join them. |
| O17 | Quick comment: an attachment of `contentType` comment from a text box | J3 | 2 | 2 | 2 | 2 | 4 | `title` is required, so the box needs a title line. |
| O18 | Keyboard navigation of lists (j/k, enter) | J3 J4 | 1 | 2 | 1 | 1 | 2 | |
| O19 | Live data from a PDS and a relay | all | 3 | 3 | 3 | 3 | 9 | Out of scope while the app runs on demo data. |
| O31 | Organizations that sign in as several people | all | 2 | 2 | 2 | 3 | 2.7 | Out of scope: one signed-in account (CLAUDE.md). |
| O35 | Reply to one message, and react to it | J11 | 2 | 3 | 2 | 2 | 6 | Bluesky has both; a reply needs a reference to a record in a space, which a strong reference cannot hold. |
| O36 | Name a group conversation; add and remove members; invites through each account's inbox space | J11 | 2 | 2 | 2 | 3 | 2.7 | Atmosphere Groups specifies the inbox space (`org.atgrp.inbox`). |
| O37 | Who may start a conversation with you (everyone, those you follow, no one) | J11 | 2 | 2 | 2 | 2 | 4 | As Bluesky's chat settings; a record in your repo would say it. |
| O38 | Read state and new messages from the space's sync, not the device | J11 | 3 | 3 | 2 | 3 | 6 | Out of scope while the app runs on demo data (with O19). |

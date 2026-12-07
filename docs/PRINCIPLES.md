# First principles

What this app holds to be true. Every design decision traces back to one of
these; when two pull apart, the lower number wins. Each has a test, so a
change can be checked against it (see docs/CRITIQUE.md and docs/UX.md).

## The purpose

Hypercerts exist so that work worth funding can be found, trusted and
funded. Anyone records work they did. Anyone adds evidence, measures it,
assesses it, vouches for it, gathers it or funds it. The accounts it is
about answer for what is said of them. Each record added makes the next
decision about that work easier, in whichever app it is made.

This app is one window onto that record for everyone in it: whoever does
the work, contributes to it, measures, assesses, gathers or funds it, and
whoever only wants to look. Everyone gets the same app, filled by what they
have done.

## Foundations

1. **The record is the unit of truth.** Everything on screen is a record, a
   property of one, or a count, chart or map derived from records the reader
   can open. The app adds no facts of its own, and what a record leaves out
   stays out: most records have no image, and one with none shows no picture
   made up for it.
   *Test: every number and shape on a screen links to the records behind it;
   a record with no image shows its type on a plain tile, or nothing.*

2. **The lexicons are the language, and their structure is the grammar.**
   Record types and properties are named as the lexicons name them. What a
   reference means comes from the property it sits in: a record is *about*
   what its `subject`, `subjects`, `items`, `for` or `to` name; it
   *names* the accounts in `contributors`, `evaluators`, `measurers`, `from`
   and `identifier` (directly, or through a record describing one); acknowledgements and badge
   responses *answer*; likes, reposts and follows only *point*; every other
   reference *uses* what it names (a tag, a location, a definition, a
   measurement cited as evidence). What is about a record, names it or
   answers it becomes part of its story; what uses it is counted as use.
   *Test: every noun is a `typeName()` or `propertyName()`, an AT Protocol
   term or a plain interface word; every relation shown comes from
   `relationOf()` (src/lib/relations.ts), whose table is tested.*

3. **The app has no subject.** It does not know what work is being claimed,
   and never guesses. Meaning comes from the data: titles, metrics, units,
   tags, locations. Work need not have a place, a measurement or a payment,
   and no screen assumes it does.
   *Test: `npm run vocab` passes; every screen renders for records with no
   locations, measurements or receipts.*

4. **Every account is the same account.** There are no roles and no modes.
   Whoever did the work, a contributor, a laboratory, an evaluator, a
   network, a funder and a reader see the same screens, in the same order,
   with the same actions. What fills them is only what the account has done
   and what others have written about it.
   *Test: no code path reads anything about the signed-in account except its
   DID, its records and the records about them; `tests/everyone.test.ts`
   builds every demo account's Home and profile and finds each one useful.*

5. **Your repo is yours, and your record travels.** You can see everything
   in it, change it, take it away in open formats, and see exactly what a
   record will be, and who can read it, before it is written: anyone, for a
   record in your repo; only its members, for a record in a space (an
   atproto space, such as a conversation), which is access control, not
   encryption, and the app says so. Nothing in a space ever reaches a public
   view. Updates keep the earlier version reachable. Records written by any
   app on the network are read alike.
   *Test: every record type can be created, edited and deleted; Settings
   downloads the repo and your messages; strong references to old CIDs open
   the old version and say so; the review before writing says the record is
   public, and every conversation says who can read it; no space record or
   message reaches the public index (`tests/spaces.test.ts`); no code reads
   which app wrote a record.*

6. **Provenance and consent before content.** Any account may write about
   any record, so who wrote a record, and when, is shown before what it
   says. The answer of the account it is about (acknowledged, rejected, not
   yet answered, or unable to answer because it is not on the network) is
   shown with it wherever the lexicons give one.
   *Test: every record in every list starts with its author and date; a
   record about someone else's shows that account's answer.*

## Structure

7. **Work is the center.** An activity claim, or a collection of them, is
   what evidence, measurements, assessments, badges, funding, contributors and
   answers gather around. Accounts are known by the work they do,
   contribute to, assess, gather and fund; places and times by the work in
   them.
   *Test: every record about a piece of work is one press from that work's
   page, and every work card shows who wrote it and who has written about
   it.*

8. **Trust is recorded, never scored.** The app shows what was written
   about work, by whom, and how it was answered. It never rates, ranks or
   judges work itself, and nothing is ordered by popularity: lists are
   ordered by time or by the reader's own relations to the work. Likes are
   counted, and never sort or filter anything.
   *Test: no computed score; every sort is by a date or a relation.*

9. **Relations bring work to you.** What you wrote, contributed to, wrote
   about, are named in, gathered or funded, and what you follow, decide
   what you see first. Following is one relation among them, not the frame.
   *Test: Home lists work by the reader's relations to it, each item naming
   them.*

10. **One view, every scale.** A record, a collection with its items and an
    account are scopes; the same list, map, time and data views serve each,
    and wider views link down to the records they sum.
    *Test: Explore's views take `?of=` any record, collection or account.*

11. **Four ways in, in one place.** Every record can be reached by its
    author (profile), its type and content (search), its place (map) and its
    time (records by date). Explore holds all four side by side, because no
    one of them suits all work.
    *Test: each way in is one press from the others, and Explore is one
    press from any main screen.*

## Interaction

12. **What needs you comes first.** Records whose lexicons expect your
    answer (an acknowledgement or a badge response) and that you have not
    answered are counted on the Home tab wherever you are, gathered at the
    top of Home, and answered in one press, singly or all of one account's
    records of a kind at once. Nothing else asks for your answer. What is
    new about you is counted on Notifications, and conversations with
    messages you have not read on Chat; each count is said in words too.
    *Test: the count is on the Home tab; answering takes one press; only
    the lexicons' own cases ask (`tests/everyone.test.ts`); new
    notifications and unread conversations are counted on their tabs.*

13. **Effort follows meaning.** Records that only point (like, repost,
    follow, acknowledgement) take one press and are undone with one press.
    Records that say something get the lexicon's form, values already in use
    on the network, and a review of the stored record before it is written.
    *Test: task budgets in `scripts/tasks.py`.*

14. **Every write answers back.** The result shows where you are. A
    pointer's state changes in place (a filled heart, a count, "Following"),
    and a sent message appears in its conversation; every other write gets a
    short message saying what was written, with Undo where it can be undone.
    *Test: pointers toggle in place; a sent message shows in place;
    creates, updates, deletes and answers show a message, and deletes and
    answers offer Undo.*

## Presentation

15. **Borrow the pattern the job already knows.** Each job gets the pattern
    people already know for it: answers come as an inbox, work as cards,
    funding as a ledger, a profile as a record of work with what others
    said, places as a map, time as a timeline, an exchange as a thread,
    what is new as notifications, and talking it over as a chat.
    Bluesky's design system is the visual language; its information
    architecture is not the model.
    *Test: each screen names the job it serves and the pattern it follows
    (docs/UX.md).*

16. **One primary action per screen, and nothing a link can carry.** A
    screen shows what it is for; depth lives one press away. Secondary
    actions live in a menu. If removing something loses nothing, it goes.
    *Test: one solid primary button per screen; record pages show at most
    four actions before the menu.*

17. **Everyone, everywhere.** WCAG AA contrast and target size; a 360 px
    phone to a 1920 px screen, each screen in its column; light, dim and
    dark; status never by colour alone; motion only answers an action.
    *Test: `scripts/critique.py --all-widths --all-themes` passes, and
    `scripts/smoke.py` at four widths.*

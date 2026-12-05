# First principles

What this app holds to be true. Every design decision traces back to one of
these; when two pull apart, the lower number wins. Each has a test, so a
change can be checked against it (see docs/CRITIQUE.md and docs/UX.md).

The goal they serve: one app in which anyone, whatever their work, can do
everything the Hypercerts lexicons allow, and enjoy doing it.

## Foundations

1. **The record is the unit of truth.** Everything on screen is a record, a
   property of one, or a count, chart or map derived from records the reader
   can open. The app adds no facts of its own.
   *Test: every number and shape on a screen links to the records behind it.*

2. **The lexicons are the language.** Record types and properties are named
   as the lexicons name them, everywhere. A person who learns the app has
   learned Hypercerts, and can read the same records in any other app.
   *Test: every noun is a `typeName()` or `propertyName()`, an AT Protocol
   term, or a plain interface word.*

3. **The app has no subject.** It does not know what work is being claimed,
   and never guesses. Meaning comes from the data: titles, metrics, units,
   tags, locations.
   *Test: `npm run vocab` passes.*

4. **Every account is the same account.** There are no roles and no modes.
   Whoever signs in can write, edit, delete and answer every record type the
   lexicons define. The app adapts to what an account has done (its records,
   its follows), never to what it is said to be.
   *Test: no code path reads anything about the signed-in account except its
   DID, its records and the records about them.*

5. **Your repo is yours.** You can see everything in it, change it, take it
   away in open formats, and see exactly what a record will be before it is
   written. Updates keep the earlier version reachable.
   *Test: every record type can be created, edited and deleted; Settings
   downloads the repo; strong references to old CIDs open the old version.*

6. **Provenance before content.** Any account may write about any record, so
   who wrote a record, and when, is shown before what it says. Yours and
   others' are always told apart.
   *Test: every record in every list starts with its author and date.*

## Structure

7. **References are conversations.** Records matter through what points at
   them. A record shows what was written about it and how that was answered,
   as a thread, newest activity first; a strong reference is honest about the
   version it pinned.
   *Test: an answer (acknowledgement, badge response) appears under the
   record it answers, wherever that record is listed.*

8. **One view, every scale.** A record, a collection with its items and a
   whole repo are the same kind of thing at different sizes. The same map,
   charts and lists serve all three; wider views link down to the records
   they sum, and records link up.
   *Test: Locations, Measurements and Records by date take `?of=` any record,
   collection or account.*

9. **Four ways in: who, what, where, when.** Every record can be reached by
   its author (profile), its type and content (search), its place (map) and
   its time (records by date). The Home timeline joins them for the accounts
   you follow.
   *Test: each of the four is one press from any main screen.*

## Interaction

10. **What needs you comes first.** Records about yours that wait for an
    answer are counted wherever you look, gathered in one place, and
    answered in one press, singly or all at once.
    *Test: the Unanswered count is visible on Home and in Notifications, and
    answering takes one press.*

11. **Effort follows meaning.** Records that only point (like, repost,
    follow, acknowledgement) take one press and are undone with one press.
    Records that say something get the lexicon's form, values already in use
    on the network, and a review of the stored record before it is written.
    *Test: task budgets in `scripts/tasks.py`.*

12. **Every write answers back.** The result shows where you are. A
    pointer's state changes in place (a filled heart, a count, "Following");
    every other write gets a short message saying what was written, with
    Undo where it can be undone.
    *Test: pointers toggle in place; creates, updates, deletes and answers
    show a message, and deletes and answers offer Undo.*

## Presentation

13. **Familiar beats novel.** Where a social app already has a pattern people
    know (timeline, thread, action bar, profile tabs, notifications, compose
    button, menus, messages with undo), use it, in Bluesky's design system.
    Invent only where Hypercerts has no analogue.
    *Test: each screen names the pattern it follows (docs/UX.md).*

14. **One primary action per screen, and nothing a link can carry.** A screen
    shows what it is for; depth lives one press away. Secondary actions live
    in a menu. If removing something loses nothing, it goes.
    *Test: one solid primary button per screen; record pages show at most
    four actions before the menu.*

15. **Everyone, everywhere.** WCAG AA contrast and target size; phone to
    desktop; light, dim and dark; status never by colour alone; motion only
    answers an action.
    *Test: `scripts/critique.py --all-widths --all-themes` passes.*

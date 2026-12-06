# The app's own lexicons

Everything else this app reads and writes is defined by
`@hypercerts-org/lexicon`. Chat is not, so its two lexicons live here:

- `com.example.chat`: a space type (atproto Spaces, `type: "space"`) for a
  conversation among its members, one space per conversation (`key: tid`).
- `com.example.chat.message`: a message, written by each member to its own
  repo in the space. Its properties follow the shape of Bluesky's chat
  messages (`text`, an `embed` of a record, `createdAt`).

They use the `com.example` namespace the atproto Spaces guide uses for its
examples, until a shared lexicon for chat in spaces exists; then the two
NSIDs in `src/lib/spaces.ts` change and nothing else does.

`npm run demo:build` adds them to `src/lexicon/lexicons.json` with the
Hypercerts lexicons.

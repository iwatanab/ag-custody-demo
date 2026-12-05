# Demo storyline

`demo-plan.txt` lists 11 accounts and 46 signed statements. It is the source of
truth; the scripts only sign in and post.

The app reads the same file and can do all of this from its Storyline tab:
create the accounts, publish the statements, reset. The scripts remain for
working from a terminal, and `ledger.ps1` can also check the private files
against their published hashes.

Run these from this folder, in Windows PowerShell:

1. In Render, add `com.marnalun.*` to `TAP_COLLECTION_FILTERS` (Tap) and to
   `RECORD_HISTORY_COLLECTIONS` (Hyperindex).
2. `.\upload-lexicons.ps1 -AdminKey 'your-admin-api-key'`, then restart
   Hyperindex.
3. `.\seed-demo.ps1 -Password 'pick-a-demo-password' -DryRun`
4. `.\seed-demo.ps1 -Password 'pick-a-demo-password'`
5. `.\ledger.ps1 -PrivatePath .\private`
6. Optional: `.\break-a-seal.ps1 -Password 'pick-a-demo-password'`, then the
   ledger again. Run step 4 again to put everything back.

`lexicon-bundle.zip` holds the Hypercerts 2.1.0 Lexicons plus the five in
`../lexicons`. `private/` holds what stays off the network: exact boundaries
and model inputs. Only their hashes are published.

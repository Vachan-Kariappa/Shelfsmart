# AI_LOG

## 1. Tools used, and for what

- **Claude (Anthropic)** - built the first version of the project: architecture, Express/SQLite
  backend, tests, React UI, and README; drafted the Copilot prompts for the UI/feature work.
- **GitHub Copilot (agent mode)** - ran git commands and pushed the repo to GitHub; implemented
  the UI/feature changes (restyle, tabs, discard bill, out-of-stock highlighting, archive/remove
  item, bill history, search and quantity controls) and the over-stock quantity fix.

## 2. Key prompts / instructions (3-5)

1. "Here is the task from Bijasa [task brief pasted]. Can you help me with this."
2. "I need UI changes: locked billing/discard, easier navigation UI using a reference image, red out-of-stock marking, bill history with details, remove item when out of stock, and bill creation with search, a selector, quantity +/- controls, and typing."
3. "Implement the ShelfSmart UI/feature changes: locked billing/discard, easier tab navigation using a reference image, red out-of-stock marking, bill history with details, remove item when out of stock, and bill creation with search, selector, quantity +/- controls, and typed quantities."
4. "Fix the bill builder so quantities can exceed stock: remove quantity clamping, show inline over-stock warnings, keep Save enabled, show a clear server 409 rejection with shortages, keep quantities editable, and add Create bill to the Dashboard."

## 3. Where the AI was wrong or unsafe, and how it was caught/fixed

- **Dependency conflict (real, from the build):** the first `package.json` pinned Vite 6 in the
  client while Vitest (server) pulls Vite 5, so npm installed two Vite copies and the client
  `tsc` typecheck failed with incompatible `PluginOption` types. Caught by running
  `npm run typecheck` / `build`; fixed by aligning the client to Vite 5.
- **Quantity clamping blocked the required bill-rejection case:** the Claude-drafted prompt told
  Copilot to clamp quantity to stock. Copilot implemented it, so the UI never let me exceed stock
  and the task's required whole-bill-rejection case could not be demonstrated from the UI.
  I caught it by manually testing over-limit quantities in the browser, then asked for the clamp
  to be removed, an inline warning added, and the server's 409 error shown clearly.
  Root cause: a bad instruction from me/Claude, not a Copilot bug.
- **First UI was missing basics and locked me into a bill (found by using it):** Claude's first
  version met the required rules, but when I used the app I could not leave a bill once I started
  it, and there was no out-of-stock marking, no bill history and no way to remove an item. I caught
  this by using the app like a shopkeeper, then asked for a discard button and those features in the
  next round of changes.
- **Layered stock protection (my own finding):** I removed only the first shortage check in
  `createBill` and ran the tests myself; all 13 still passed, because the guarded SQL decrement and
  the transaction rollback still rejected the bill. I later had Copilot repeat the experiment and it
  got the same result. So the stock rule has two layers, and the tests do not tell them apart. For
  example, no test checks the error message when several items are short at once.

## 4. What I wrote or checked myself

- Decided the product requirements for the second round: a discard button, red out-of-stock
  marking, bill history with details, archiving instead of deleting items, and a bill builder with
  search, a selector, +/- buttons and typed quantities.
- Tested the UI manually after the changes and noticed the quantity clamp, which contradicted the
  task's "reject the whole bill" rule; I had it removed.
- Looked at the dashboard layout and decided to keep the tabs.
- Ran npm install, test and dev locally on Windows, fixed the PowerShell execution-policy error and
  the nested-folder mistake, created the GitHub repository and pushed it.
- Read `createBill` in `server/src/service.ts` and worked through how it works: one transaction so
  a failed bill rolls back everything, duplicate lines merged before the stock check, and a second
  `WHERE stock >= ?` guard on the decrement so stock can't go negative even if the first check is
  removed. Also read why archiving keeps the item row (old bills still need it).
- Broke the stock check on purpose to see if the tests catch it. I ran two attempts myself:
  removing only the first shortage check (all 13 tests still passed), and removing the checks plus
  the decrement call (5 tests failed, including archiving an item after a sale, because stock never
  went down). Copilot then ran a third version at my request, with both checks removed but the
  decrement kept: 3 tests failed ("rejects the WHOLE bill", the duplicate-lines test and the
  exact-remaining-stock test), each expecting 409 but getting 201. After each experiment the file
  was restored with `git restore`, and all 13 tests passed again.
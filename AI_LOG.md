# AI_LOG

## 1. Tools used, and for what

- **Claude (Anthropic)** - built the first version of the project: architecture, Express/SQLite
  backend, tests, React UI, and README.
- **GitHub Copilot (agent mode)** - used to run git commands and push the repo to GitHub.
- **GitHub Copilot (agent mode)** - used to implement the UI/feature changes: restyle, tabs,
  discard bill, out-of-stock highlighting, archive/remove item, bill history, search and
  quantity controls, and the over-stock quantity fix.
- **Claude (Anthropic)** - drafted the Copilot prompts for the UI/feature work.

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

## 4. What I wrote or checked myself

- Tested the UI manually after the changes and noticed the quantity-clamping problem.
- Decided the layout stays as tabs.
- Ran npm install, test, and dev locally on Windows and fixed the PowerShell execution-policy error.
- Fixed the nested-folder issue.
- Created the GitHub repository and pushed it.
- TODO(Vachan): code reading
- TODO(Vachan): break-the-stock-check experiment

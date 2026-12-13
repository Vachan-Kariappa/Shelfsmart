# AI_LOG

## 1. Tools used, and for what

- **Claude (Anthropic)** - built the first version of the project: architecture, Express/SQLite
  backend, tests, React UI, and README.
- **GitHub Copilot (agent mode)** - used to run git commands and push the repo to GitHub.

## 2. Key prompts / instructions (3-5)

1. "Here is the task from Bijasa [task brief pasted]. Can you help me with this."
2. "I need UI changes: locked billing/discard, easier navigation UI using a reference image, red out-of-stock marking, bill history with details, remove item when out of stock, and bill creation with search, a selector, quantity +/- controls, and typing."
3. not yet run
4. "Push the current commit to GitHub using https://github.com/Vachan-Kariappa/Shelfsmart.git. Check git status and log, commit uncommitted changes if present, configure the origin if needed, rename the branch to main, and push it."

## 3. Where the AI was wrong or unsafe, and how it was caught/fixed

- **Dependency conflict (real, from the build):** the first `package.json` pinned Vite 6 in the
  client while Vitest (server) pulls Vite 5, so npm installed two Vite copies and the client
  `tsc` typecheck failed with incompatible `PluginOption` types. Caught by running
  `npm run typecheck` / `build`; fixed by aligning the client to Vite 5.
- TODO (strongly recommended): add one *behavioural* case you found yourself. Ideas to try, then
  describe honestly what happened: send a bill with `quantity: 0` or `-1`; send the same item
  twice in one bill; edit an item's price and check old bills; break the stock check on purpose
  and see whether the tests catch it.

## 4. What I wrote or checked myself

- Ran npm install, test, and dev locally on Windows and fixed the PowerShell execution-policy error.
- Created the GitHub repository and pushed it.
- TODO(Vachan): testing
- TODO(Vachan): code reading
- TODO(Vachan): break-the-stock-check experiment

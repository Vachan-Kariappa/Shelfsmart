# AI_LOG

> DRAFT - Vachan: this is pre-filled from what actually happened while building, but you must
> edit it so it is true for YOU. Replace every `TODO`. Delete this note when done.

## 1. Tools used, and for what

- **Claude (Anthropic)** - generated the first version of the whole project: planning the
  architecture, backend, tests, React UI, and the README.
- TODO: add any other tool you used (Cursor, Copilot, ...), or say none.

## 2. Key prompts / instructions (3-5)

TODO: paste YOUR real prompts. For example, the first one was the task email itself:

1. "Here is the task from Bijasa [pasted the task brief]. Can you help me with this."
2. TODO: e.g. a follow-up where you asked for a change (UI, validation, a new test...).
3. TODO
4. TODO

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

TODO - be specific and truthful. Examples of things worth actually doing before you submit:
- Read `createBill` in `server/src/service.ts` line by line and explain it in your own words.
- Run the app, add items, try an over-stock bill, confirm stock didn't change.
- Temporarily remove the stock check, confirm the "not enough stock" test fails, then restore it.
- Changes you made (UI wording, validation, extra tests, etc.).

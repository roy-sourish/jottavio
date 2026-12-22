# Decisions

Why each fix was made the way it was. About four lines per entry.

## H2: Blocks are plain text only

- **Problem:** The editor showed formatting (from a paste, a drop or Ctrl+B) that was gone after a reload. After a rich paste, `/` also stopped opening the slash menu.
- **Cause:** A block's `content` is a plain string, so the store can't hold formatting the screen can show. The pasted elements also added line breaks to `innerText` that `getCaretOffset()` doesn't count, so the text and the caret position disagreed.
- **Choice:** `contentEditable="plaintext-only"`. The browser refuses formatting from every route, so the screen can't show what we can't save. Cost: no inline bold, and it needs Firefox 136+.
- **Rejected:** An `onPaste` handler alone, because it misses drop and Ctrl+B. Saving the HTML, because rendering it back is an XSS risk, and the slash menu, `/ai` parsing and Markdown export all expect plain text.

## H3 + L2: Every block can take focus

- **Problem:** Backspace in the empty block below a divider, or in an empty first block, made the caret vanish. Dividers couldn't be deleted, and a page with only a divider had nowhere to type.
- **Cause:** The code assumed there is always a block above and that it can take focus. The first block has none above, and a divider was a plain `<hr>` that couldn't hold focus or receive keys.
- **Choice:** Dividers hold focus and handle their own keys. Deleting a block focuses the one above, or the one below. The only divider on a page becomes a paragraph. Cost: removing a divider from the block below takes two presses.
- **Rejected:** Skipping over dividers, because they still couldn't be deleted. Having Backspace delete the divider above, because one at the end of a page has no block below it.

## L8: Enter splits a block, Backspace merges it back

- **Problem:** Enter in the middle of text added an empty block below and left the text whole. Backspace at the start of a block did nothing.
- **Cause:** Neither key looked at the caret. Enter always meant "add below", and Backspace only acted on empty blocks.
- **Choice:** Split at the caret, and merge on Backspace. The DOM owns the text while typing, so each change is written to both the DOM and Redux. In a merge the lower block survives, so it only updates its own DOM text. Cost: Ctrl+Z can't reverse a split or merge, because the browser's undo only covers edits inside one block.
- **Rejected:** Updating only Redux, because the screen would keep the old text and the next keystroke would save it back. Keeping the upper block in a merge, because one component would have to change another's text.

## M5: Leave keys alone while text is being composed

- In Japanese, Chinese or Korean input, Enter accepts a word, but we treated it as "split the block". We now ignore every key during composition. Checking only `isComposing` was rejected, because Safari sends that Enter after composition has ended, marked only by `keyCode` 229. Tested with simulated events, not a real input method.

## Pure reducers: make ids and timestamps before the reducer runs

- `createPage` generated ids and six block reducers read the clock, so replaying the same action gave a different result. Those values are now made in `prepare` callbacks and travel in the action. Passing them in from each component was rejected, because every caller would have to remember to.

## H4: Name the AI model exactly, and check which one answered

- **Problem:** `/ai` was answered by a model we never chose or tested. Nobody noticed, because the replies were still valid.
- **Cause:** Google retired `gemini-2.5-flash` on 1 Dec 2026. Instead of returning an error, it sends requests for the old name to `gemini-3.5-flash-lite`. The reply says which model answered, but we ignored that field.
- **Choice:** Ask for `gemini-3.5-flash-lite` by name, and log a warning if another model replies. It took 2–4 s in a small test, and without streaming the user waits for the whole reply. Cost: slightly less detailed notes, and someone has to read the logs to see the warning.
- **Rejected:** `gemini-3.6-flash` and `gemini-3.8-flash`, because they took 8 s or more and often timed out. The `gemini-flash-latest` alias, because Google can change the model behind it, which is the same silent swap. Failing the request on a mismatch, because the reply is still validated and usable.

## M1: Put the prompt back when an `/ai` request fails

- **Problem:** When an `/ai` request failed, the toast said "Please try again", but the prompt was gone. Ctrl+Z couldn't bring it back.
- **Cause:** We clear the prompt as soon as Enter is pressed so the app feels quick (an optimistic update), but never undid that on failure. The browser's undo only covers typing, not text our code removes.
- **Choice:** A `restorePrompt` action that takes the page's id. If the block is still empty, it's swapped for a new one holding the prompt, because a block only reads its text from Redux when it first appears. If the user typed there, the prompt goes below; if they deleted the block, it goes at the end of the page. Cost: closing the tab mid-request still loses the prompt.
- **Rejected:** Restoring the text in the component's `catch`, because it would overwrite anything typed while waiting and do nothing if another page was open. Keeping the prompt until the request succeeds, because it gives up the instant response and needs new rules for Enter and edits during the wait.

## M10: Only the text before the caret is the `/ai` prompt

- **Problem:** Typing `/ai cats ` in front of an existing note sent the note to Gemini too. When the request succeeded, the note was gone for good. That also broke our promise that only the prompt leaves the browser.
- **Cause:** Once a block started with `/ai `, all of its text counted as the prompt, and then the whole block was cleared. The code never looked at the caret.
- **Choice:** The prompt ends at the caret, as it already does for the slash menu. The rest stays in the block, and the reply goes below it. Cost: pressing Enter in the middle of a prompt sends only the first part. The text alone can't tell that apart from a note, so we send less: a short prompt can be retried, but a sent note can't be taken back.
- **Rejected:** Remembering where the old text began, because that position must be tracked through every edit and is lost on reload. Running `/ai` only with the caret at the end, because Enter would split the block instead of running the command.

## M4: Retry only what a retry can fix

- **Problem:** Every failure was tried three times, including a bad API key and "too many requests".
- **Cause:** One `catch` treated all errors the same, because they were plain `Error`s with the status code buried in the text.
- **Choice:** The provider labels each error with a kind (`temporary`, `timeout`, `rate-limited`, `permanent`), and the loop retries only the first two. Only the provider knows what its status codes mean, so a second provider won't need changes to the loop. Cost: a 429 fails straight away, even if it would have cleared in a few seconds.
- **Rejected:** Checking status codes in the loop, because that ties it to Gemini. Retrying 429 with growing waits, as Google suggests, because a usage limit usually needs longer than our 30 seconds, and the user gets the prompt back to retry.

## M3: Every request has a time limit

- **Problem:** If Gemini never answered, the loading cat ran forever.
- **Cause:** `fetch` has no time limit that we control unless we give it one, and neither request did.
- **Choice:** 20 s per attempt, 30 s in total, 35 s in the browser, 40 s for the Vercel function. Each is longer than the one inside it, so the innermost fires first and gives the clearest error. Cost: a reply that needs more than 20 s is thrown away, though normal ones took 2–9 s.
- **Rejected:** A limit only in the browser, because the server would keep working, and paying, after the user gave up. A limit only per attempt, because three slow attempts would add up to a minute.

## L3: Limit what the model can send back

- **Problem:** The prompt asked for at most 50 blocks, but nothing checked, and one block could be any length.
- **Cause:** We treated an instruction to the model as if it were a guarantee.
- **Choice:** The schema asks for at most 50, and the validator rejects more than 50 blocks or 10,000 characters in a block, so the retry loop asks again. Cost: an oversized reply is paid for and thrown away.
- **Rejected:** Keeping the first 50, because the notes would stop halfway without the user knowing. Rejecting a divider that has text, because dropping the text loses nothing.

## L4: Keep the code language, and mark AI blocks

- **Problem:** Code from `/ai` exported to Markdown without its language, and nothing recorded which blocks the AI wrote.
- **Cause:** The schema never asked for a language, the validator didn't read one, and the thunk dropped all properties.
- **Choice:** An optional `language`, checked against a strict pattern because export writes it into the code fence, where a line break would break the file. The browser sets `aiGenerated`, because the model shouldn't decide that. Cost: the mark isn't used yet.
- **Rejected:** Rejecting the batch for a bad language, because the code itself is still good. Guessing the language from the code, because that needs a library and can be wrong.

## M7: Show "Untitled", but don't save it

- **Problem:** Clearing a page's title left a sidebar row with no width, so the page couldn't be clicked.
- **Cause:** The row showed the stored title as it was, and an empty string takes up no space.
- **Choice:** `displayTitle()` swaps a blank title for "Untitled" only on screen. Cost: every new place that shows a title has to remember to call it.
- **Rejected:** Saving "Untitled" when the title is empty, because it would put the word back each time someone cleared the title to type a new one.

## H5: A sidebar that slides over the editor on phones

- **Problem:** On a 375px screen there was no width left for text. On any screen, a long page list pushed "+ New Page" out of reach.
- **Cause:** The sidebar and the page padding had fixed widths, and the sidebar couldn't scroll.
- **Choice:** One flag, `sidebarCollapsed`. Below 768px the sidebar starts closed and slides over the editor; above that it sits beside it. The flag is reset when the window crosses that width, so a resize never leaves the page covered. Cost: the choice is forgotten on reload, and the breakpoint is written in both Tailwind and JS.
- **Rejected:** CSS alone, because it can't close the sidebar when a page is picked. Separate flags for phone and desktop, because only one applies at a time.

## L9: Store which page is loading, not just that something is

- **Problem:** The loading cat showed on every page during an `/ai` request, and dragging was blocked everywhere.
- **Cause:** `aiLoading` was a boolean, so it couldn't say which page it was about.
- **Choice:** `aiPageId` holds the id of the page that asked, or `null`. "Is anything loading?" comes from the same field. Still one request at a time, so a second `/ai` keeps its prompt and shows a toast. Cost: that user has to press Enter again later.
- **Rejected:** Adding a page id beside the boolean, because the two could disagree. Allowing several requests at once, because it needs a list of requests and costs more quota.

## L1: The slash menu belongs to its block

- **Problem:** The menu ran off the bottom of the window, stayed in place while the text scrolled, and stayed open after a keyboard page switch. A command clicked on the new page then changed a block on the old one later.
- **Cause:** It was placed once in screen coordinates, and only a click outside closed it. The clicked command waited in Redux for a block that was no longer on screen.
- **Choice:** The `ui` slice closes the menu on every page change. The menu sits inside the scrolling column, so the browser moves it with the text, and a pure function picks above or below when it opens. Cost: the menu's size is written as a constant, which must change when commands are added.
- **Rejected:** Closing the menu on scroll, because typing `/` near the bottom can itself scroll the page. Floating UI, because it adds a dependency for one menu. Closing it in each component that switches pages, because a new one could forget.

## L5: Fix three hook warnings, suppress the fourth

- **Problem:** Lint always showed four `exhaustive-deps` warnings, so a fifth, real one would have been easy to miss.
- **Cause:** Three effects or callbacks left out values that never change or are safe to add. The fourth, which sets a block's text when it mounts, leaves out `block.content` on purpose.
- **Choice:** Add the three, suppress the fourth with a comment, and make the rule an error. Cost: the suppression also hides any other dependency someone later forgets in that effect.
- **Rejected:** Adding `block.content` as the rule asks, because the text would be rewritten on every keystroke and the caret would jump to the start (typing `hello` gave `olleh`).

## L6: Tell assistive technology what the screen shows

- **Problem:** A screen reader couldn't tell which slash menu item was highlighted or that the AI was working. On a phone, Tab reached controls hidden behind the open sidebar.
- **Cause:** The highlight, the cat and the sidebar's overlay were only visual. Nothing in the HTML described them.
- **Choice:** `aria-activedescendant` names the highlighted item, a status line that is always on the page announces loading, and the editor is `inert` while the sidebar covers it. The screen width is subscribed to, because widening the window with the sidebar open changes nothing in Redux, and the editor would stay frozen. Cost: success isn't announced, and it hasn't been tested with a real screen reader yet.
- **Rejected:** Moving focus into the menu, because the user is still typing the query in the block. Putting the status role on the cat, because its phrase changes every 2 seconds and each one would be read out. A focus-trap library, because `inert` is built in.

## L7: Delete unused code instead of keeping it for later

- `axios`, `setPageIcon`, four cat animations, a 1.4 MB image and a stale build file were used by nothing, and Git keeps them if we ever need them. The page `icon` field stays, because the editor and the export read it.

## Lint: No promise may be ignored by accident

- **Problem:** In C4, a failed save went unnoticed and the user kept typing on unsaved data. Nothing stopped the same mistake from coming back.
- **Cause:** Calling an async function without `await` or `.catch` is valid TypeScript, so the compiler says nothing.
- **Choice:** `no-floating-promises` as an error. `void` marks a promise that is safe to ignore, with a comment saying why. Cost: the rule needs type information, so lint took about 8.5 s instead of 4.5 s when we tried it.
- **Rejected:** `no-misused-promises` as well, because it only flagged two event handlers that already catch their request and clipboard errors.

## Server config: The same strict checks on both sides

- **Problem:** A mistake that failed the build in `src/`, such as using `list[0]` without a check, passed in `server/`. Server code could also use `window`, which would crash at runtime.
- **Cause:** The server config was missing the app's strict flags. It also didn't set `lib`, and the default includes the browser's types.
- **Choice:** Use the same flags, and set `lib` to `ES2023` without the DOM. No existing code had to change. Cost: the flags are written in two files and must be kept the same.
- **Rejected:** A shared base config, because the two sides need different module, type and `lib` settings, and it would add a file to look through for seven flags.

## CI: Check the code before it reaches `main`

- **Problem:** Code could reach `main` with lint, test or build errors, and nobody would know unless they had run the checks by hand.
- **Cause:** The checks depended on someone remembering them, and on one laptop. Nothing on GitHub ran them or stopped a merge.
- **Choice:** A workflow runs lint, tests and build on a clean Linux machine for every pull request, and a ruleset on `main` refuses the merge until they pass. The workflow finds the problem; the ruleset enforces the result. It installs with `npm ci`, which stops if the lockfile and `package.json` disagree. Cost: no direct pushes to `main`, even for a typo, and a branch isn't checked until it has a pull request.
- **Rejected:** `npm install`, because it can change the lockfile on the runner and pass with packages we never committed (tried with a deliberate mismatch: `npm install` went green, `npm ci` went red). Three parallel jobs, because the whole run takes about 15 s, so there is little to gain.

## Colours: Name them by their job

- **Problem:** The app had no dark mode, and adding one would have meant choosing a second colour in every component.
- **Cause:** Components used shades such as `gray-50`. A shade says what a colour looks like, not what it is for, so nothing could swap it for a whole theme.
- **Choice:** Roles such as `bg-sheet` and `text-ink`, each with a light and a dark value in `index.css`. Components never need to know which theme is on. Cost: a new colour needs a name and two values, and we check the contrast ourselves.
- **Rejected:** DaisyUI, because it is a dependency with its own look for buttons and menus, and we wanted ours. `dark:` pairs in each component, because every element would carry two colours and it's easy to forget one.

## Theme: Keep the preference in `localStorage`

- **Problem:** The theme must be known before the first paint, or dark mode flashes white on every reload.
- **Cause:** IndexedDB, where the notes live, can only be read asynchronously, so the page could be painted before the answer arrives. React and Redux start later still.
- **Choice:** `localStorage`, which can be read at once, by a small script in `index.html` that runs before the page is drawn. We save the preference (`system`, `light`, `dark`), not the resulting theme, so "system" keeps following the OS. Cost: the same rule is written in `index.html` and `theme.ts`, because the script runs before any module loads.
- **Rejected:** Redux, because the theme belongs to the device, not to the notes, and Redux starts too late to prevent the flash.

## Motion: Animate one number, not five positions

- **Problem:** Closing the page list made the sheet jump. The list, its button and the sheet's padding all have to move together.
- **Cause:** Everything changed in a single frame. Putting a transition on each position would fix that, but some positions depend on the window's width, so the layout would also lag behind every resize.
- **Choice:** One registered CSS variable, `--sidebar-open`, moves between 0 and 1, and every position is calculated from it. The theme uses a view transition instead, which fades the whole screen at once. Cost: the browser redoes the layout on each frame. On a note with 152 blocks (dev build), most frames took 5 to 15 ms, after one of 50 to 80 ms at the start.
- **Rejected:** Colour transitions on every element for the theme, because buttons also have their own hover fades and parts would finish at different times. Animating typing or the slash menu's highlight, because a delay there feels like lag.

## To-do and code blocks: Extras beside one text component

- **Problem:** To-dos had no checkbox and code blocks showed no language, although both were already stored and exported.
- **Cause:** Every text type renders through `TextBlock`, which only drew the text.
- **Choice:** `TextBlock` stays the one component, and draws a checkbox or a language picker next to the text. Both are native controls, so keyboard and screen reader support come built in. Cost: `TextBlock` knows about two block types.
- **Rejected:** Separate `TodoBlock` and `CodeBlock` components, as first planned. A block changes type while the caret is in it (slash menu, Backspace merge). React would see a different component, replace the element, and the caret would be lost with it.

## Alt+Up/Down: One handler around every block

- **Problem:** Blocks could only be moved by dragging, or with the keyboard after first reaching the handle.
- **Cause:** There was no shortcut. Moving an element in the page can also take away its focus and caret.
- **Choice:** One key handler on `SortableBlock`, the wrapper every type shares. It reads the caret, moves the block, puts the caret back and scrolls to follow. It ignores keys the slash menu already used, and the language picker, where Alt+Down opens the list. Cost: a text selection becomes a plain caret after a move.
- **Rejected:** A handler in each block component, because a new type could forget it.

## Drag: Restore the caret when the library is done

- **Problem:** After a drag the caret was gone, so the next key did nothing.
- **Cause:** Pressing the handle takes focus from the text before the drag even starts. After `onDragEnd`, the library still animates the block and moves its element, which removes focus a second time.
- **Choice:** Read the caret on `pointerdown`, and restore it once the library's status is `idle`, checked once per frame. Cost: it depends on a status field of a library that is still before version 1.0.
- **Rejected:** Restoring in `onDragEnd`, because it was too early (tried: the dragged block lost focus again). Watching `isDropping`, because with reduced motion a cancelled drag never enters that phase (tried too).

## Page title: A textarea that grows

- **Problem:** A long title was cut off at the edge of the sheet.
- **Cause:** It was an `<input>`, which is always one line.
- **Choice:** A `<textarea>` in the same grid cell as a hidden copy of the text. The copy makes the cell as tall as the text needs, without measuring in JavaScript. Line breaks are refused, because the sidebar, the filename and the export expect one line. Cost: pasting a line break into the middle of a title moves the caret to the end.
- **Rejected:** `contentEditable`, because it needs all the care the blocks need. `field-sizing: content`, because not every browser we support has it.

## Loading and empty states: Only the two that were missing

- **Problem:** A slow start showed a blank screen, and an empty page showed nothing once it lost focus.
- **Cause:** React renders only after the notes are read, and the placeholder needed focus.
- **Choice:** "Opening your notes…" is plain HTML in `index.html`, hidden for the first half second so a normal start doesn't flash. The only block on an empty page always shows its hint. Cost: a few styles live in `index.html`, because `index.css` may load later.
- **Rejected:** A React loading screen, because React itself is part of what we wait for.

## Performance: `React.memo` yes, virtualisation no

- **Problem:** Typing got slower as the page got longer.
- **Cause:** A keystroke changes one block, but the block list re-rendered all of them. Almost all the time was script, not layout.
- **Choice:** `React.memo` on `SortableBlock`. It works without extra code because every prop is an id, a number, a boolean, or a block that keeps its reference until it changes (Redux Toolkit's Immer does that). Measured on a production build with the CPU slowed 4×, from key press to painted frame: 54 → 19 ms at 100 blocks, 114 → 27 ms at 300, 405 → 67 ms at 1000. Cost: a new prop that is created on every render, such as an inline function, would silently undo it.
- **Rejected:** Virtualisation for now. Blocks off screen would leave the page, which breaks Ctrl+F and puts the caret and dragging at risk, and 300 blocks no longer need it.

## Enter: It depends on the block

- **Problem:** Enter in a to-do started a plain paragraph, so every item of a list had to be made by hand. Enter in a code block jumped out of the code.
- **Cause:** One rule served every type: split here, and the rest becomes a paragraph. That suits a heading, but a to-do is one item of a list, and a code block is a small document of its own.
- **Choice:** A pure function (`utils/enterKey.ts`) decides, and `TextBlock` carries it out. A to-do starts another one, always unchecked because the new half is new work, and Enter on an empty one leaves the list. In code the browser adds the line break: that is an edit inside one block, which it does well and can undo. A new to-do changes our data, which the browser knows nothing about. Ctrl/Cmd+Enter leaves a code block. Cost: that key is hidden, and Chrome may undo several quickly typed lines at once.
- **Rejected:** Leaving code by pressing Enter on blank lines at the end, because blank lines are normal in code and we would be guessing. Inserting the line break ourselves, because it is more code for the same result.

## Slash menu: Only an empty code block opens it

- **Problem:** Enter after `cd /` in a code block deleted the `/` and added a block below.
- **Cause:** The menu opens on a `/` after a space, which is common in code, and Enter then picks its first item. The bug was there before, but Enter is now the normal key in code.
- **Choice:** In code the menu opens only when `/` is the only text, and `/ai` never runs, so code is never sent to Gemini by accident. This changes the locked slash menu contract. Cost: `/` can't insert a block from inside code that has text.
- **Rejected:** Never opening it in code, because an empty code block that is alone on its page could then not be changed into anything else.

## Phase 10: Find the gaps by breaking the code

- **Problem:** 417 tests passed, but nobody knew what they protected. `debounce` could stop saving anything, or C2 could come back, and CI stayed green.
- **Cause:** Tests were written along with each fix, so older code was skipped. A passing suite only speaks for the code it checks.
- **Choice:** Break the code on purpose, one change at a time, and see whether a test fails (mutation testing, done by hand). The unit gaps are closed first. Saving, reloading and tab locks will be tested in a real browser with Playwright. Cost: those tests are slower and need their own CI job, and the breaks were picked by hand, so others may still go unnoticed.
- **Rejected:** Trusting a coverage number, because it counts lines that ran, not results that were checked. A fake IndexedDB and fake locks in Vitest, because they show the code works with our imitation of a browser, and C2 happened between the parts, not inside one.

## Phase 10: One browser test, set up properly

- **Problem:** Nothing checked that a note survives a reload. The unit tests run in Node, which has no IndexedDB, tab lock or `contentEditable`.
- **Cause:** Saving and loading only meet in a real browser. C2 lost notes between those two parts, so testing each one alone can't catch it.
- **Choice:** Playwright runs the built app in its own pinned Chromium. The test types, waits until the text is in IndexedDB, reloads, and looks for the text. Breaking saving or loading on purpose makes it fail. Cost: the test knows the database's name and key, and Firefox and Safari aren't covered.
- **Rejected:** A fixed pause before the reload, because it is slow and still fails on a busy machine. Reloading at once, because it races the 500 ms save delay. Automatic retries, because they hide timing bugs. The dev server, because it isn't what ships.

## Phase 10: Prove that notes can't be lost again

- **Problem:** C2, C3 and C4 could each lose notes. They were fixed, but only hand checks covered the full behaviour in a browser, so a later change could bring one back.
- **Cause:** Each bug needs something that rarely happens: a failed load, a failed save or a second tab. Normal use, and the reload test, never reach them.
- **Choice:** One browser test per bug. The test makes the browser's own IndexedDB calls throw. To show nothing was saved, it moves the page's clock past the 500 ms save delay and then reads the disk. Putting each old bug back makes its test fail. Cost: the error is faked, so a disk that is really full isn't tested.
- **Rejected:** A "fail now" switch in the app, because test code would ship to users. Checking the disk straight away, because the save hasn't had time to happen, so the test would pass even with the bug.

## Phase 10: Check the screen and the disk

- **Problem:** The slash menu, spaces and Enter were only checked by hand, and each of them once lost or cut text.
- **Cause:** While someone types, the browser owns the text and Redux keeps a copy. A bug can change one of them and not the other, and the unit tests only see the copy.
- **Choice:** After real key presses, each test compares every block's type and exact text in IndexedDB, and the text on the screen as well. To prove the tests work, I broke the app in 16 ways, one copy each, and every break made a test fail. One needed two changes: Chromium keeps extra spaces in `plaintext-only` elements by itself, so removing our `pre-wrap` alone did nothing. Cost: the tests find blocks by `data-block-id`, because blocks have no accessible name yet.
- **Rejected:** Playwright's `toHaveText`, because it ignores extra spaces, which is the very bug to catch. Repeating every rule here, because the unit tests already cover the rules, and faster.

## Phase 10: Fake the AI's reply, watch everything that is sent

- **Problem:** The app promises that only the `/ai` prompt leaves the browser, and nothing checked that. Paste and export were only checked by hand.
- **Cause:** The unit tests replace `fetch`, so they see the one request they expect. They can't notice a second one, or data added by another part of the app.
- **Choice:** The test answers `/api/generate` itself, and records every request that carries data or goes to another site. There must be exactly one, holding the prompt and the provider's name. Paste goes through the browser's real clipboard with Ctrl+V, and export reads the downloaded file. 15 breaks on purpose were all caught. Cost: a change in our server's reply format wouldn't be noticed here, only by the types both sides share.
- **Rejected:** Calling Gemini for real, because it costs money, gives a different answer each time and needs the key on CI. Sending a made-up paste event, because the browser doesn't insert anything for one, so it would only test our own handler.

## Phase 10: Drag for real, one visible step at a time

- **Problem:** Dragging, Alt+Up/Down and small things like a to-do's tick were only checked by hand. If a drop isn't passed on to the store, the screen looks right until the next reload.
- **Cause:** During a drag the library moves the real elements, and Redux only hears about it at the end. The screen and the saved note agree only if our code passes it on, and a unit test can't see the screen.
- **Choice:** Move the mouse and press the keys for real, and wait until the new order shows on the screen before the next step. Then compare the disk, reload and compare again. Of 14 breaks on purpose, 13 were caught. The last one does no lasting harm: the library gives focus back to the handle by itself. One test had to be turned around, because with Alt+Up the caret already scrolls the page, so it passed without our scrolling. Cost: the test knows the library's attribute for the empty copy it leaves in the block's place.
- **Rejected:** Fixed pauses between the steps, because they are slow and still fail on a busy machine. Calling the drop handler directly, because the mistakes happen between the library and our code.

## C1: Cap the prompt, and let the firewall count requests

- **Problem:** `/api/generate` is a public URL that spends our Gemini key. In a test with a fake Gemini, 200 requests from one IP all got through, and so did a prompt of 4,000,000 characters.
- **Cause:** The route only checked that the prompt wasn't empty. It also can't count requests by itself: serverless functions come and go and share no memory.
- **Choice:** Prompts stop at 2,000 characters. The server's check is the guard, and the browser's keeps a note pasted by mistake from being sent. A Vercel firewall rule allows 20 requests per 10 minutes per IP and answers before our code runs. Cost: the rule lives in Vercel and not in git, counts per region, and can only be tested on a deployment.
- **Rejected:** Upstash Redis with a daily limit per visitor. The free Gemini quota is about 15 to 20 requests a day for everyone together, so a limit would share it out but not make it bigger. In V2 users bring their own key or use OpenCode. Until then one visitor can use up the day's quota. Vercel's rate limit SDK, because it still needs a rule in the firewall and adds a package.

## Link preview: Tags in `index.html`, images in git

- **Problem:** A shared link would show only an address, with no card. Browsers that can't show an SVG icon, and the iPhone home screen, had no icon of ours.
- **Cause:** `index.html` had no description or Open Graph tags, and the only icon was an SVG. Many sites that build a card don't run JavaScript, so they would only see "Opening your notes…".
- **Choice:** The tags are in `index.html`, with full addresses because another site reads them. A script draws the card and two PNG icons from the favicon and the app's colours. It's run by hand and the images are committed. A browser test checks that each one exists at the stated size. Cost: a new domain means editing the tags, and a changed card needs the script run again. The real card can only be checked after the deploy.
- **Rejected:** Setting the tags from React, because those sites would never see them. A screenshot of the app, because its text is too small to read in a card. An image made per request, because every link shows the same card. Drawing the images on every build, because each system draws text a little differently, so the files would keep changing.

## Deploy: A merge to `main` goes live

- **Problem:** The app had to go public, and nothing said how a change reaches the live site. Git deploys were turned off on purpose, because the API had no rate limit.
- **Cause:** With the firewall rule live, that reason was gone. What was left was choosing what may start a deploy.
- **Choice:** Only a merge to `main` deploys. `main` takes only pull requests that passed CI, so the live site always matches checked code. In `vercel.json` the other branches are turned off with `**`, because `*` doesn't match a name with a slash, such as `feat/x`. Cost: a merge that only changes docs deploys too, and passing CI doesn't prove the live server works. The first deploy showed that: the site opened, but every `/ai` request failed (C5).
- **Rejected:** Deploying by hand with `vercel --prod`, because it uploads the local folder, so unmerged work could go live. A preview for every pull request, because it needs its own key for `/ai` and the browser tests already check the built app.

## C5: Check server code by the rules it runs under

- **Problem:** On the first deploy the site opened, but every `/ai` request got a 500.
- **Cause:** Vercel compiles each server file separately, and Node runs the result. Node doesn't guess file extensions, so `../server/AIService` wasn't found and the function crashed before our code ran. `vercel dev`, Vitest and our type check all accept imports without an extension.
- **Choice:** Relative imports in server code end in `.js`, which TypeScript resolves to the `.ts` file. The server project is checked with `nodenext`, Node's own rules, so a missing one fails the build and CI. Vercel's own build, run on this machine, crashed on the old code and answered on the new code. Cost: `.js` looks odd next to `.ts` files, and only server code needs it.
- **Rejected:** Bundling the server into one file, because that adds a build step to fix how imports are written. Adding `.js` alone, because the next import without it would only fail on the live site.

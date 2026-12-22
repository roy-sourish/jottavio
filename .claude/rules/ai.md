---
paths:
  - "api/**"
  - "server/**"
  - "shared/**"
  - "src/services/AIClient.ts"
  - "src/store/aiThunks.ts"
  - "src/components/AILoadingIndicator.tsx"
---

# AI generation (`/ai <topic>` + Enter)

## Request chain

```
TextBlock (Enter)              provider: "gemini"  ← the ONLY hardcoded provider choice
  → generateAIBlocks (thunk)   aiPageId + aiAfterId via pending / fulfilled / rejected
    → AIClient.generateBlocks  browser: POST /api/generate { prompt, provider }
      ═══════════ network ═══════════
      → Vercel firewall        over 20 requests per 10 min per IP → 429, our code never runs
      → api/generate.ts        input guards → 400 (also a prompt over 2,000 characters)
        → getProvider(name)    name → LLMProvider (throws if key missing)
          → AIService.generateBlocks   up to 3 attempts (attempt × 500 ms apart), 30 s in total
            → GeminiProvider   raw fetch, JSON mode + responseSchema
            → validateBlocks   unknown → BlockIntent[] or throw
      ◄─── { blocks } | { error } (generic message only) ───
  → createBlock() per intent → insertAIBlocks({ pageId, blocks, afterId })
```

There are **two** `generateBlocks` functions: `src/services/AIClient.ts` (browser, HTTP) and `server/AIService.ts` (server pipeline). They're on opposite sides of the network.

**Contract:** request `{ prompt: string, provider: ProviderName }` → `{ blocks: BlockIntent[] }` or `{ error: string }`. Both ends change together.

## Decisions

- **Proxy, not a browser key.** Browser code ships to users and is readable; the key stays on the server.
- **Provider-agnostic.** `LLMProvider` interface; `GeminiProvider` is the only implementation. Adding a provider touches the two `@NOTE` spots: `shared/providers.ts` and `server/llm/getProvider.ts`. `PROVIDER_NAMES` (`as const`) generates both the `ProviderName` type and the `isProviderName()` guard.
- **Pinned model, checked reply.** `GEMINI_MODEL` names an exact version, never a `-latest` alias. Google reroutes retired models to a replacement without an error, so `GeminiProvider` logs a warning when the reply's `modelVersion` differs. If it appears, choose a current model, re-check output quality and update the constant.
- **Untrusted output.** `validateBlocks` narrows `unknown` field by field and **builds fresh objects** from verified fields. Reject-all: one bad block or an empty array fails the batch, and the retry loop rerolls.
- **Schema does structure, prompt does judgment.** When output quality is off, tune `SYSTEM_PROMPT`, not the schema.
- **Errors throw at every layer, labelled with a kind.** The provider throws `LLMError` (`server/llm/LLMError.ts`), because only it knows what its status codes mean. The retry loop and the route read `kind`, never a status code.
  - `temporary` (network, 408, 5xx, unusable output) and `timeout`: retried.
  - `rate-limited` (429): not retried. Google suggests growing waits, but ours are too short for a usage limit to reset. The user gets a 429 message.
  - `permanent` (other 4xx, blocked prompt) and any error that isn't an `LLMError` (probably our bug): not retried.
- **Every time limit is shorter than the one around it,** so the innermost fires first and gives the clearest error: attempt 20 s < total 30 s (`AIService.ts`) < browser 35 s (`AIClient.ts`) < Vercel function 40 s (`vercel.json`). Change them together. A new provider must pass `options.signal` to its request and throw `timeout` when it aborts.
- **Reply limits:** 50 blocks (`MAX_BLOCKS`, shared by the schema, prompt and validator) and 10,000 characters per block. Going over rejects the batch. Only harmless extras are fixed instead: text in a divider is dropped, and a bad code `language` is left out.
- **Prompt limit:** 2,000 characters (`shared/prompt.ts`), checked twice. The server's check is the guard, because a script skips the browser. The browser's check keeps a long note, pasted after `/ai` by mistake, from being sent at all.
- **The rate limit is a Vercel firewall rule, not code:** 20 requests per 10 minutes per IP on `/api/`. It isn't in git, so recreate it with the command below. It stops floods; it doesn't share out the daily Gemini quota (see Deferred). Its 429 may not be our JSON, so `AIClient` has its own message for a 429 without an `error` text. Our route's own 429 means Gemini's limit was reached, and keeps its message.
- **`language` is checked against a strict pattern** because Markdown export writes it into the code fence's first line.
- **`aiGenerated` is set by the thunk, never by the model.** Dividers don't have it, it's lost when a block changes type, and nothing shows it yet.
- **The result goes to the page that asked.** `TextBlock` passes `pageId` to the thunk, which checks the page still exists when the response arrives. If it was deleted, it throws and the component toasts.
- **`/ai` never runs in a code block.** Text there is literal, and must not be sent by accident.
- **The prompt is the text before the caret** (`splitAIPrompt` in `SlashParser.ts`). Anything after it may be the user's own note, so it stays in the block and is never sent. Pressing Enter in the middle of a prompt therefore sends only the first part: the text alone can't tell that apart from a note, so we send less.
- **Optimistic clear.** The `/ai …` text is cleared before awaiting, so the UI responds instantly. If the request fails, `TextBlock` dispatches `restorePrompt({ pageId, blockId, block })`. The page and block may have changed by then, so the reducer swaps in a new block only if the old one is still empty; otherwise the prompt goes below it, or at the end of the page if it was deleted. The component dispatches it, not the thunk, because it must read focus before the swap. Closing the tab mid-request still loses the prompt.
- **The loader shows where the reply will land:** below the block that asked, or at the end of the page if that block is gone. That is the rule `insertAIBlocks` uses, so change both together. It renders inside the block's keyed `Fragment`, so blocks don't remount and lose the caret.
- **Every `AIClient` error is written for the user,** because it ends up in a toast. The hosting platform can answer instead of our route (an HTML 404/504), so the body is parsed as `unknown` and each field is checked before use.
- **Server logs full errors; the client gets a fixed message** per kind (`describeFailure` in `api/generate.ts`).

## The firewall rule

```bash
vercel firewall rules add "Rate limit AI" --condition '{"type":"path","op":"pre","value":"/api/"}' --action rate_limit --rate-limit-window 600 --rate-limit-requests 20 --rate-limit-keys ip --yes
vercel firewall publish   # until then it's only a draft
```

This is Git Bash quoting: Windows PowerShell 5.1 strips the inner quotes. The Hobby plan allows one rate limit rule per project and a window of at most 10 minutes, and it counts per region. The firewall doesn't run under `vercel dev`. Test it on the live site with invalid requests (`{}` as the body): they count, but never reach Gemini. Checked on 22 Dec 2026, also with a trailing slash, capitals, an encoded letter and a query.

## Deferred on purpose

- **A daily limit per visitor.** All visitors share one free Gemini quota (about 15 to 20 requests a day), so one of them can use it up; the rest then get the usage limit message. A daily limit needs a shared store such as Upstash, because functions share no memory. Skipped because V2 lets users bring their own key or use OpenCode.

- **Streaming.** It needs incremental JSON parsing plus SSE; a loading indicator covers perceived latency for now. Streaming is on the portfolio roadmap.
- **Concurrent generations.** One at a time, gated on `ui.aiPageId`. A second `/ai` keeps its prompt and shows a toast, because the loader only shows on the page that asked.
- **Provider picker UI.** Pointless with one provider.
- **Zod.** Hand-rolled guards are ~6 lines; switch when the schema grows.
- **Exponential backoff + jitter.** Also deferred.
- **Vercel AI Gateway.** A `GatewayProvider` could slot in behind `LLMProvider`.

## Production differs from `vercel dev`

- **Relative imports need `.js`.** Vercel compiles each server file separately, and Node doesn't guess extensions. Every `/ai` request failed on the first deploy because of this (C5), while `vercel dev` and the tests worked. `tsconfig.server.json` uses `nodenext`, so the build now catches it.
- **"Ready" doesn't mean the function works.** Vercel prints type errors in server code and deploys anyway. After changing `api/` or `server/`, send `{}` to the live `/api/generate`: a 400 with "prompt is required" means it starts, and it costs no Gemini request. If not, read `vercel logs`.

Use `vercel dev` (:3000) for any work here.

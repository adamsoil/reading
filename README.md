# My First Reading Books

A responsive, local-first Next.js application for parents and caregivers to create editable beginner reading books, word-practice worksheets, and distraction-free reading experiences for children around ages 4–6.

## Install and run

Requirements: Node.js 20+ and pnpm (npm also works).

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`. Useful checks:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Architecture

- `app/` — Next.js App Router entry point and global print/responsive styles.
- `components/` — dashboard, four-step creator, visual editor, reading mode, worksheet maker, and word tracker.
- `lib/types.ts` — TypeScript data models and Zod schemas.
- `lib/providers.ts` — text and image provider interfaces plus offline mock implementations.
- `lib/storage.ts` — versioned local-storage access with friendly quota handling.
- `lib/data.ts` — word families, sight words, theme suggestions, reading levels, and three seed books.

State is deliberately local-first. Books are persisted under `mfrb-books-v1`; progress records use `mfrb-word-progress-v1`. No account, server database, advertising, public feed, or automatic sharing is included.

## Environment variables

Copy `.env.example` to `.env.local`. The mock version does not require keys. Never expose provider secrets through variables prefixed with `NEXT_PUBLIC_`.

```bash
cp .env.example .env.local
```

## Connect a text-generation API

Implement `TextGenerationProvider` in `lib/providers.ts`, then replace the exported `textProvider`. Send the API request from a server-only route or server action so its key never reaches the browser.

The generation prompt should request only JSON and include:

1. The exact page count and selected reading-level limits.
2. Theme, setting, character description, and gentle story goal.
3. Required, sight, word-family, and avoided words.
4. Safety constraints and the instruction to create an original alternative to copyrighted characters.
5. A page object containing `pageNumber`, `text`, `targetWordsUsed`, and `illustrationPrompt`.

Parse the response with `bookSchema`. If parsing fails, retry once with a correction message containing the validation issues. If it fails again, return a friendly error without clearing the client form. The existing mock provider shows the expected service boundary and progress callback.

## Connect an image-generation API

Implement `ImageGenerationProvider.generateImage(prompt)`. A production implementation should call a server route, return a durable image URL, and preserve partial success: one failed illustration must not fail the book. Each prompt already includes the reusable character description, page action, setting, style, composition, and exclusions for text, logos, trademarks, and frightening imagery.

For production, store generated images in object storage instead of local-storage data URLs.

## PDF and print

The editor exposes one-page, two-page, and foldable layouts plus cover, page-number, word-practice, parent-tip, and ink-saving options. Browser Print → Save as PDF is the highest-fidelity path. The direct PDF button is a basic client-side convenience export using `html2canvas` and `jsPDF`.

## Deployment

Build with `pnpm build` and deploy to any Node-compatible Next.js host. Configure server-side provider keys in the host’s encrypted environment settings. Static generation works for the current mock/local-only version; real provider routes require a server runtime.

## Known limitations

- Mock illustrations are cheerful SVG placeholders, not generative art.
- Browser speech synthesis voices and word-boundary support vary by device.
- Uploaded base64 images can reach browser storage quotas quickly.
- Direct PDF export is intentionally basic; browser print produces better pagination.
- The foldable layout is a simple two-up arrangement, not printer-specific imposition.
- Local data does not sync across browsers or devices.

## Recommended improvements

- Server-backed OpenAI text/image providers with streaming progress and retry telemetry.
- IndexedDB plus optional encrypted caregiver sync.
- Higher-fidelity PDF/booklet composition on the server.
- Per-word speech boundary highlighting and voice selection.
- Automated browser tests for creation, refresh persistence, print options, and mobile breakpoints.
- A caregiver usability pass targeting a complete new book in under two minutes.

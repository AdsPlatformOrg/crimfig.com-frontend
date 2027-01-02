# Frontend Repository Guidance

Follow the existing [central operational guide](../.agents/AGENTS.md), including authorization, security, test isolation and release boundaries. This file supplements that guide for frontend work. No feature implementation is approved by adding these instructions.

Write the name **CRIMFIG** everywhere people read it, never CrimFig or Crimfig (JED, 2027-01-02). Web and email addresses stay lowercase; code names, headers and saved values keep their spelling. `node scripts/check-brand-name.mjs` checks this, and `--fix` corrects it.

## Tests

**If GitHub runs a test or check, let GitHub run it. Do not run it on your own computer first, not even for the files you changed.** (JED, 2026-12-29)

1. Push the change and open a pull request to `dev`.
2. Read GitHub's result and fix what it reports.
3. On your own computer, run only what GitHub skips, such as tests that need a real database.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) shows what GitHub runs.

## Mandatory frontend UI and typography rules

Before designing, generating, editing or reviewing **any frontend UI**, the agent MUST:

1. Read [`TYPOGRAPHY.md`](./TYPOGRAPHY.md) in full. Follow existing approved brand/accessibility requirements and its applicable guardrails; respect the document's approved PLAN-0078 scope and proposed wider adoption and record unresolved policy conflicts.
2. Read the existing CRIMFIG design tokens, applicable UI/UX and accessibility guidance, and the active plan (especially PLAN-0078 for Admin Console work).
3. Inspect the existing Shadcn-compatible component library before making new primitives or importing additional packages. Prefer reuse of accessible `Table`, `Dialog`/`Sheet`, `Button`, `Badge`, `Input`, `Select`, `Textarea`, `Label`, `Skeleton` and related components.
4. Preserve **Poppins** as the primary font, the established CSS variables, semantic design tokens, and existing light/dark theme behavior. Do not add inline styles; see the rules at the top of [STYLING.md](./STYLING.md).
5. Avoid tiny metadata (below 12px), oversized Admin Console titles, raw JSON for ordinary users, clipping, hover-only actions, inconsistent dialogs or page-wide reflows during data refresh.
6. Use a relevant approved UI/UX design skill if actually installed and available. Do not claim to have used a skill without executing it.
7. Keep changes scoped and preserve authorization, data privacy, immutable submission/revision identity, idempotency, monetary side-effect restrictions and audit trails.
8. Validate changes using the central workflow: code, then the tests GitHub runs, read from GitHub, and on this computer only the applicable tests GitHub skips. Clearly distinguish tests actually executed from deferred browser/visual or manual inspection; never claim a visual pass from code-only tests.

**Typography authority:** When UI typography is ambiguous, consult `TYPOGRAPHY.md` first, respecting its adoption status; where it conflicts with a higher-priority existing product policy or component contract, document the conflict and seek a policy decision rather than silently overriding security or application behavior.

## Hybrid styling architecture — JED, 2026-11-02

Read [STYLING.md](./STYLING.md) alongside TYPOGRAPHY.md before UI styling work. Use shared semantic `cf-` CSS for repeated patterns, Tailwind for local responsive/layout adjustments and existing Shadcn-compatible variants for accessible components. Check existing classes/variants first. Keep globals.css to framework imports/tokens/foundations and page-specific rules scoped; shared entry is shared/ui/styles/general.css. Preserve Poppins, brand/theme tokens and interaction states. No broad component overrides, duplicate resets/rules, unnecessary !important or hardcoded pattern colors. Audit actual Tailwind compiler/version/imports/layers: initial audit found no compiler; approved PLAN-0078 now supplies Ads-only Tailwind4.1.18/PostCSS with tw: prefix and no Preflight. Do not assume utility CSS is generated. Runtime extraction/package setup remains within approved plan scope; use the canonical unit→non-visual integration workflow and report browser/deployment limits honestly.

## Ads console action feedback

For user-triggered saves, submissions, decisions, verification, retries and refreshes in Advertiser Studio, Promoter Hub and Admin Console, show a visible pending state when work takes time and a visible result for every outcome. Use the existing Ads `Alert` variants as the shared inline pattern. Choose success for a confirmed result, destructive for a failure, warning for a partial or unconfirmed result, and info for neutral progress. Pair semantic colors with a clear outcome label and use existing theme tokens. Bare paragraphs, a color change alone, or a disappearing toast cannot serve as the only feedback for these outcomes.

Put the message near the initiating control. If the action closes a dialog or navigates away, put the result at the destination. Keep actionable failures and unconfirmed results visible with their recovery action. Announce results once using the shared accessible status or alert behavior. Keep routine background polling quiet. Inline field errors stay beside the field and are associated with the input.

In review, exercise pending, success and failure, plus partial or unconfirmed outcomes where applicable. Check explicit refresh with unchanged results and with stale data retained after failure. Verify light and dark themes, keyboard access and live announcements. Preserve existing authorization, request identity and retry semantics.

## Public marketing pages

CRIMFIG marketing pages use plain headlines, concise copy, and imagery for hierarchy. Do not use decorative badges, pills, sparkle labels, or uppercase eyebrow text above headings. Reserve badges for factual status that helps users make a decision. See [project design memory](../.agents/MEMORY.md).

Use subtle animate-on-scroll (AOS) entrances on CRIMFIG public marketing pages. Keep content readable before JavaScript runs, reveal each section once, and skip entrance motion when prefers-reduced-motion is enabled.

## Mobile-first frontend design — JED, 2026-11-11

Start all new or updated frontend interfaces at the narrow mobile layout. Prioritize key content and actions in a single column, use touch-friendly controls and let content wrap. Add wider layouts progressively with min-width breakpoints where useful. Check affected screens at 320 and 375 CSS pixels for page-wide horizontal overflow, clipping and unreachable controls, then check desktop and keyboard use. Record browser checks actually performed.

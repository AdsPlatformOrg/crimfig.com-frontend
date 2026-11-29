# CrimFig component selection

## Local inventory

Ads uses React 19.2.8, Next.js 15.5.23 and Tailwind 4.1.18 from the lockfile. The Ads components.json maps UI to @/components/ui and sets the tw prefix. Ads globals and shared/ui/styles/general.css provide semantic styling. Billing has its own UI wrappers. Preserve these import boundaries.

| Pattern | Existing implementation and primitive | Decision |
| --- | --- | --- |
| Button and grouped actions | Ads Button with Radix Slot 1.5.0 and Lucide icons | Reuse Button and compose groups using semantic layout. Use Tabs for views and toggle semantics for selections. |
| Field and Input Group | Ads Input and Textarea use native controls | Compose with a label, description and associated error. Campaign title, destination URL, website domain and slot name use their existing validation. Add clear/copy buttons and visual currency affixes without changing submitted values. |
| Select and Combobox | Native select and Ads Radix Dropdown Menu 2.2.1 | Reuse a native select for short form choices and the menu for sort choices. A searchable picker is a future candidate for authorized property or inventory lookup. Preserve keyboard selection, debounce remote searches, discard stale responses and bound results. |
| Dialog | Ads Radix Dialog 1.3.1 and existing shared dialog support | Reuse within the app boundary. Verify portal theme and direction, Escape, focus restoration and hydration. |
| Table and pagination | Ads semantic Table and campaign table hook. Billing local Table. | Reuse semantic tables and compose from existing paging and query controls. TanStack Table is an upstream example and is absent from the audited frontend lockfile. |
| Empty, spinner and feedback | Ads EmptyState, loading states and Alert | Reuse. Distinguish first use, filtered no-match, loading, denial and failure. Use an existing provider where present for brief confirmations. Sonner is a future candidate and is absent from the audited lockfile. |
| Toolbar | Campaign list and table state | Compose with Input, Button and Radix menu. Preserve filters, ordering, paging and page resets. |

## Campaign toolbar recipe

Use a labeled search Input with a decorative search icon and a labeled clear Button. Keep focus on the search input after clearing. Give the sort menu an accessible trigger that describes current order and indicates its selected option. Place status filters on their own row. Let search grow on desktop and stack at narrow sizes. Keep campaign actions and pagination bound to the existing query and distinguish empty campaign lists from filtered results. See PLAN-0147.

In Promoter Hub use the same field structure for domains and slot names. In AdStation keep Network and Direct readiness and validation separate. In Billing preserve canonical amount validation and keep currency affixes outside the numeric value.

## Adoption checks

Use existing Poppins and semantic color, spacing, radius and focus tokens. Check light and dark themes, 375 px and 320 px layouts, usable touch targets, keyboard focus, disabled versus read-only behavior, async announcements and reduced motion. Preserve controlled input contracts. Test portals, SSR and hydration with the current React and Next.js versions.

Follow PLAN-0110 and existing localization APIs. Keep Nigeria English-first defaults, verify Arabic and Urdu RTL with logical spacing and keyboard/popover direction, and isolate amounts, URLs and IDs bidirectionally. Test longer translations and Hausa, Yoruba and Igbo characters. Format numbers using the active locale.

Upstream examples are reference material. Prefer the Radix variant when adapting across the Ads stack and check package compatibility and the exact source and dependency licenses before copying or installing. This guide includes no copied upstream component code. Use pnpm for separately authorized additions.

- [Field](https://ui.shadcn.com/docs/components/base/field), [Input Group](https://ui.shadcn.com/docs/components/base/input-group), [Button](https://ui.shadcn.com/docs/components/base/button), [Button Group](https://ui.shadcn.com/docs/components/base/button-group), [Spinner](https://ui.shadcn.com/docs/components/base/spinner)
- [Combobox](https://ui.shadcn.com/docs/components/base/combobox), [Data Table](https://ui.shadcn.com/docs/components/base/data-table), [Empty](https://ui.shadcn.com/docs/components/base/empty), [Sonner](https://ui.shadcn.com/docs/components/radix/sonner), [shadcn agent skill](https://ui.shadcn.com/docs/skills)

Verified the upstream documentation links and local manifest, lockfile, aliases, wrapper inventory and shared styling paths. Live adoption and browser verification belong to the implementation plan for each screen.

The installed Radix Dropdown Menu declares MIT. The checked shadcn, TanStack Table, and Sonner source licenses are MIT. Preserve the applicable notices if a future adoption copies source. [shadcn license](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) · [TanStack Table license](https://github.com/TanStack/table/blob/main/LICENSE) · [Sonner license](https://github.com/emilkowalski/sonner/blob/main/LICENSE.md)

Skill Creator validation passed. Checked routing for a labeled campaign title form, grouped slot buttons, and a sortable report table. Each reaches the local inventory and has a matching reuse or composition decision.

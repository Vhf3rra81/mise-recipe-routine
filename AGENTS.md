<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Kitchen entities use versioned rows, atomic idempotent CAS batches and scoped IndexedDB queues; JSONB is an immutable backup. Editors capture opening versions, conflicts require a choice, polling uses server cursors and tombstones; this prevents concurrent overwrite. Cache/blobs remain user/kitchen-scoped, trial reads none and legacy blobs require authorised recipe references.
- Shopping and ingredients use task headcount snapshots; new tasks capture the daily plan count after confirmation. Existing snapshots remain unchanged so planning edits preserve consumption.
- Each application area has its own TanStack content route, sharing a client-side provider and navigation shell; this preserves navigation and live updates without introducing server dependencies.
- Recipes are created only through "Nova ficha"; the fichas screen exposes no file or web import; this keeps a single, predictable creation path.
- New recipes use compact rows; existing recipes use an editable summary and a separate add row, preserving ingredient IDs and quantities.
- Infer ingredient units through a pure known-food matcher, leaving ambiguous products for explicit selection; this avoids guessing weight or volume from an unknown name.
- Preserve recipe utilization amounts and units; aggregate compatible measures only for calculations through shared pure conversion helpers, and require an explicit per-product equivalence across count and mass/volume to prevent invented quantities.

- Accounts use Lovable Cloud email/password auth; the store refuses writes without a signed-in user (trial is read-only, flagged in sessionStorage); this keeps local mode while honouring the trial rule.
- Home-screen installability is manifest-only (`public/manifest.webmanifest` plus PNG icons under `public/icons`, linked from the root route head), with no service worker or offline caching; this keeps the local mode intact and avoids stale-cache failures.
- The landing install icon uses the browser's install prompt when available and otherwise opens platform-specific home-screen instructions; this keeps installation accessible without pretending previews can install.
- Content fields share browser speech recognition through Field and VoiceInput with an explicit opt-out for new recipes; this keeps dictation consistent elsewhere without bypassing validation or local write permissions.
- Admin rights live in `public.user_roles`; Cloud RPCs and `has_role` validate the signed JWT's password authentication timestamp, while AuthProvider uses the verified deadline to gate the UI and queued local writes; this prevents token refresh or local storage from extending administrative access.
- Bottom tabs use mobile CSS in browsers and a hydrated display-mode/iOS class when installed; desktop browsers retain a sidebar.

- In installed mode, per-field mics are hidden (html.mise-installed) and one central VoiceCommandButton in the bottom tabs parses commands via the pure voice-command.ts and fills fields by their visible label immediately, navigating without a confirmation dialog and reporting unclear pages or fields in a status note; this keeps one voice entry point without per-page wiring.
- The task editor dialog uses Modal keepTabs (non-modal, ignores outside taps, sits above the installed tab bar) and keeps its draft in sessionStorage; this lets users switch tabs without losing the draft.
- Kitchen groups have one owner and one membership per user; entity RLS targets `my_kitchen_owner()` and queued batches verify their destination; polling runs every 30s and on focus, sharing one kitchen without copies.
- Verify every change in all app versions before reporting it done: desktop, phone browser and the installed app (simulate installation with `navigator.standalone` so the shell really renders installed mode); this catches layouts that only break in one version.
- Stock is the sum of append-only `stock_movements` (synced as an insert-only entity through the same CAS batches, deterministic ids for the one-off legacy migration); task completion appends consumption and reopening its inverse, so history is never rewritten.
- Product rules in `Data.products` retain legacy fields; optional `packContent` overrides automatic content after editing, including explicit blanks. Shared conversion drives costs, purchases and stock; receipts store physical snapshots so later packaging edits cannot change received stock.
- Task completion is an optional boolean saved through the kitchen store; toggling it never removes tasks or changes ingredient calculations, preserving planning and consumption.
- Device locale is read after hydration; translate only interface text, keeping persisted option values and user content unchanged to preserve shared data.
- AI uses authenticated server functions and the Gateway SDK; no automatic kitchen writes or credentials in prompts.
- Username/section logins resolve emails server-side; section login has no group code, one matching member only.
- Completion/reopen consumption movements use deterministic ids (`c:<taskId>:<cycle>:<productKey>|<unit>`, cycle = next completion/reopen number of the task), so two devices acting on the same data produce the same rows and `ON CONFLICT DO NOTHING` drops the duplicate instead of consuming twice.
- The landing lists all six areas (Plano, Tarefas, Fichas, Mise-en-place, Compras, Inventário); the unused file import module was removed because recipes are created only through "Nova ficha".

- Section reads are server-enforced (restrictive SELECT on tasks/recipes/ingredients via `section_recipe_keys()`, no products/plans/backups, no DELETE); `kitchen_changes` adds allergen-only products, UI hides costs, sections fully resync every 3 min; keeps prices and other sections' data off their devices.
- Section logins (kitchen_members.email in the section list, not the owner) are read-only via restrictive RLS and `my_section()`; the store filters tasks/recipes with `sectionView` and the shell hides Compras/Inventário; management profiles keep full access. Server enforcement prevents edits from client tampering.
- Waste/count «Responsável» lives in `note` via `responsible.ts` (no schema change), remembered in localStorage; login is per profile, so the name is informative only.
- Section allergen keys use `public.mise_product_key` (edge whitespace incl. nbsp, lower) mirroring `productKey`; incremental sync also returns products whose visible ingredient or task changed; sections show «Alérgenos por confirmar» until full sync and every rule arrives, so allergens never silently read as none.

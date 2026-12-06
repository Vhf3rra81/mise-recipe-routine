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
- Kitchen data lives in `public.kitchen_data`; saves fetch, update, upsert, then mirror to IndexedDB before updating React state. Local records and blobs are scoped by signed-in user and kitchen; trial reads no cache, unowned legacy records are quarantined, and legacy blobs require an authorised recipe reference. This prevents cross-account data exposure without deleting old data.
- Shopping and ingredients use task headcount snapshots; new tasks capture the daily plan count after confirmation. Existing snapshots remain unchanged so planning edits preserve consumption.
- Each application area has its own TanStack content route, sharing a client-side provider and navigation shell; this preserves navigation and live updates without introducing server dependencies.
- Recipes are created only through "Nova ficha"; the fichas screen exposes no file or web import; this keeps a single, predictable creation path.
- New recipes use compact ingredient rows with explicit add/remove controls; existing recipes retain the bulk-text editor, preserving stored quantities and the existing editing workflow.
- Infer ingredient units through a pure known-food matcher, leaving ambiguous products for explicit selection; this avoids guessing weight or volume from an unknown name.
- Normalize ingredient measurements through the shared pure domain helper for editing, saving, display and shopping; preserve canonical mass, volume and count units, and scale counts without converting them to weight or volume to prevent invented quantities.

- Accounts use Lovable Cloud email/password auth; the store refuses writes without a signed-in user (trial is read-only, flagged in sessionStorage); this keeps local mode while honouring the trial rule.
- Home-screen installability is manifest-only (`public/manifest.webmanifest` plus PNG icons under `public/icons`, linked from the root route head), with no service worker or offline caching; this keeps the local mode intact and avoids stale-cache failures.
- The landing install icon uses the browser's install prompt when available and otherwise opens platform-specific home-screen instructions; this keeps installation accessible without pretending previews can install.
- Content fields share browser speech recognition through Field and VoiceInput with an explicit opt-out for new recipes; this keeps dictation consistent elsewhere without bypassing validation or local write permissions.
- Admin rights live in `public.user_roles`; Cloud RPCs and `has_role` validate the signed JWT's password authentication timestamp, while AuthProvider uses the verified deadline to gate the UI and queued local writes; this prevents token refresh or local storage from extending administrative access.
- Bottom tabs use mobile CSS in browsers and a hydrated display-mode/iOS class when installed; desktop browsers retain a sidebar.

- In installed mode, per-field mics are hidden (html.mise-installed) and one central VoiceCommandButton in the bottom tabs parses commands via the pure voice-command.ts and fills fields by their visible label immediately, navigating without a confirmation dialog and reporting unclear pages or fields in a status note; this keeps one voice entry point without per-page wiring.
- The task editor dialog uses Modal keepTabs (non-modal, ignores outside taps, sits above the installed tab bar) and keeps its draft in sessionStorage; this lets users switch tabs without losing the draft.
- Kitchen groups: `kitchen_groups` (one per owner, share code) and `kitchen_members` (one group per user); `kitchen_data` RLS targets `my_kitchen_owner()`, so members read/write the owner's row; members skip the local-merge; the store polls every 30s plus on focus; this shares one kitchen without copying data.
- Verify every change in all app versions before reporting it done: desktop, phone browser and the installed app (simulate installation with `navigator.standalone` so the shell really renders installed mode); this catches layouts that only break in one version.
- Inventory is derived in the pure domain `inventory()` from `Data.stock` entries minus `shopping()` consumption of tasks up to today; purchases only enter through explicit stock entry, and no balances are stored, so deleting tasks or recipes self-corrects.
- Per-product purchase rules live in `Data.products` keyed by normalized product name and are edited in the recipe editor; the pure `purchaseFor()` converts to base units (g/ml/un) before applying minimum-use steps or whole packs; this keeps the real need separate from the purchase quantity.
- Task completion is an optional boolean saved through the kitchen store; toggling it never removes tasks or changes ingredient calculations, preserving planning and consumption.
- Device locale is read after hydration; translate only interface text, keeping persisted option values and user content unchanged to preserve shared data.
- AI uses authenticated server functions and the Gateway SDK; no automatic kitchen writes or credentials in prompts.
- Username/section logins resolve emails server-side only.

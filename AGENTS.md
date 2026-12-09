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
- Keep the existing TanStack React/Vite routing and pinned framework versions; distinct screens use distinct routes to preserve the target runtime.
- Keep frontend exercise data and mock identities in browser-local storage behind ShopProvider; the independent backend coursework must not change the React exercise.
- Put stock, pricing, permissions and order transitions in the pure catalogLogic module; shared rules are independently testable and reusable.
- Bundle product media locally for the autonomous exercise; no external service should be necessary to browse the catalog.
- Use the shared semantic CSS design system and Button for interactive controls; all screens remain visually consistent.
- Keep the Node.js Express and Sequelize coursework in server with its own dependencies and scripts; it runs separately from the site's Worker runtime.
- Lock product and order rows inside database transactions for inventory changes; concurrent orders and cancellations must not duplicate stock movements.

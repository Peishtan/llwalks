# Architecture
- Keep the web app on the existing Vite/React Router stack; server operations live in Lovable Cloud Edge Functions.
- The agent-api function validates user JWTs for key management and opaque personal keys for agent actions; derive ownership server-side to prevent cross-account access.
- Keep key hashes in a separate server-only table. Execute agent actions in a service-role-only, security-invoker RPC that locks the active key and writes walk/outcomes atomically, so revocation and partial failures are safe.
- Interpret agent date-only inputs and status in America/Los_Angeles; database conversion at Seattle noon handles daylight saving without fixed UTC offsets.
- The MCP server is authored in src/lib/mcp (one tool per file) and bundled by the SDK into supabase/functions/mcp; never hand-edit the generated function or manifest, and it deploys only on publish.
- MCP tools verify OAuth tokens from the direct auth issuer and reach data only through a caller-scoped client and the security-invoker mcp_walk_operation RPC, so RLS — not tool input or service-role access — decides ownership.

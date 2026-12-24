# Architecture
- Keep the web app on the existing Vite/React Router stack; server operations live in Lovable Cloud Edge Functions.
- The agent-api function validates user JWTs for key management and opaque personal keys for agent actions; derive ownership server-side to prevent cross-account access.
- Keep key hashes in a separate server-only table. Execute agent actions in a service-role-only, security-invoker RPC that locks the active key and writes walk/outcomes atomically, so revocation and partial failures are safe.
- Interpret agent date-only inputs and status in America/Los_Angeles; database conversion at Seattle noon handles daylight saving without fixed UTC offsets.

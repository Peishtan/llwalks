import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getWalkStatusTool from "./tools/get-walk-status";
import logWalkTool from "./tools/log-walk";
import deleteActivityTool from "./tools/delete-activity";

// Vite inlines the stable project ref at build time; the runtime URL may be a proxy that is not the token issuer.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "ll-walks",
  title: "LL Walks",
  version: "0.1.0",
  instructions: "Tools for LL Walks, a dog-walk tracker. Read today's walk status, log a walk with its weather and outcomes, and delete an activity. All dates are Seattle time (America/Los_Angeles). Every tool acts only on the signed-in user's own entries.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [getWalkStatusTool, logWalkTool, deleteActivityTool],
});

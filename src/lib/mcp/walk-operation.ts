import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "./supabase";

// Runs one walk operation as the signed-in caller; the database derives the owner from their token.
export async function walkOperation(ctx: ToolContext, action: "status" | "walk" | "delete", payload: Record<string, unknown> = {}) {
  if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated");
  const supabase = supabaseForUser(ctx);
  const { data, error } = await supabase.rpc("mcp_walk_operation", { p_action: action, p_payload: payload });
  if (error) {
    console.error("MCP walk operation failed", action, error.code);
    throw new ToolError("Unable to complete the request. Please try again.");
  }
  return data;
}

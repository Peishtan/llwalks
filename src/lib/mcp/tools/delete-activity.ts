import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { walkOperation } from "../walk-operation";

export default defineTool({
  name: "delete_activity",
  title: "Delete an activity",
  description: "Permanently delete one of the signed-in user's activity entries (a walk, pee or poop) by its ID. Use only when the user explicitly asks to remove an entry.",
  inputSchema: { id: z.string().uuid().describe("ID of the activity to delete, as returned by get_walk_status or log_walk.") },
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const data = await walkOperation(ctx, "delete", { id });
    if (data?.not_found) throw new ToolError("Activity not found.");
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
  },
});

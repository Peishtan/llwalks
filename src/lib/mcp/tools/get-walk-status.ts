import { defineTool } from "@lovable.dev/mcp-js";
import { walkOperation } from "../walk-operation";

export default defineTool({
  name: "get_walk_status",
  title: "Get walk status",
  description: "Get the signed-in user's status for today in Seattle time: today's activities (with their IDs and whether each was an indoor accident), the days walked this month, and the current daily walk streak.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const data = await walkOperation(ctx, "status");
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
  },
});

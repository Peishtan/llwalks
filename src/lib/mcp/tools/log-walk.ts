import { defineTool } from "@lovable.dev/mcp-js";
import { walkInputShape } from "../walk-input";
import { walkOperation } from "../walk-operation";

export default defineTool({
  name: "log_walk",
  title: "Log a walk",
  description: "Log one walk for the signed-in user, with its weather and optional pee, poop, indoor-accident flag, notes and Seattle date. Each call creates a new walk, so check get_walk_status before retrying an uncertain save.",
  inputSchema: walkInputShape(),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ weather, peed, pooped, accident, notes, date }, ctx) => {
    const data = await walkOperation(ctx, "walk", { weather, peed: peed ?? false, pooped: pooped ?? false, accident: accident ?? false, ...(notes ? { notes } : {}), ...(date ? { date } : {}) });
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
  },
});

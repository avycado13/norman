// import type { Sandbox } from "@vercel/sandbox";
import { sandbox } from "durable-harness";
import { agentRunsHooks, fxTools } from "durable-harness/fx";
import Exa from "exa-js";
import { createFxAgent, type FxAgent, type FxAgentHostTool } from "libfx/node";

interface Job {
	fx?: FxAgent;
	// sandbox: Sandbox;
	slack_thread: string;
}
const searchTool: FxAgentHostTool = {
	name: "exa_search",
	description: "Search the web",
	idempotent: false,
	inputSchema: {
		type: "object",
		properties: { query: { type: "string" } },
		required: ["query"],
		additionalProperties: false,
	},
	async execute(input) {
		const exa = new Exa();
		const result = await exa.search(input.query);
		return result.results;
	},
};

export const agent = createFxAgent({
	model: "zai/glm-5.3",
	tools: [...fxTools(sandbox()), searchTool],
	hooks: agentRunsHooks(),
});

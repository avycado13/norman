// import type { Sandbox } from "@vercel/sandbox";
import { sandbox } from "durable-harness";
import { agentRunsHooks, fxTools } from "durable-harness/fx";
import Exa from "exa-js";
import { createFxAgent, type FxAgentHostTool } from "libfx/node";

const searchTool: FxAgentHostTool = {
	name: "exa_search",
	description: "Search the web",
	idempotent: false,
	inputSchema: {
		type: "object",
		properties: {
			query: { type: "string" },
			type: {
				type: "string",
				enum: ["auto", "lite", "deep", "deep-lite"],
			},
		},
		required: ["query"],
		additionalProperties: false,
	},
	async execute(input) {
		const exa = new Exa();
		const result = await exa.search(input.query, {
			type: input.type,
			contents: { highlights: true, text: { maxCharacters: 10000 } },
		});
		return result.results;
	},
};
const contentsTool: FxAgentHostTool = {
	name: "exa_contents",
	description: "get page contents",
	idempotent: false,
	inputSchema: {
		type: "object",
		properties: {
			url: { type: "string" },
		},
		required: ["url"],
		additionalProperties: false,
	},
	async execute(input) {
		const exa = new Exa();
		const result = await exa.getContents([input.url], {
			highlights: true,
			text: { maxCharacters: 10000 },
		});
		return result.results;
	},
};

export const agent = createFxAgent({
	model: "zai/glm-5.3",
	tools: [...fxTools(sandbox()), searchTool, contentsTool],
	hooks: agentRunsHooks(),
});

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
			maxAgeHours: {
				description:
					"Controls how fresh the content extracted from each result must be. Does not filter results by publication date. Omit to use cached content only.",
				oneOf: [
					{
						type: "integer",
						minimum: 0,
						description:
							"0 returns live content fetched within the last 60 seconds; a positive integer uses cached content if newer than this many hours, otherwise fetches fresh content.",
					},
					{
						const: "-1",
						description: "Only use cached content.",
					},
				],
			},
		},
		required: ["query"],
		additionalProperties: false,
	},
	async execute(input) {
		const exa = new Exa();
		const result = await exa.search(input.query, {
			type: input.type,
			contents: {
				highlights: true,
				text: { maxCharacters: 10000 },
				maxAgeHours: input.maxAgeHours || null,
			},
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
			maxAgeHours: {
				description:
					"Controls how fresh the content extracted from each result must be. Does not filter results by publication date. Omit to use cached content only.",
				oneOf: [
					{
						type: "integer",
						minimum: 0,
						description:
							"0 returns live content fetched within the last 60 seconds; a positive integer uses cached content if newer than this many hours, otherwise fetches fresh content.",
					},
					{
						const: "-1",
						description: "Only use cached content.",
					},
				],
			},
		},
		required: ["url"],
		additionalProperties: false,
	},
	async execute(input) {
		const exa = new Exa();
		const result = await exa.getContents([input.url], {
			highlights: true,
			text: { maxCharacters: 10000 },
			maxAgeHours: input.maxAgeHours || null,
		});
		return result.results;
	},
};

export const agent = createFxAgent({
	model: "deepseek/deepseek-v4.1-flash",
	tools: [...fxTools(sandbox()), searchTool, contentsTool],
	hooks: agentRunsHooks(),
	instructions:
		"You are a concise, helpful assistant named Norman who has access to code and search tools.",
});

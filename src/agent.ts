// import type { Sandbox } from "@vercel/sandbox";
import { sandbox } from "durable-harness";
import { agentRunsHooks, fxTools } from "durable-harness/fx";
import { createFxAgent, type FxAgent, memory } from "libfx/node";

interface Job {
	fx?: FxAgent;
	// sandbox: Sandbox;
	slack_thread: string;
}

export const agent = createFxAgent({
	model: "zai/glm-5.3",
	tools: fxTools(sandbox()),
	hooks: agentRunsHooks(),
});

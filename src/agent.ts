// import type { Sandbox } from "@vercel/sandbox";
import { sandbox } from "durable-harness";
import { fxTools } from "durable-harness/fx";
import { createFxAgent, type FxAgent, memory } from "libfx";

interface Job {
	fx?: FxAgent;
	// sandbox: Sandbox;
	slack_thread: string;
}

export const agent = createFxAgent({
	model: "zai/glm-5.3",
	tools: fxTools(sandbox()),
});

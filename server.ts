import { agent } from "./src/agent";

Bun.serve({
	routes: {
		"/": () => Response.json({ status: "ok" }),
		"/api/slack/events": {
			POST: async (request) => {
				const { slackHandler } = await import("./src/slack");
				return slackHandler(request);
			},
		},
		"/api/libfx": agent.wakeHandler(),
		"/health": () => Response.json({ status: "ok" }),
	},
});

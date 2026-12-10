import { slackHandler } from "./slack";

Bun.serve({
	routes: {
		"/api/slack/events": {
			POST: slackHandler,
		},
		"/health": () => Response.json({ status: "ok" }),
	},
});

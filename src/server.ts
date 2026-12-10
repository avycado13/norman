import { slackHandler } from "./slack";

Bun.serve({
	routes: {
		"/": () => Response.json({ status: "ok" }),
		"/api/slack/events": {
			POST: slackHandler,
		},
		"/health": () => Response.json({ status: "ok" }),
	},
});

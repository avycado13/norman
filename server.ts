import { slackHandler } from "./src/slack";

Bun.serve({
	routes: {
		"/": () => Response.json({ status: "ok" }),
		"/api/slack/events": {
			POST: slackHandler,
		},
		"/health": () => Response.json({ status: "ok" }),
	},
});

Bun.serve({
	routes: {
		"/": () => Response.json({ status: "ok" }),
		"/api/slack/events": {
			POST: async (request) => {
				const { slackHandler } = await import("./src/slack");
				return slackHandler(request);
			},
		},
		"/health": () => Response.json({ status: "ok" }),
	},
});

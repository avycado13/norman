import { join } from "node:path";
import { plugin } from "bun";

plugin({
	name: "real-undici",
	setup(build) {
		build.onResolve({ filter: /^undici$/ }, () => ({
			path: join(process.cwd(), "node_modules/undici/index.js"),
		}));
	},
});

import type { Fetcher, KVNamespace, ScheduledEvent } from "@cloudflare/workers-types";
import { Context, Hono, type ExecutionContext } from "hono";

import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";

import { bearerAuth } from "hono/bearer-auth";
import api from "./api";
import { createLogger } from "./utils/logger";

interface Env {
	// KV Storage
	DB_ALPACA_DCA: KVNamespace;

	// API Authentication
	WORKER_API_TOKEN: string;

	// DCA Configuration
	DCA_ENDPOINT: string;

	// Service Bindings
	BINDING_ALPACA_DCA: Fetcher;

	// Alpaca API Configuration
	APCA_HOST: string;
	APCA_API_KEY_ID: string;
	APCA_API_SECRET_KEY: string;
}

const app = new Hono();

api.use("*", logger());
api.use("*", prettyJSON());
api.use("/api/*", cors());

app.use("/api/*", (ctx: Context, next) => {
	const tokenMiddleware = bearerAuth({
		token: ctx.env.WORKER_API_TOKEN,
	});
	return tokenMiddleware(ctx, next);
});

app.route("/api", api);



export default {
	fetch: app.fetch,
	scheduled: async (batch: ScheduledEvent, env: Env, _ctx: ExecutionContext) => {
		// NOTE: Ensuring that the worker is only accessible via the API token
		// Scheduled events are isolated through Cloudflare so gets a pass by default.
		// Token should be part of Cloudflare auth in case of an implementation of Frontend
		
		const logger = createLogger(`cron-${batch.scheduledTime}`);
		logger.info("Scheduled DCA execution triggered", {
			cron: batch.cron,
			scheduledTime: new Date(batch.scheduledTime).toISOString(),
		});

		try {
			// Use service binding if available (production/staging), otherwise use regular fetch (local dev)
			const fetcher = env.BINDING_ALPACA_DCA.fetch || fetch;

			logger.debug("Calling DCA endpoint", { endpoint: env.DCA_ENDPOINT });

			const res = await fetcher(env.DCA_ENDPOINT, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${env.WORKER_API_TOKEN}`,
				},
			});

			logger.info("Scheduled event response", {
				status: res.status,
				statusText: res.statusText,
			});

			if (!res.ok) {
				const errorText = await res.text();
				logger.error("DCA execution failed", {
					status: res.status,
					error: errorText,
				});
			}
		} catch (error) {
			logger.error("Cron execution error", error);
		}
	},
};

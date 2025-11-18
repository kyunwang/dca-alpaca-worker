import { zValidator } from "@hono/zod-validator";
import { Context, Hono } from "hono";

import { OrderParser, StockConfigParser } from "../schemas/objects";
import type { OrderRequest } from "../services/broker/types";
import { createDcaService } from "../services/dca/createDcaService";
import { deepEqual } from "../utils/deepCompare";
import { toDcaError } from "../utils/errors";
import { createLogger, generateRequestId } from "../utils/logger";

type AppContext = {
	Variables: {
		requestId: string;
	};
};

const app = new Hono<AppContext>();

// Request ID middleware for correlation
app.use("*", async (c, next) => {
	const requestId = generateRequestId();
	c.set("requestId", requestId);
	await next();
});

app.get("/", async (c) => {
	return c.text("API route");
});

/**
 * Place a manual order
 * POST /api/order
 */
app.post("/order", zValidator("json", OrderParser), async (c) => {
	const requestId = c.get("requestId");
	const logger = createLogger(requestId);
	logger.info("Manual order request received");

	try {
		const json = c.req.valid("json");
		const dcaService = createDcaService(c);

		const orderRequest: OrderRequest = {
			symbol: json.symbol,
			notional: json.notional,
			qty: json.qty,
			side: json.side,
			type: json.type,
			time_in_force: json.time_in_force,
		};

		const result = await dcaService.placeOrder(orderRequest);

		if (!result.success) {
			return c.json(
				{
					success: false,
					status: 400,
					message: result.error || "Failed to place order",
					error: result.error,
				},
				400,
			);
		}

		logger.info(`Order placed successfully: ${json.symbol}`);

		return c.json({
			success: true,
			status: 200,
			message: `Order placed successfully - ${json.symbol} for $${json.notional}`,
			data: {
				orderId: result.orderId,
				symbol: result.symbol,
			},
		});
	} catch (error) {
		const dcaError = toDcaError(error);
		logger.error("Failed to place order", error);

		return c.json(
			{
				success: false,
				status: dcaError.statusCode,
				message: "An error occurred while trying to place the order",
				error: dcaError.message,
			},
			dcaError.statusCode as 400 | 401 | 403 | 404 | 500 | 502 | 503,
		);
	}
});

/**
 * Execute DCA orders for stocks scheduled for today
 * POST /api/order/dca
 */
app.post("/order/dca", async (c: Context<AppContext>) => {
	const requestId = c.get("requestId");
	const logger = createLogger(requestId);
	logger.info("DCA execution request received");

	try {
		const dcaService = createDcaService(c);
		const summary = await dcaService.executeDcaOrders();

		logger.info(
			`DCA execution completed: ${summary.successful}/${summary.total} successful`,
		);

		return c.json({
			success: true,
			status: 200,
			message: `DCA execution completed: ${summary.successful}/${summary.total} orders successful`,
			data: summary,
		});
	} catch (error) {
		const dcaError = toDcaError(error);
		logger.error("DCA execution failed", error);

		return c.json(
			{
				success: false,
				status: dcaError.statusCode,
				message: "An error occurred while trying to execute the DCA orders",
				error: dcaError.message,
			},
			dcaError.statusCode as 400 | 401 | 403 | 404 | 500 | 502 | 503,
		);
	}
});

/**
 * Get all stock configurations
 * GET /api/stocks
 */
app.get("/stocks", async (c) => {
	const requestId = c.get("requestId");
	const logger = createLogger(requestId);
	logger.info("Fetching all stock configurations");

	try {
		const dcaService = createDcaService(c);
		const stocks = await dcaService.getStocks();

		logger.info(`Retrieved ${stocks.length} stock configurations`);

		return c.json(stocks);
	} catch (error) {
		const dcaError = toDcaError(error);
		logger.error("Failed to fetch stocks", error);

		return c.json(
			{
				success: false,
				status: dcaError.statusCode,
				message: "An error occurred while fetching stocks",
				error: dcaError.message,
			},
			dcaError.statusCode as 400 | 401 | 403 | 404 | 500 | 502 | 503,
		);
	}
});

/**
 * Add or update a stock configuration
 * POST /api/stocks
 */
app.post("/stocks", zValidator("json", StockConfigParser), async (c) => {
	const requestId = c.get("requestId");
	const logger = createLogger(requestId);
	logger.info("Stock configuration request received");

	try {
		const json = c.req.valid("json");
		const dcaService = createDcaService(c);

		// Get current stocks to check if exists
		const currentStocks = await dcaService.getStocks();
		const existingStock = currentStocks.find((s) => s.symbol === json.symbol);

		if (existingStock) {
			// Check if anything actually changed
			const hasChanges = !deepEqual(existingStock, json);

			if (!hasChanges) {
				logger.info(`Stock ${json.symbol} unchanged, skipping update`);
				return c.json({
					success: true,
					message: "Stock configuration unchanged",
					data: currentStocks,
				});
			}

			// Update existing stock
			logger.info(`Updating stock configuration: ${json.symbol}`);
			const updated = await dcaService.updateStock(json);

			return c.json({
				success: true,
				message: "Stock configuration updated successfully",
				data: updated,
			});
		}

		// Validate symbol before adding
		logger.info(`Validating symbol: ${json.symbol}`);
		const isValid = await dcaService.validateSymbol(json.symbol);

		if (!isValid) {
			return c.json(
				{
					success: false,
					status: 400,
					message: `Symbol ${json.symbol} is not valid or not tradable`,
				},
				400,
			);
		}

		// Add new stock
		logger.info(`Adding new stock configuration: ${json.symbol}`);
		const updated = await dcaService.addStock(json);

		return c.json({
			success: true,
			message: "Stock added successfully",
			data: updated,
		});
	} catch (error) {
		const dcaError = toDcaError(error);
		logger.error("Failed to process stock configuration", error);

		// Handle specific error cases
		if (error instanceof Error && error.message.includes("already exists")) {
			return c.json(
				{
					success: false,
					status: 409,
					message: error.message,
				},
				409,
			);
		}

		return c.json(
			{
				success: false,
				status: dcaError.statusCode,
				message: "An error occurred while processing the stock configuration",
				error: dcaError.message,
			},
			dcaError.statusCode as 400 | 401 | 403 | 404 | 500 | 502 | 503,
		);
	}
});

export default app;

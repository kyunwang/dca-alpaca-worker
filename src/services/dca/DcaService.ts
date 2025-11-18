import type { StockConfig } from "../../schemas/objects";
import { getStocksForToday } from "../../utils";
import { NetworkError } from "../../utils/errors";
import { createLogger } from "../../utils/logger";
import { retry } from "../../utils/retry";
import type { Broker } from "../broker/interfaces";
import type { OrderRequest } from "../broker/types";
import { KvStorageService } from "../storage/kvStorage";
import type { DcaExecutionResult, DcaExecutionSummary } from "./DcaConfig";

/**
 * DCA Service
 * 
 * Orchestrates DCA (Dollar Cost Averaging) operations using broker abstraction.
 * This service is broker-agnostic and can work with any broker implementation.
 */
export class DcaService {
	private readonly storage: KvStorageService;
	private readonly broker: Broker;
	private readonly logger: ReturnType<typeof createLogger>;

	constructor(
		storage: KvStorageService,
		broker: Broker,
		logger?: ReturnType<typeof createLogger>,
	) {
		this.storage = storage;
		this.broker = broker;
		this.logger = logger || createLogger();
	}

	/**
	 * Get all stock configurations
	 */
	async getStocks(): Promise<StockConfig[]> {
		this.logger.debug("Fetching all stock configurations");
		const result = await this.storage.getStocks();
		this.logger.info(`Retrieved ${result.data.length} stock configurations`);
		return result.data;
	}

	/**
	 * Add a new stock configuration
	 */
	async addStock(stock: StockConfig): Promise<StockConfig[]> {
		this.logger.info(`Adding stock configuration: ${stock.symbol}`);

		try {
			const result = await this.storage.addStock(stock);
			this.logger.info(`Successfully added stock: ${stock.symbol}`);
			return result.data;
		} catch (error) {
			this.logger.error(`Failed to add stock: ${stock.symbol}`, error);
			throw error;
		}
	}

	/**
	 * Update an existing stock configuration
	 */
	async updateStock(
		stock: StockConfig,
		expectedVersion?: number,
	): Promise<StockConfig[]> {
		this.logger.info(`Updating stock configuration: ${stock.symbol}`);

		try {
			const result = await this.storage.updateStock(stock, expectedVersion);
			this.logger.info(`Successfully updated stock: ${stock.symbol}`);
			return result.data;
		} catch (error) {
			this.logger.error(`Failed to update stock: ${stock.symbol}`, error);
			throw error;
		}
	}

	/**
	 * Delete a stock configuration
	 */
	async deleteStock(symbol: string): Promise<StockConfig[]> {
		this.logger.info(`Deleting stock configuration: ${symbol}`);

		try {
			const result = await this.storage.deleteStock(symbol);
			this.logger.info(`Successfully deleted stock: ${symbol}`);
			return result.data;
		} catch (error) {
			this.logger.error(`Failed to delete stock: ${symbol}`, error);
			throw error;
		}
	}

	/**
	 * Validate a stock symbol with the broker
	 */
	async validateSymbol(symbol: string): Promise<boolean> {
		this.logger.debug(`Validating symbol: ${symbol}`);

		try {
			const result = await retry(
				() => this.broker.validateSymbol(symbol),
				{
					maxAttempts: 3,
					initialDelay: 500,
				},
			);

			this.logger.info(`Symbol validation result for ${symbol}: ${result.valid}`);
			return result.valid;
		} catch (error) {
			this.logger.error(`Failed to validate symbol: ${symbol}`, error);
			// Return false on validation failure rather than throwing
			return false;
		}
	}

	/**
	 * Execute DCA orders for stocks scheduled for today
	 * 
	 * Filters stocks by today's weekday and executes orders for enabled stocks.
	 * Uses Promise.allSettled to ensure all orders are attempted even if some fail.
	 */
	async executeDcaOrders(): Promise<DcaExecutionSummary> {
		this.logger.info("Starting DCA execution");

		try {
			// Get all stock configurations
			const allStocks = await this.getStocks();

			// Filter stocks scheduled for today and enabled
			const stocksForToday = getStocksForToday(allStocks).filter(
				(stock) => stock.enabled !== false,
			);

			this.logger.info(
				`Found ${stocksForToday.length} stocks to execute out of ${allStocks.length} total`,
			);

			if (stocksForToday.length === 0) {
				return {
					total: 0,
					successful: 0,
					failed: 0,
					results: [],
				};
			}

			// Execute all orders in parallel
			const executionPromises = stocksForToday.map((stock) =>
				this.executeOrderForStock(stock),
			);

			const results = await Promise.allSettled(executionPromises);

			// Process results
			const executionResults: DcaExecutionResult[] = results.map(
				(result, index) => {
					const stock = stocksForToday[index];

					if (result.status === "fulfilled") {
						return result.value;
					}

					// Handle rejected promise
					const errorMessage =
						result.reason instanceof Error
							? result.reason.message
							: String(result.reason);

					this.logger.error(
						`Order execution failed for ${stock.symbol}`,
						result.reason,
					);

					return {
						symbol: stock.symbol,
						success: false,
						error: errorMessage,
						notional: stock.notional,
					};
				},
			);

			const summary: DcaExecutionSummary = {
				total: executionResults.length,
				successful: executionResults.filter((r) => r.success).length,
				failed: executionResults.filter((r) => !r.success).length,
				results: executionResults,
			};

			this.logger.info(
				`DCA execution completed: ${summary.successful}/${summary.total} successful`,
			);

			return summary;
		} catch (error) {
			this.logger.error("DCA execution failed", error);
			throw error;
		}
	}

	/**
	 * Execute a single order for a stock
	 */
	private async executeOrderForStock(
		stock: StockConfig,
	): Promise<DcaExecutionResult> {
		this.logger.debug(`Executing order for ${stock.symbol}`);

		try {
			const orderRequest: OrderRequest = {
				symbol: stock.symbol,
				notional: stock.notional,
				side: "buy",
				type: "market",
				time_in_force: "day",
			};

			// Retry order placement with exponential backoff
			const orderResult = await retry(
				() => this.broker.placeOrder(orderRequest),
				{
					maxAttempts: 3,
					initialDelay: 1000,
					shouldRetry: (error, _attempt) => {
						// Retry on network errors or 5xx errors
						if (error instanceof NetworkError) {
							return true;
						}

						// Don't retry on 4xx errors (client errors)
						if (
							error &&
							typeof error === "object" &&
							"statusCode" in error
						) {
							const statusCode = error.statusCode as number;
							return statusCode >= 500 || statusCode === 429;
						}

						return false;
					},
				},
			);

			if (!orderResult.success) {
				return {
					symbol: stock.symbol,
					success: false,
					error: orderResult.error || "Order placement failed",
					notional: stock.notional,
				};
			}

			this.logger.info(
				`Successfully placed order for ${stock.symbol}: ${orderResult.orderId}`,
			);

			return {
				symbol: stock.symbol,
				success: true,
				orderId: orderResult.orderId,
				notional: stock.notional,
			};
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			this.logger.error(`Order execution failed for ${stock.symbol}`, error);

			return {
				symbol: stock.symbol,
				success: false,
				error: errorMessage,
				notional: stock.notional,
			};
		}
	}

	/**
	 * Place a single order (for manual orders)
	 */
	async placeOrder(order: OrderRequest): Promise<DcaExecutionResult> {
		this.logger.info(`Placing manual order for ${order.symbol}`);

		try {
			const orderResult = await retry(
				() => this.broker.placeOrder(order),
				{
					maxAttempts: 3,
					initialDelay: 1000,
				},
			);

			if (!orderResult.success) {
				return {
					symbol: order.symbol,
					success: false,
					error: orderResult.error || "Order placement failed",
				};
			}

			return {
				symbol: order.symbol,
				success: true,
				orderId: orderResult.orderId,
			};
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			this.logger.error(`Manual order failed for ${order.symbol}`, error);

			return {
				symbol: order.symbol,
				success: false,
				error: errorMessage,
			};
		}
	}
}

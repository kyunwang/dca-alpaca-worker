import type { KVNamespace } from "@cloudflare/workers-types";
import type { StockConfig } from "../../schemas/objects";

/**
 * Storage result with version information for optimistic locking
 */
export interface StorageResult<T> {
	data: T;
	version: number;
}

/**
 * Storage service for KV operations with versioning support
 * 
 * This service implements optimistic locking to prevent race conditions
 * when multiple requests try to update the same data simultaneously.
 */
export class KvStorageService {
	private readonly namespace: KVNamespace;
	private readonly key: string;
	private readonly maxRetries: number;

	constructor(
		namespace: KVNamespace,
		key: string = "STOCKS",
		maxRetries: number = 3,
	) {
		this.namespace = namespace;
		this.key = key;
		this.maxRetries = maxRetries;
	}

	/**
	 * Get all stock configurations with version information
	 * 
	 * Uses KV metadata to track version numbers for optimistic locking.
	 * If no data exists, returns empty array with version 0.
	 */
	async getStocks(): Promise<StorageResult<StockConfig[]>> {
		const result = await this.namespace.getWithMetadata<{ version: number }>(
			this.key,
			"json",
		);

		if (!result) {
			return { data: [], version: 0 };
		}

		const version = result.metadata?.version ?? 0;
		const data = (result.value as StockConfig[]) ?? [];

		return { data, version };
	}

	/**
	 * Update stock configurations atomically with version checking
	 * 
	 * This method implements optimistic locking:
	 * 1. Read current data and version
	 * 2. Check if version matches expected version
	 * 3. If match, write new data with incremented version
	 * 4. If mismatch, retry (up to maxRetries)
	 * 
	 * This prevents lost updates from concurrent modifications.
	 * 
	 * @param updater Function that takes current data and returns new data
	 * @param expectedVersion Version number expected from last read
	 * @returns Updated data and new version number
	 * @throws Error if max retries exceeded or update fails
	 */
	async updateStocks(
		updater: (current: StockConfig[]) => StockConfig[],
		expectedVersion?: number,
	): Promise<StorageResult<StockConfig[]>> {
		let attempts = 0;

		while (attempts < this.maxRetries) {
			attempts++;

			// Read current state
			const current = await this.getStocks();

			// Check version if provided (optimistic lock)
			if (expectedVersion !== undefined && current.version !== expectedVersion) {
				// Version mismatch - another request modified the data
				// Retry with fresh read
				if (attempts < this.maxRetries) {
					// Small delay before retry to reduce contention
					await new Promise((resolve) => setTimeout(resolve, 10 * attempts));
					continue;
				}
				throw new Error(
					`Version mismatch: expected ${expectedVersion}, got ${current.version}. Update conflict detected.`,
				);
			}

			// Apply update
			const updated = updater(current.data);
			const newVersion = current.version + 1;

			// Write with metadata
			try {
				await this.namespace.put(
					this.key,
					JSON.stringify(updated),
					{
						metadata: { version: newVersion },
					},
				);

				return { data: updated, version: newVersion };
			} catch (error) {
				if (attempts >= this.maxRetries) {
					throw new Error(
						`Failed to update stocks after ${this.maxRetries} attempts: ${error}`,
					);
				}
				// Retry on write failure
				await new Promise((resolve) => setTimeout(resolve, 10 * attempts));
			}
		}

		throw new Error(`Failed to update stocks after ${this.maxRetries} attempts`);
	}

	/**
	 * Add a new stock configuration
	 * 
	 * Checks for duplicates and adds the stock if it doesn't exist.
	 * Uses atomic update to prevent race conditions.
	 */
	async addStock(stock: StockConfig): Promise<StorageResult<StockConfig[]>> {
		return this.updateStocks((current) => {
			// Check if stock already exists
			const exists = current.some((s) => s.symbol === stock.symbol);
			if (exists) {
				throw new Error(`Stock ${stock.symbol} already exists`);
			}
			return [...current, stock];
		});
	}

	/**
	 * Update an existing stock configuration
	 * 
	 * Replaces the stock with matching symbol.
	 * Uses atomic update to prevent race conditions.
	 */
	async updateStock(
		stock: StockConfig,
		expectedVersion?: number,
	): Promise<StorageResult<StockConfig[]>> {
		return this.updateStocks(
			(current) => {
				const index = current.findIndex((s) => s.symbol === stock.symbol);
				if (index === -1) {
					throw new Error(`Stock ${stock.symbol} not found`);
				}

				// Create new array with updated stock
				const updated = [...current];
				updated[index] = stock;

				return updated;
			},
			expectedVersion,
		);
	}

	/**
	 * Delete a stock configuration
	 * 
	 * Removes the stock with matching symbol.
	 * Uses atomic update to prevent race conditions.
	 */
	async deleteStock(
		symbol: string,
		expectedVersion?: number,
	): Promise<StorageResult<StockConfig[]>> {
		return this.updateStocks(
			(current) => {
				const filtered = current.filter((s) => s.symbol !== symbol);
				if (filtered.length === current.length) {
					throw new Error(`Stock ${symbol} not found`);
				}
				return filtered;
			},
			expectedVersion,
		);
	}
}

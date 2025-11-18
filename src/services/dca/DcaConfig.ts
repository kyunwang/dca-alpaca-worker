import type { StockConfig } from "../../schemas/objects";
import type { BrokerType } from "../broker/interfaces";

/**
 * Extended stock configuration with broker type
 */
export interface DcaStockConfig extends StockConfig {
	broker?: BrokerType;
}

/**
 * DCA execution result for a single stock
 */
export interface DcaExecutionResult {
	symbol: string;
	success: boolean;
	orderId?: string;
	error?: string;
	notional?: number | string;
}

/**
 * DCA execution summary
 */
export interface DcaExecutionSummary {
	total: number;
	successful: number;
	failed: number;
	results: DcaExecutionResult[];
}

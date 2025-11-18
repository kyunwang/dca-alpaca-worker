/**
 * Common types used across all broker implementations
 */

/**
 * Order side - buy or sell
 */
export type OrderSide = "buy" | "sell";

/**
 * Order type - market, limit, stop, etc.
 */
export type OrderType =
	| "market"
	| "limit"
	| "stop"
	| "stop_limit"
	| "trailing_stop";

/**
 * Time in force for orders
 */
export type TimeInForce = "day" | "gtc" | "opg" | "ioc" | "fok";

/**
 * Order request parameters
 */
export interface OrderRequest {
	symbol: string;
	notional?: number | string;
	qty?: number | string;
	side: OrderSide;
	type: OrderType;
	time_in_force: TimeInForce;
	limit_price?: number | string;
	stop_price?: number | string;
}

/**
 * Order result from broker
 */
export interface OrderResult {
	success: boolean;
	orderId?: string;
	symbol: string;
	status?: string;
	message?: string;
	error?: string;
}

/**
 * Account information
 */
export interface AccountInfo {
	accountNumber?: string;
	buyingPower?: number;
	cash?: number;
	equity?: number;
	status?: string;
}

/**
 * Symbol validation result
 */
export interface SymbolValidationResult {
	valid: boolean;
	symbol: string;
	message?: string;
}

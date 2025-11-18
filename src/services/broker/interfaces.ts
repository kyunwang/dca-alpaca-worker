import type {
    AccountInfo,
    OrderRequest,
    OrderResult,
    SymbolValidationResult,
} from "./types";

/**
 * Broker interface defining the contract for broker implementations
 * 
 * This interface follows the Interface Segregation Principle (ISP) by
 * only including methods needed for DCA operations. Each broker
 * implementation must provide these methods.
 * 
 * The interface enables:
 * - Dependency Inversion: DCA service depends on abstraction, not concrete implementations
 * - Open/Closed Principle: Add new brokers without modifying existing code
 * - Testability: Easy to mock for testing
 */
export interface Broker {
	/**
	 * Place an order with the broker
	 * 
	 * @param order Order request parameters
	 * @returns Order result with success status and order details
	 * @throws BrokerError if order placement fails
	 */
	placeOrder(order: OrderRequest): Promise<OrderResult>;

	/**
	 * Validate if a symbol exists and is tradeable
	 * 
	 * @param symbol Stock symbol to validate
	 * @returns Validation result with validity status
	 */
	validateSymbol(symbol: string): Promise<SymbolValidationResult>;

	/**
	 * Get account information
	 * 
	 * @returns Account information including buying power, cash, etc.
	 */
	getAccountInfo(): Promise<AccountInfo>;
}

/**
 * Broker type identifier
 * Used to select which broker implementation to use
 */
export type BrokerType = "alpaca" | string;

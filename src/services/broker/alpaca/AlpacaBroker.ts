import type { Broker } from "../interfaces";
import type {
    AccountInfo,
    OrderRequest,
    OrderResult,
    SymbolValidationResult,
} from "../types";
import {
    getAlpacaAccount,
    placeAlpacaOrder,
    validateAlpacaSymbol,
    type AlpacaEnv,
} from "./alpacaClient";

/**
 * Alpaca broker implementation
 * 
 * Implements the Broker interface for Alpaca API integration.
 * Handles order placement, symbol validation, and account information.
 */
export class AlpacaBroker implements Broker {
	private readonly env: AlpacaEnv;

	constructor(env: AlpacaEnv) {
		this.env = env;
	}

	async placeOrder(order: OrderRequest): Promise<OrderResult> {
		try {
			const response = await placeAlpacaOrder(this.env, {
				symbol: order.symbol,
				notional: order.notional,
				qty: order.qty,
				side: order.side,
				type: order.type,
				time_in_force: order.time_in_force,
				limit_price: order.limit_price,
				stop_price: order.stop_price,
			});

			if (!response.ok) {
				const errorText = await response.text();
				let errorMessage = `Alpaca API error: ${response.status}`;

				try {
					const errorJson = JSON.parse(errorText);
					errorMessage = errorJson.message || errorMessage;
				} catch {
					// If parsing fails, use the text as-is
					errorMessage = errorText || errorMessage;
				}

				return {
					success: false,
					symbol: order.symbol,
					error: errorMessage,
					status: response.status.toString(),
				};
			}

			const orderData = (await response.json()) as {
				id?: string;
				status?: string;
				message?: string;
			};

			return {
				success: true,
				orderId: orderData.id,
				symbol: order.symbol,
				status: orderData.status,
				message: orderData.message,
			};
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			return {
				success: false,
				symbol: order.symbol,
				error: `Failed to place order: ${errorMessage}`,
			};
		}
	}

	async validateSymbol(symbol: string): Promise<SymbolValidationResult> {
		try {
			const response = await validateAlpacaSymbol(this.env, symbol);

			if (!response.ok) {
				if (response.status === 404) {
					return {
						valid: false,
						symbol,
						message: "Symbol not found",
					};
				}

				const errorText = await response.text();
				return {
					valid: false,
					symbol,
					message: `Validation failed: ${errorText}`,
				};
			}

			const assetData = (await response.json()) as {
				tradable?: boolean;
				status?: string;
			};

			const isTradable = assetData.tradable === true;

			return {
				valid: isTradable,
				symbol,
				message: isTradable
					? "Symbol is valid and tradable"
					: `Symbol exists but is not tradable (status: ${assetData.status})`,
			};
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			return {
				valid: false,
				symbol,
				message: `Validation error: ${errorMessage}`,
			};
		}
	}

	async getAccountInfo(): Promise<AccountInfo> {
		try {
			const response = await getAlpacaAccount(this.env);

			if (!response.ok) {
				throw new Error(`Failed to get account info: ${response.status}`);
			}

			const accountData = (await response.json()) as {
				account_number?: string;
				buying_power?: string;
				cash?: string;
				equity?: string;
				status?: string;
			};

			return {
				accountNumber: accountData.account_number,
				buyingPower: accountData.buying_power
					? parseFloat(accountData.buying_power)
					: undefined,
				cash: accountData.cash ? parseFloat(accountData.cash) : undefined,
				equity: accountData.equity ? parseFloat(accountData.equity) : undefined,
				status: accountData.status,
			};
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			throw new Error(`Failed to get account info: ${errorMessage}`);
		}
	}
}

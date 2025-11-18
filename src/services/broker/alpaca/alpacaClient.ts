/**
 * Alpaca API client for making HTTP requests to Alpaca API
 * 
 * This is a low-level client that handles the HTTP communication.
 * Business logic and error handling are handled by AlpacaBroker.
 */

export interface AlpacaEnv {
	APCA_HOST: string;
	APCA_API_KEY_ID: string;
	APCA_API_SECRET_KEY: string;
}

export interface AlpacaOrderResponse {
	id: string;
	client_order_id: string;
	created_at: string;
	updated_at: string;
	submitted_at: string;
	filled_at: string | null;
	expired_at: string | null;
	canceled_at: string | null;
	failed_at: string | null;
	replaced_at: string | null;
	replaced_by: string | null;
	replaces: string | null;
	asset_id: string;
	symbol: string;
	asset_class: string;
	notional: string | null;
	qty: string | null;
	filled_qty: string;
	filled_avg_price: string | null;
	order_class: string;
	order_type: string;
	type: string;
	side: string;
	time_in_force: string;
	limit_price: string | null;
	stop_price: string | null;
	status: string;
	extended_hours: boolean;
	legs: unknown;
	trail_percent: string | null;
	trail_price: string | null;
	hwm: string | null;
}

/**
 * Place an order with Alpaca API
 */
export async function placeAlpacaOrder(
	env: AlpacaEnv,
	order: {
		symbol: string;
		notional?: number | string;
		qty?: number | string;
		side: "buy" | "sell";
		type: string;
		time_in_force: string;
		limit_price?: number | string;
		stop_price?: number | string;
	},
): Promise<Response> {
	const body: Record<string, unknown> = {
		symbol: order.symbol,
		side: order.side,
		type: order.type,
		time_in_force: order.time_in_force,
	};

	// Add notional or qty (notional takes precedence)
	if (order.notional !== undefined) {
		body.notional = String(order.notional);
	} else if (order.qty !== undefined) {
		body.qty = String(order.qty);
	}

	// Add optional fields
	if (order.limit_price !== undefined) {
		body.limit_price = String(order.limit_price);
	}
	if (order.stop_price !== undefined) {
		body.stop_price = String(order.stop_price);
	}

	return fetch(`${env.APCA_HOST}/orders`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"Apca-Api-Key-Id": env.APCA_API_KEY_ID,
			"Apca-Api-Secret-Key": env.APCA_API_SECRET_KEY,
		},
		body: JSON.stringify(body),
	});
}

/**
 * Validate a symbol with Alpaca API
 */
export async function validateAlpacaSymbol(
	env: AlpacaEnv,
	symbol: string,
): Promise<Response> {
	return fetch(`${env.APCA_HOST}/assets/${symbol}`, {
		method: "GET",
		headers: {
			"Apca-Api-Key-Id": env.APCA_API_KEY_ID,
			"Apca-Api-Secret-Key": env.APCA_API_SECRET_KEY,
		},
	});
}

/**
 * Get account information from Alpaca API
 */
export async function getAlpacaAccount(env: AlpacaEnv): Promise<Response> {
	return fetch(`${env.APCA_HOST}/account`, {
		method: "GET",
		headers: {
			"Apca-Api-Key-Id": env.APCA_API_KEY_ID,
			"Apca-Api-Secret-Key": env.APCA_API_SECRET_KEY,
		},
	});
}

import type { Context } from "hono";
import { DcaService } from "./DcaService";
import { KvStorageService } from "../storage/kvStorage";
import { BrokerFactory } from "../broker/brokerFactory";
import { createLogger, generateRequestId } from "../../utils/logger";

/**
 * Create a DCA service instance from Hono context
 * 
 * This factory function extracts the necessary dependencies from the
 * Hono context and creates a configured DCA service instance.
 */
export function createDcaService(c: Context): DcaService {
	// Create storage service
	const storage = new KvStorageService(c.env.DB_ALPACA_DCA);

	// Create broker (default to alpaca for now)
	const broker = BrokerFactory.create("alpaca", {
		APCA_HOST: c.env.APCA_HOST,
		APCA_API_KEY_ID: c.env.APCA_API_KEY_ID,
		APCA_API_SECRET_KEY: c.env.APCA_API_SECRET_KEY,
	});

	// Create logger with request ID
	const requestId = generateRequestId();
	const logger = createLogger(requestId);

	return new DcaService(storage, broker, logger);
}

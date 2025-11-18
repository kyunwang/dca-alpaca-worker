import { AlpacaBroker } from "./alpaca/AlpacaBroker";
import type { AlpacaEnv } from "./alpaca/alpacaClient";
import type { Broker, BrokerType } from "./interfaces";

/**
 * Broker factory
 * 
 * Creates broker instances based on broker type.
 * Follows the Factory pattern to abstract broker creation.
 */
export class BrokerFactory {
	/**
	 * Create a broker instance
	 */
	static create(brokerType: BrokerType, env: AlpacaEnv): Broker {
		switch (brokerType) {
			case "alpaca":
				return new AlpacaBroker(env);
			default:
				throw new Error(`Unsupported broker type: ${brokerType}`);
		}
	}
}

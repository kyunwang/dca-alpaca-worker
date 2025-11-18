/**
 * Custom error types for the DCA API
 * 
 * These error types help categorize errors and provide better
 * error handling and logging.
 */

/**
 * Base error class for all DCA API errors
 */
export class DcaError extends Error {
	constructor(
		message: string,
		public readonly code: string,
		public readonly statusCode: number = 500,
	) {
		super(message);
		this.name = this.constructor.name;
		Error.captureStackTrace(this, this.constructor);
	}
}

/**
 * Network-related errors (connection failures, timeouts, etc.)
 */
export class NetworkError extends DcaError {
	constructor(message: string, public readonly originalError?: Error) {
		super(message, "NETWORK_ERROR", 503);
	}
}

/**
 * API-related errors (4xx, 5xx responses from external APIs)
 */
export class ApiError extends DcaError {
	constructor(
		message: string,
		public readonly statusCode: number,
		public readonly response?: unknown,
	) {
		super(message, "API_ERROR", statusCode);
	}
}

/**
 * Validation errors (invalid input, schema validation failures)
 */
export class ValidationError extends DcaError {
	constructor(message: string, public readonly details?: unknown) {
		super(message, "VALIDATION_ERROR", 400);
	}
}

/**
 * Storage errors (KV operations, data corruption, etc.)
 */
export class StorageError extends DcaError {
	constructor(message: string, public readonly originalError?: Error) {
		super(message, "STORAGE_ERROR", 500);
	}
}

/**
 * Broker errors (broker-specific failures)
 */
export class BrokerError extends DcaError {
	constructor(
		message: string,
		public readonly brokerType: string,
		public readonly originalError?: Error,
	) {
		super(message, "BROKER_ERROR", 502);
	}
}

/**
 * Check if an error is a DcaError instance
 */
export function isDcaError(error: unknown): error is DcaError {
	return error instanceof DcaError;
}

/**
 * Convert any error to a DcaError
 */
export function toDcaError(error: unknown): DcaError {
	if (isDcaError(error)) {
		return error;
	}

	if (error instanceof Error) {
		return new DcaError(error.message, "UNKNOWN_ERROR");
	}

	return new DcaError(String(error), "UNKNOWN_ERROR");
}

import { NetworkError } from "./errors";

/**
 * Retry configuration options
 */
export interface RetryOptions {
	/**
	 * Maximum number of retry attempts (default: 3)
	 */
	maxAttempts?: number;

	/**
	 * Initial delay in milliseconds (default: 1000)
	 */
	initialDelay?: number;

	/**
	 * Maximum delay in milliseconds (default: 10000)
	 */
	maxDelay?: number;

	/**
	 * Multiplier for exponential backoff (default: 2)
	 */
	backoffMultiplier?: number;

	/**
	 * Function to determine if an error should be retried
	 */
	shouldRetry?: (error: unknown, attempt: number) => boolean;
}

/**
 * Default retry options
 */
const DEFAULT_OPTIONS: Required<RetryOptions> = {
	maxAttempts: 3,
	initialDelay: 1000,
	maxDelay: 10000,
	backoffMultiplier: 2,
	shouldRetry: (error, _attempt) => {
		// Retry on network errors or 5xx errors
		if (error instanceof NetworkError) {
			return true;
		}

		if (error && typeof error === "object" && "statusCode" in error) {
			const statusCode = error.statusCode as number;
			return statusCode >= 500 || statusCode === 429; // Retry on server errors or rate limits
		}

		return false;
	},
};

/**
 * Calculate delay for exponential backoff
 */
function calculateDelay(
	attempt: number,
	initialDelay: number,
	maxDelay: number,
	multiplier: number,
): number {
	const delay = initialDelay * Math.pow(multiplier, attempt - 1);
	return Math.min(delay, maxDelay);
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 * 
 * @param fn Function to retry
 * @param options Retry configuration
 * @returns Result of the function
 * @throws Last error if all retries fail
 */
export async function retry<T>(
	fn: () => Promise<T>,
	options: RetryOptions = {},
): Promise<T> {
	const config = { ...DEFAULT_OPTIONS, ...options };
	let lastError: unknown;

	for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
		try {
			return await fn();
		} catch (error) {
			lastError = error;

			// Check if we should retry
			if (!config.shouldRetry(error, attempt)) {
				throw error;
			}

			// Don't retry on last attempt
			if (attempt >= config.maxAttempts) {
				break;
			}

			// Calculate delay and wait
			const delay = calculateDelay(
				attempt,
				config.initialDelay,
				config.maxDelay,
				config.backoffMultiplier,
			);

			await sleep(delay);
		}
	}

	// All retries failed, throw last error
	throw lastError;
}

/**
 * Retry with custom retry logic
 */
export async function retryWith<T>(
	fn: () => Promise<T>,
	shouldRetry: (error: unknown, attempt: number) => boolean,
	options: Omit<RetryOptions, "shouldRetry"> = {},
): Promise<T> {
	return retry(fn, {
		...options,
		shouldRetry: (error, attempt) => shouldRetry(error, attempt),
	});
}

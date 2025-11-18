/**
 * Structured logging utility
 * 
 * Provides JSON-formatted logs with levels, timestamps, and context.
 * This makes logs easier to parse and analyze in production.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
	[key: string]: unknown;
}

export interface LogEntry {
	level: LogLevel;
	timestamp: string;
	message: string;
	requestId?: string;
	[key: string]: unknown;
}

/**
 * Logger class for structured logging
 */
export class Logger {
	private requestId?: string;

	constructor(requestId?: string) {
		this.requestId = requestId;
	}

	/**
	 * Create a child logger with additional context
	 */
	child(context: LogContext): Logger {
		const child = new Logger(this.requestId);
		// Merge context into child logger
		Object.assign(child, context);
		return child;
	}

	/**
	 * Set request ID for correlation
	 */
	setRequestId(requestId: string): void {
		this.requestId = requestId;
	}

	/**
	 * Log a debug message
	 */
	debug(message: string, context?: LogContext): void {
		this.log("debug", message, context);
	}

	/**
	 * Log an info message
	 */
	info(message: string, context?: LogContext): void {
		this.log("info", message, context);
	}

	/**
	 * Log a warning message
	 */
	warn(message: string, context?: LogContext): void {
		this.log("warn", message, context);
	}

	/**
	 * Log an error message
	 */
	error(message: string, error?: Error | unknown, context?: LogContext): void {
		const errorContext: LogContext = {
			...(context || {}),
		};

		if (error instanceof Error) {
			errorContext.error = {
				name: error.name,
				message: error.message,
				stack: error.stack,
			};
		} else if (error !== undefined) {
			errorContext.error = error;
		}

		this.log("error", message, errorContext);
	}

	/**
	 * Internal log method that formats and outputs the log entry
	 */
	private log(level: LogLevel, message: string, context?: LogContext): void {
		const entry: LogEntry = {
			level,
			timestamp: new Date().toISOString(),
			message,
			...(this.requestId && { requestId: this.requestId }),
			...(context || {}),
		};

		// Output as JSON for structured logging
		const logString = JSON.stringify(entry);

		// Use appropriate console method based on level
		switch (level) {
			case "debug":
				console.debug(logString);
				break;
			case "info":
				console.log(logString);
				break;
			case "warn":
				console.warn(logString);
				break;
			case "error":
				console.error(logString);
				break;
		}
	}
}

/**
 * Create a logger instance
 */
export function createLogger(requestId?: string): Logger {
	return new Logger(requestId);
}

/**
 * Generate a request ID
 */
export function generateRequestId(): string {
	return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Deep comparison utility for objects
 * 
 * Compares two values deeply to determine if they are equal.
 * Used to check if stock configuration changes actually modify the data.
 */

/**
 * Deep equality check for two values
 */
export function deepEqual<T>(a: T, b: T): boolean {
	// Primitive comparison
	if (a === b) {
		return true;
	}

	// Handle null/undefined
	if (a == null || b == null) {
		return a === b;
	}

	// Type mismatch
	if (typeof a !== typeof b) {
		return false;
	}

	// Array comparison
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) {
			return false;
		}
		for (let i = 0; i < a.length; i++) {
			if (!deepEqual(a[i], b[i])) {
				return false;
			}
		}
		return true;
	}

	// Object comparison
	if (typeof a === "object" && typeof b === "object") {
		const keysA = Object.keys(a as Record<string, unknown>);
		const keysB = Object.keys(b as Record<string, unknown>);

		if (keysA.length !== keysB.length) {
			return false;
		}

		for (const key of keysA) {
			if (!keysB.includes(key)) {
				return false;
			}

			const valueA = (a as Record<string, unknown>)[key];
			const valueB = (b as Record<string, unknown>)[key];

			if (!deepEqual(valueA, valueB)) {
				return false;
			}
		}

		return true;
	}

	// Fallback to strict equality
	return false;
}

/**
 * Check if two objects have the same structure and values
 * (shallow comparison of top-level keys)
 */
export function shallowEqual<T extends Record<string, unknown>>(
	a: T,
	b: T,
): boolean {
	const keysA = Object.keys(a);
	const keysB = Object.keys(b);

	if (keysA.length !== keysB.length) {
		return false;
	}

	for (const key of keysA) {
		if (a[key] !== b[key]) {
			return false;
		}
	}

	return true;
}

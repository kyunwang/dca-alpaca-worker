import type { StockConfig, Weekday } from "../schemas/objects";

const dayNames: Weekday[] = [
	"Sunday",
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
];

/**
 * Check if a stock exists in the current array
 * @deprecated This function is kept for backward compatibility but is no longer used in the service layer
 */
export const doesStockExist = (current: StockConfig[], entry: StockConfig) => {
	return current.findIndex((stock) => stock.symbol === entry.symbol) !== -1;
};

/**
 * Get stocks scheduled for today based on weekday
 */
export const getStocksForToday = (stocksArray: StockConfig[]) => {
	const today = new Date();
	const day = dayNames[today.getDay()];

	return stocksArray.filter((stock) => stock.schedule.includes(day));
};

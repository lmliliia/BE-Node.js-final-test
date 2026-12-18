import { Currency } from '../constants';

export type Prices = Record<Currency, number>;
export interface RateLike { usd: { sale: number }; eur: { sale: number } }

export const round = (n: number, d = 2): number => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

/**
 * Конвертація через гривню за курсом продажу (sale).
 * Валюта, у якій юзер вказав ціну, лишається точною (без похибок конвертації).
 */
export function convert(amount: number, currency: Currency, rate: RateLike): Prices {
    const sale: Record<Currency, number> = { UAH: 1, USD: rate.usd.sale, EUR: rate.eur.sale };
    const uah = amount * sale[currency];
    const prices: Prices = { UAH: round(uah), USD: round(uah / sale.USD), EUR: round(uah / sale.EUR) };
    prices[currency] = amount;
    return prices;
}
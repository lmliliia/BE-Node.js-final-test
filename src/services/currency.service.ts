import env from '../config/env';
import CurrencyRate from '../models/CurrencyRate';
import { convert } from '../utils/money';

const PRIVAT_URL = 'https://api.privatbank.ua/p24api/pubinfo?json&exchange&coursid=5';
const today = (): string => new Date().toISOString().slice(0, 10);

interface Pair { buy: number; sale: number }
interface FreshRates { source: string; usd: Pair; eur: Pair }
interface PrivatRow { ccy: string; base_ccy: string; buy: string; sale: string }

async function fetchPrivat(): Promise<FreshRates> {
    const res = await fetch(PRIVAT_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`PrivatBank responded ${res.status}`);
    const data = (await res.json()) as PrivatRow[];
    const pick = (ccy: string): Pair => {
        const r = data.find((x) => x.ccy === ccy && x.base_ccy === 'UAH');
        if (!r) throw new Error(`No ${ccy} rate in PrivatBank response`);
        return { buy: Number(r.buy), sale: Number(r.sale) };
    };
    return { source: 'privatbank', usd: pick('USD'), eur: pick('EUR') };
}

const mockRates = (): FreshRates => ({ source: 'mock', usd: env.currency.mock.usd, eur: env.currency.mock.eur });

const latestStored = () => CurrencyRate.findOne().sort({ createdAt: -1 });
const fallback = () => CurrencyRate.create({ ...mockRates(), source: 'mock-fallback', date: today() });

/** Оновлює курс (cron раз на день). При помилці API лишається останній збережений курс. */
export async function updateRates() {
    try {
        const fresh = env.currency.mode === 'mock' ? mockRates() : await fetchPrivat();
        return await CurrencyRate.create({ ...fresh, date: today() });
    } catch (e) {
        console.error('[currency] update failed:', (e as Error).message);
        return (await latestStored()) || fallback();
    }
}

export async function getLatest() {
    return (await latestStored()) || updateRates();
}

export type RateDoc = Awaited<ReturnType<typeof getLatest>>;

export function snapshot(rate: RateDoc) {
    return {
        source: rate.source, date: rate.date, usdSale: rate.usd?.sale, eurSale: rate.eur?.sale, calculatedAt: new Date(),
    };
}


export { convert };
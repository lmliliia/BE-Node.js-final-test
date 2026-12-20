import cron from 'node-cron';
import env from './config/env';
import app from './app';
import { connectDb } from './config/db';
import * as currency from './services/currency.service';
import { seedBase, seedDemo } from './scripts/seed';

async function main(): Promise<void> {
    await connectDb();
    await seedBase(); // ролі, адмін, довідник марок (ідемпотентно)
    if (env.seedDemo) await seedDemo(); // демо-користувачі та оголошення
    await currency.getLatest(); // гарантуємо наявність курсу

    // Оновлення курсу ПриватБанку раз на день
    cron.schedule(env.currency.cron, () => {
        currency.updateRates().then(() => console.log('[cron] currency updated'));
    });

    app.listen(env.port, () => console.log(`[server] http://localhost:${env.port}`));
}

main().catch((e: unknown) => {
    console.error('Startup failed:', e);
    process.exit(1);
});

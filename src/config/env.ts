import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const list = (v?: string): string[] => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

const s3Bucket = process.env.AWS_S3_BUCKET || '';

export default {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT) || 3000,
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/autoria',
    jwt: {
        accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
        refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
        actionSecret: process.env.JWT_ACTION_SECRET || 'dev_action_secret_change_me',
        accessTtl: process.env.JWT_ACCESS_TTL || '15m',
        refreshTtl: process.env.JWT_REFRESH_TTL || '7d',
        actionTtl: process.env.JWT_ACTION_TTL || '1h',
    },
    mail: {
        // mock -> листи не відправляються, а логуються в консоль
        // smtp -> реальна відправка через nodemailer
        mode: process.env.MAIL_MODE || 'mock',
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        from: process.env.MAIL_FROM || 'AutoRia Clone <no-reply@autoria-clone.local>',
        managerEmail: process.env.MANAGER_EMAIL || 'moderation@autoria-clone.local',
    },
    s3: {
        bucket: s3Bucket,
        region: process.env.AWS_REGION || 'eu-central-1',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        publicUrl: process.env.AWS_S3_PUBLIC_URL || '',
    },
    storageMode: s3Bucket ? 's3' : 'local',
    currency: {
        // live -> реальний API ПриватБанку, mock -> фіксовані курси
        mode: process.env.CURRENCY_MODE || 'live',
        cron: process.env.CURRENCY_CRON || '0 6 * * *',
        mock: {
            usd: { buy: Number(process.env.MOCK_USD_BUY) || 41.2, sale: Number(process.env.MOCK_USD_SALE) || 41.7 },
            eur: { buy: Number(process.env.MOCK_EUR_BUY) || 44.5, sale: Number(process.env.MOCK_EUR_SALE) || 45.2 },
        },
    },
    admin: {
        email: process.env.ADMIN_EMAIL || 'admin@autoria.test',
        password: process.env.ADMIN_PASSWORD || 'Admin123!',
    },
    seedDemo: process.env.SEED_DEMO === 'true',
    premium: { price: 20, currency: 'USD', days: 30 },
    // Вимкнення модулів без зміни коду: DISABLED_MODULES=currency,users
    disabledModules: list(process.env.DISABLED_MODULES),
    extraBadWords: list(process.env.EXTRA_BAD_WORDS),
};

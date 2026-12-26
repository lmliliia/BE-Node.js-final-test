export const CURRENCIES = ['USD', 'EUR', 'UAH'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const ACCOUNT_TYPES = { BASIC: 'basic', PREMIUM: 'premium' } as const;
export const ADVERT_STATUS = { ACTIVE: 'active', NEEDS_EDIT: 'needs_edit', INACTIVE: 'inactive' } as const;
export type AdvertStatus = (typeof ADVERT_STATUS)[keyof typeof ADVERT_STATUS];

export const MAX_EDIT_ATTEMPTS = 3;
// Позначка для оголошень, прихованих через бан власника (щоб повернути їх після розбану)
export const BANNED_OWNER_NOTE = 'Owner is banned';
export const BASIC_ADVERT_LIMIT = 1;
export const MAX_IMAGES = 10;

export const REGIONS = [
    'Київ', 'Київська область', 'Вінницька область', 'Волинська область', 'Дніпропетровська область',
    'Донецька область', 'Житомирська область', 'Закарпатська область', 'Запорізька область',
    'Івано-Франківська область', 'Кіровоградська область', 'Луганська область', 'Львівська область',
    'Миколаївська область', 'Одеська область', 'Полтавська область', 'Рівненська область',
    'Сумська область', 'Тернопільська область', 'Харківська область', 'Херсонська область',
    'Хмельницька область', 'Черкаська область', 'Чернівецька область', 'Чернігівська область',
];

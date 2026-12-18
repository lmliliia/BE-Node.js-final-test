import P from './permissions';

export const ROLES = Object.freeze({
    BUYER: 'buyer',
    SELLER: 'seller',
    MANAGER: 'manager',
    ADMIN: 'admin',
    // Заготовка під автосалони (роль створюється в БД, але зареєструватись нею не можна)
    DEALER_ADMIN: 'dealer_admin',
    DEALER_MANAGER: 'dealer_manager',
    DEALER_SALES: 'dealer_sales',
    DEALER_MECHANIC: 'dealer_mechanic',
});

export interface RoleDefinition { name: string; permissions: string[] }

export const DEFAULT_ROLES: RoleDefinition[] = [
    { name: ROLES.BUYER, permissions: [P.SELLER_CONTACT] },
    {
        name: ROLES.SELLER,
        permissions: [
            P.ADVERT_CREATE, P.ADVERT_UPDATE_OWN, P.ADVERT_DELETE_OWN,
            P.BRAND_REQUEST_CREATE, P.PREMIUM_PURCHASE, P.SELLER_CONTACT,
        ],
    },
    {
        name: ROLES.MANAGER,
        permissions: [
            P.ADVERT_DELETE_ANY, P.ADVERT_MODERATE, P.ADVERT_STATS_ANY,
            P.USER_READ, P.USER_BAN, P.CATALOG_MANAGE, P.BRAND_REQUEST_MANAGE,
        ],
    },
    { name: ROLES.ADMIN, permissions: [P.ALL] },
    {
        name: ROLES.DEALER_ADMIN,
        permissions: [
            P.ADVERT_CREATE, P.ADVERT_UPDATE_DEALERSHIP, P.ADVERT_DELETE_DEALERSHIP,
            P.ADVERT_UPDATE_OWN, P.ADVERT_DELETE_OWN, P.PREMIUM_PURCHASE, P.BRAND_REQUEST_CREATE,
        ],
    },
    {
        name: ROLES.DEALER_MANAGER,
        permissions: [
            P.ADVERT_CREATE, P.ADVERT_UPDATE_DEALERSHIP, P.ADVERT_DELETE_DEALERSHIP,
            P.ADVERT_UPDATE_OWN, P.ADVERT_DELETE_OWN,
        ],
    },
    { name: ROLES.DEALER_SALES, permissions: [P.ADVERT_CREATE, P.ADVERT_UPDATE_OWN, P.ADVERT_DELETE_OWN] },
    { name: ROLES.DEALER_MECHANIC, permissions: [P.SELLER_CONTACT] },
];

// Ролі, які можна обрати при самостійній реєстрації
export const SELF_REGISTER_ROLES = [ROLES.BUYER, ROLES.SELLER];

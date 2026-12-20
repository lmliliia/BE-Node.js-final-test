const sec = [{ bearerAuth: [] }];
const json = (example: unknown) => ({ required: true, content: { 'application/json': { schema: { type: 'object' }, example } } });

interface OpOptions { auth?: boolean; body?: unknown; params?: string[]; query?: string[]; res?: string }
const op = (tag: string, summary: string, { auth = false, body, params = [], query = [], res = '200' }: OpOptions = {}) => ({
    tags: [tag],
    summary,
    ...(auth ? { security: sec } : {}),
    parameters: [
        ...params.map((n) => ({ name: n, in: 'path', required: true, schema: { type: 'string' } })),
        ...query.map((n) => ({ name: n, in: 'query', schema: { type: 'string' } })),
    ],
    ...(body ? { requestBody: body } : {}),
    responses: {
        [res]: { description: 'OK' },
        400: { description: 'Validation error' },
        401: { description: 'Unauthorized' },
        403: { description: 'Forbidden' },
    },
});
const page = ['page', 'limit'];

export default {
    openapi: '3.0.3',
    info: {
        title: 'AutoRia Clone API',
        version: '1.0.0',
        description: 'Платформа оголошень про продаж авто. Авторизація: Bearer access token (POST /api/auth/login).',
    },
    servers: [{ url: '/' }],
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    paths: {
        '/health': { get: op('System', 'Health check') },
        '/api/auth/register': {
            post: op('Auth', 'Реєстрація (buyer | seller)', {
                res: '201',
                body: json({ email: 'new@test.com', password: 'Passw0rd1', firstName: 'Ivan', lastName: 'Petrenko', phone: '+380501234567', role: 'seller' }),
            }),
        },
        '/api/auth/login': { post: op('Auth', 'Логін', { body: json({ email: 'admin@autoria.test', password: 'Admin123!' }) }) },
        '/api/auth/refresh': { post: op('Auth', 'Оновлення токенів', { body: json({ refreshToken: '...' }) }) },
        '/api/auth/logout': { post: op('Auth', 'Вихід (відкликання refresh)', { res: '204', body: json({ refreshToken: '...' }) }) },
        '/api/auth/forgot-password': { post: op('Auth', 'Запит на скидання пароля', { body: json({ email: 'buyer@autoria.test' }) }) },
        '/api/auth/reset-password': { post: op('Auth', 'Скидання пароля за токеном', { body: json({ token: '...', password: 'NewPassw0rd1' }) }) },
        '/api/auth/change-password': { post: op('Auth', 'Зміна пароля', { auth: true, body: json({ oldPassword: 'x', newPassword: 'NewPassw0rd1' }) }) },
        '/api/auth/me': { get: op('Auth', 'Поточний користувач', { auth: true }) },
        '/api/users': { get: op('Users', 'Список користувачів (user:read)', { auth: true, query: [...page, 'role', 'isBanned', 'email'] }) },
        '/api/users/managers': {
            post: op('Users', 'Створити менеджера (тільки admin)', {
                auth: true, res: '201', body: json({ email: 'mgr@test.com', password: 'Manager123!', firstName: 'Olena', lastName: 'Manager' }),
            }),
        },
        '/api/users/{id}/ban': { patch: op('Users', 'Забанити користувача (user:ban)', { auth: true, params: ['id'], body: json({ reason: 'Spam' }) }) },
        '/api/users/{id}/unban': { patch: op('Users', 'Розбанити користувача', { auth: true, params: ['id'] }) },
        '/api/users/me/premium': { post: op('Users', 'Купити преміум-акаунт (mock-платіж)', { auth: true }) },
        '/api/brands': {
            get: op('Catalog', 'Усі марки'),
            post: op('Catalog', 'Додати марку (catalog:manage)', { auth: true, res: '201', body: json({ name: 'Tesla' }) }),
        },
        '/api/brands/{brandId}/models': {
            get: op('Catalog', 'Моделі марки', { params: ['brandId'] }),
            post: op('Catalog', 'Додати модель (catalog:manage)', { auth: true, res: '201', params: ['brandId'], body: json({ name: 'Model S' }) }),
        },
        '/api/brand-requests': {
            post: op('Catalog', 'Повідомити про відсутню марку/модель', {
                auth: true, res: '201', body: json({ brandName: 'Tesla', modelName: 'Model 3', comment: 'Please add' }),
            }),
            get: op('Catalog', 'Список запитів (менеджер)', { auth: true, query: [...page, 'status'] }),
        },
        '/api/brand-requests/{id}': { patch: op('Catalog', 'Закрити запит', { auth: true, params: ['id'], body: json({ status: 'resolved' }) }) },
        '/api/currency/rates': { get: op('Currency', 'Поточний курс (ПриватБанк)') },
        '/api/currency/rates/refresh': { post: op('Currency', 'Примусово оновити курс (admin)', { auth: true }) },
        '/api/adverts': {
            get: op('Adverts', 'Публічний список з фільтрами та пагінацією', {
                query: [...page, 'brand', 'model', 'region', 'city', 'q', 'yearFrom', 'yearTo', 'minPrice', 'maxPrice', 'currency', 'sort'],
            }),
            post: op('Adverts', 'Створити оголошення (advert:create)', {
                auth: true,
                res: '201',
                body: json({
                    title: 'BMW X5 xDrive', description: 'Ідеальний стан', brand: '<brandId>', model: '<modelId>',
                    year: 2018, mileage: 90000, region: 'Київ', city: 'Київ', price: 25000, currency: 'USD',
                }),
            }),
        },
        '/api/adverts/my': { get: op('Adverts', 'Мої оголошення', { auth: true, query: [...page, 'status'] }) },
        '/api/adverts/moderation/queue': { get: op('Moderation', 'Черга модерації (менеджер)', { auth: true, query: [...page, 'status'] }) },
        '/api/adverts/{id}': {
            get: op('Adverts', 'Оголошення (рахує перегляд)', { params: ['id'] }),
            patch: op('Adverts', 'Редагувати (макс. 3 невдалі перевірки)', { auth: true, params: ['id'], body: json({ title: 'New title', price: 24000, currency: 'USD' }) }),
            delete: op('Adverts', 'Видалити', { auth: true, res: '204', params: ['id'] }),
        },
        '/api/adverts/{id}/images': {
            post: op('Adverts', 'Завантажити фото (multipart, поле images)', {
                auth: true,
                params: ['id'],
                body: {
                    required: true,
                    content: { 'multipart/form-data': { schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } } },
                },
            }),
        },
        '/api/adverts/{id}/statistics': { get: op('Adverts', 'Статистика (тільки premium)', { auth: true, params: ['id'] }) },
        '/api/adverts/{id}/contact': {
            post: op('Adverts', "Зв'язатись з продавцем", {
                auth: true, res: '201', params: ['id'], body: json({ type: 'test_drive', message: 'Хочу тест-драйв у суботу', phone: '+380501111111' }),
            }),
        },
        '/api/adverts/{id}/moderation': { patch: op('Moderation', 'Схвалити/відхилити (менеджер)', { auth: true, params: ['id'], body: json({ action: 'approve', note: 'OK' }) }) },
    },
};
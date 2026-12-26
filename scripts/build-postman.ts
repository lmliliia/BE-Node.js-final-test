// Генератор Postman-колекції: npm run build:postman
import fs from 'fs';
import path from 'path';

type Json = Record<string, unknown>;
interface ReqOpts {
    token?: string;
    body?: Json;
    form?: Json[];
    pre?: string[];
    status?: number;
    save?: [string, string][];
    desc?: string;
    check?: string[];
}

const events = (pre?: string[], test?: string[]) => [
    ...(pre ? [{ listen: 'prerequest', script: { type: 'text/javascript', exec: pre } }] : []),
    ...(test ? [{ listen: 'test', script: { type: 'text/javascript', exec: test } }] : []),
];

function r(name: string, method: string, url: string, opts: ReqOpts = {}) {
    const { token, body, form, pre, status = 200, save = [], desc, check = [] } = opts;
    const [p, qs] = url.split('?');
    const test = [`pm.test('Status is ${status}', () => pm.response.to.have.status(${status}));`];
    check.forEach((c) => test.push(`pm.test(${JSON.stringify(c)}, () => pm.expect(${c}).to.be.true);`));
    if (save.length) test.push('let j = {}; try { j = pm.response.json(); } catch (e) {}');
    save.forEach(([v, expr]) => {
        test.push(`try { const v = ${expr}; if (v !== undefined) pm.collectionVariables.set('${v}', v); } catch (e) {}`);
    });
    const header: Json[] = [];
    if (token) header.push({ key: 'Authorization', value: `Bearer {{${token}}}` });
    if (body) header.push({ key: 'Content-Type', value: 'application/json' });
    return {
        name,
        event: events(pre, test),
        request: {
            method,
            header,
            ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } } : {}),
            ...(form ? { body: { mode: 'formdata', formdata: form } } : {}),
            description: desc,
            url: {
                raw: `{{baseUrl}}${url}`,
                host: ['{{baseUrl}}'],
                path: p.split('/').filter(Boolean),
                ...(qs ? { query: qs.split('&').map((kv) => { const [key, value] = kv.split('='); return { key, value }; }) } : {}),
            },
        },
    };
}

const folder = (name: string, item: unknown[]) => ({ name, item });

const login = (name: string, email: string, pw: string, tokenVar: string) => r(name, 'POST', '/api/auth/login', {
    body: { email, password: pw },
    save: [[tokenVar, 'j.accessToken']],
});

const advertBody = (over: Json = {}): Json => ({
    title: 'BMW X5 xDrive',
    description: 'Один власник, сервісна книжка, ідеальний стан',
    brand: '{{bmwId}}',
    model: '{{x5Id}}',
    year: 2019,
    mileage: 85000,
    region: 'Київ',
    city: 'Київ',
    price: 30000,
    currency: 'USD',
    ...over,
});
const badAdvert = (): Json => advertBody({ title: 'BMW X5 bad words test', description: 'This car is shit' });

const collection = {
    info: {
        name: 'AutoRia Clone API',
        description: 'Запускайте папки по порядку (0 -> 7) або через Collection Runner. Токени та ID зберігаються автоматично у змінних колекції. Перед запуском: сервер працює, база заповнена (SEED_DEMO=true).',
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: [{ key: 'baseUrl', value: 'http://localhost:3000' }],
    item: [
        folder('0. Health', [r('Health', 'GET', '/health')]),

        folder('1. Auth', [
            login('Login ADMIN', 'admin@autoria.test', 'Admin123!', 'adminToken'),
            login('Login MANAGER', 'manager@autoria.test', 'Manager123!', 'managerToken'),
            login('Login BUYER', 'buyer@autoria.test', 'Buyer123!', 'buyerToken'),
            login('Login SELLER (basic, demo)', 'seller.basic@autoria.test', 'Seller123!', 'sellerBasicToken'),
            login('Login SELLER (premium, demo)', 'seller.premium@autoria.test', 'Seller123!', 'sellerPremiumToken'),
            r('Register NEW seller (basic)', 'POST', '/api/auth/register', {
                status: 201,
                pre: ["pm.collectionVariables.set('newEmail', 'seller' + Date.now() + '@test.com');"],
                body: { email: '{{newEmail}}', password: 'Passw0rd1', firstName: 'Ivan', lastName: 'Novyi', phone: '+380509998877', role: 'seller' },
                save: [['newSellerToken', 'j.accessToken'], ['newSellerRefresh', 'j.refreshToken'], ['newUserId', 'j.user.id']],
            }),
            r('Me (new seller)', 'GET', '/api/auth/me', { token: 'newSellerToken' }),
            r('Refresh tokens', 'POST', '/api/auth/refresh', {
                body: { refreshToken: '{{newSellerRefresh}}' },
                save: [['newSellerToken', 'j.accessToken'], ['newSellerRefresh', 'j.refreshToken']],
            }),
            r('Forgot password', 'POST', '/api/auth/forgot-password', {
                body: { email: '{{newEmail}}' },
                save: [['resetToken', 'j.debugToken']],
                desc: 'У MAIL_MODE=mock токен повертається в debugToken (лист також видно в консолі сервера).',
            }),
            r('Reset password', 'POST', '/api/auth/reset-password', { body: { token: '{{resetToken}}', password: 'NewPassw0rd1' } }),
            r('Change password', 'POST', '/api/auth/change-password', {
                token: 'newSellerToken',
                body: { oldPassword: 'NewPassw0rd1', newPassword: 'Changed1234' },
            }),
            r('Login new seller (new password)', 'POST', '/api/auth/login', {
                body: { email: '{{newEmail}}', password: 'Changed1234' },
                save: [['newSellerToken', 'j.accessToken'], ['newSellerRefresh', 'j.refreshToken']],
            }),
            r('Logout', 'POST', '/api/auth/logout', { status: 204, body: { refreshToken: '{{newSellerRefresh}}' } }),
            r('Refresh after logout -> 401', 'POST', '/api/auth/refresh', { status: 401, body: { refreshToken: '{{newSellerRefresh}}' } }),
        ]),

        folder('2. Catalog (brands / models)', [
            r('List brands', 'GET', '/api/brands', {
                save: [['bmwId', "j.find(b => b.name === 'BMW').id"], ['daewooId', "j.find(b => b.name === 'Daewoo').id"]],
            }),
            r('Models of BMW', 'GET', '/api/brands/{{bmwId}}/models', { save: [['x5Id', "j.find(m => m.name === 'X5').id"]] }),
            r('Models of Daewoo', 'GET', '/api/brands/{{daewooId}}/models', { save: [['lanosId', "j.find(m => m.name === 'Lanos').id"]] }),
            r('Create brand (ADMIN)', 'POST', '/api/brands', {
                token: 'adminToken',
                status: 201,
                pre: ["pm.collectionVariables.set('newBrandName', 'Brand' + Date.now());"],
                body: { name: '{{newBrandName}}' },
                save: [['newBrandId', 'j.id']],
            }),
            r('Create model (ADMIN)', 'POST', '/api/brands/{{newBrandId}}/models', { token: 'adminToken', status: 201, body: { name: 'Model One' } }),
            r('Create brand as SELLER -> 403', 'POST', '/api/brands', { token: 'sellerBasicToken', status: 403, body: { name: 'Hack' } }),
            r('Report missing brand (SELLER)', 'POST', '/api/brand-requests', {
                token: 'newSellerToken',
                status: 201,
                body: { brandName: 'Tesla', modelName: 'Model 3', comment: 'Please add this brand' },
                save: [['requestId', 'j._id']],
            }),
            r('List brand requests (MANAGER)', 'GET', '/api/brand-requests?status=pending', { token: 'managerToken' }),
            r('Resolve brand request (MANAGER)', 'PATCH', '/api/brand-requests/{{requestId}}', { token: 'managerToken', body: { status: 'resolved' } }),
        ]),

        folder('3. Currency', [
            r('Current rates', 'GET', '/api/currency/rates'),
            r('Force refresh (ADMIN)', 'POST', '/api/currency/rates/refresh', { token: 'adminToken' }),
        ]),

        folder('4. Adverts: basic seller', [
            r('Create advert #1 (clean) -> active', 'POST', '/api/adverts', {
                token: 'newSellerToken',
                status: 201,
                body: advertBody(),
                save: [['advertId', 'j.advert.id']],
                desc: 'Ціна 30000 USD; EUR та UAH рахуються за курсом. У відповіді price, prices та exchangeRate.',
            }),
            r('Create advert #2 -> 403 (basic limit)', 'POST', '/api/adverts', {
                token: 'newSellerToken',
                status: 403,
                body: advertBody({ title: 'Second car' }),
            }),
            r('Upload images (multipart)', 'POST', '/api/adverts/{{advertId}}/images', {
                token: 'newSellerToken',
                form: [{ key: 'images', type: 'file', src: 'postman/test-car.png' }],
                desc: 'Тестовий файл postman/test-car.png. Якщо Postman його не знайшов, виберіть вручну в Body -> form-data.',
            }),
            r('Update advert (price in EUR)', 'PATCH', '/api/adverts/{{advertId}}', { token: 'newSellerToken', body: { price: 27000, currency: 'EUR' }, check: ["pm.response.json().advert.status === 'active'"] }),
            r('Statistics as BASIC -> 403', 'GET', '/api/adverts/{{advertId}}/statistics', { token: 'newSellerToken', status: 403 }),
            r('Public list + filters + pagination', 'GET', '/api/adverts?page=1&limit=5&sort=price_asc&currency=USD&region=Київ'),
            r('Public advert details (counts a view)', 'GET', '/api/adverts/{{advertId}}'),
            r('My adverts', 'GET', '/api/adverts/my', { token: 'newSellerToken' }),
            r('BUYER contacts seller (test drive)', 'POST', '/api/adverts/{{advertId}}/contact', {
                token: 'buyerToken',
                status: 201,
                body: { type: 'test_drive', message: 'Хочу записатись на тест-драйв у суботу', phone: '+380501111111' },
            }),
            r('BUYER creates advert -> 403', 'POST', '/api/adverts', { token: 'buyerToken', status: 403, body: advertBody() }),
        ]),

        folder('5. Premium account & statistics', [
            r('Buy PREMIUM (mock payment)', 'POST', '/api/users/me/premium', { token: 'newSellerToken' }),
            r('Statistics as PREMIUM', 'GET', '/api/adverts/{{advertId}}/statistics', {
                token: 'newSellerToken',
                desc: 'Перегляди (всього/день/тиждень/місяць) та середня ціна по регіону й по Україні.',
            }),
            r('Create advert #2 (premium: unlimited)', 'POST', '/api/adverts', {
                token: 'newSellerToken',
                status: 201,
                save: [['secondAdvertId', 'j.advert.id']],
                body: advertBody({ title: 'Daewoo Lanos 1.5', brand: '{{daewooId}}', model: '{{lanosId}}', year: 2008, price: 110000, currency: 'UAH' }),
            }),
            r('My adverts (demo premium seller)', 'GET', '/api/adverts/my', { token: 'sellerPremiumToken', save: [['seededAdvertId', 'j.data[0].id']] }),
            r('Statistics of demo premium advert', 'GET', '/api/adverts/{{seededAdvertId}}/statistics', { token: 'sellerPremiumToken' }),
        ]),

        folder('6. Profanity check & moderation', [
            r('Create advert with bad words -> needs_edit', 'POST', '/api/adverts', {
                token: 'sellerPremiumToken',
                status: 201,
                body: badAdvert(),
                save: [['badAdvertId', 'j.advert.id']],
                desc: 'status = needs_edit, у відповіді profanity[] та attemptsLeft.',
                check: ["pm.response.json().advert.status === 'needs_edit'"],
            }),
            r('Edit attempt 1 (still bad)', 'PATCH', '/api/adverts/{{badAdvertId}}', { token: 'sellerPremiumToken', body: { description: 'Still shit' } }),
            r('Edit attempt 2 (still bad)', 'PATCH', '/api/adverts/{{badAdvertId}}', { token: 'sellerPremiumToken', body: { description: 'Still shit again' } }),
            r('Edit attempt 3 -> INACTIVE + email to manager', 'PATCH', '/api/adverts/{{badAdvertId}}', {
                token: 'sellerPremiumToken',
                body: { description: 'Last shit' },
                check: ["pm.response.json().advert.status === 'inactive'"],
                desc: 'Після 3-ї невдалої спроби статус inactive; лист менеджерам видно в консолі сервера (MAIL_MODE=mock).',
            }),
            r('Edit attempt 4 -> 403 (locked)', 'PATCH', '/api/adverts/{{badAdvertId}}', { token: 'sellerPremiumToken', status: 403, body: { description: 'Clean text now' } }),
            r('Moderation queue (MANAGER)', 'GET', '/api/adverts/moderation/queue', { token: 'managerToken' }),
            r('Approve advert (MANAGER)', 'PATCH', '/api/adverts/{{badAdvertId}}/moderation', {
                token: 'managerToken',
                body: { action: 'approve', note: 'Checked manually' },
            }),
            r('Edit with clean text (owner)', 'PATCH', '/api/adverts/{{badAdvertId}}', { token: 'sellerPremiumToken', body: { description: 'Clean description, no issues' } }),
        ]),

        folder('7. Admin & Manager', [
            r('Create MANAGER (ADMIN only)', 'POST', '/api/users/managers', {
                token: 'adminToken',
                status: 201,
                pre: ["pm.collectionVariables.set('mgrEmail', 'mgr' + Date.now() + '@test.com');"],
                body: { email: '{{mgrEmail}}', password: 'Manager123!', firstName: 'Olena', lastName: 'Kovalenko' },
            }),
            r('Create manager as MANAGER -> 403', 'POST', '/api/users/managers', {
                token: 'managerToken',
                status: 403,
                body: { email: 'x@test.com', password: 'Manager123!', firstName: 'Xx', lastName: 'Yy' },
            }),
            r('List users (MANAGER)', 'GET', '/api/users?page=1&limit=10', { token: 'managerToken' }),
            r('Find admin id', 'GET', '/api/users?role=admin', { token: 'managerToken', save: [['adminId', 'j.data[0].id']] }),
            r('Ban ADMIN as MANAGER -> 403', 'PATCH', '/api/users/{{adminId}}/ban', { token: 'managerToken', status: 403, body: { reason: 'nope' } }),
            r('Ban new seller (MANAGER)', 'PATCH', '/api/users/{{newUserId}}/ban', { token: 'managerToken', body: { reason: 'Fraud suspicion' } }),
            r('Banned user login -> 403', 'POST', '/api/auth/login', { status: 403, body: { email: '{{newEmail}}', password: 'Changed1234' } }),
            r('Banned user old token -> 403', 'GET', '/api/auth/me', { token: 'newSellerToken', status: 403 }),
            r('Unban (MANAGER)', 'PATCH', '/api/users/{{newUserId}}/unban', { token: 'managerToken' }),
            r('Owner deletes own advert', 'DELETE', '/api/adverts/{{secondAdvertId}}', { token: 'newSellerToken', status: 204 }),
            r('MANAGER deletes invalid advert', 'DELETE', '/api/adverts/{{advertId}}', { token: 'managerToken', status: 204 }),
            r('Deleted advert -> 404', 'GET', '/api/adverts/{{advertId}}', { status: 404 }),
        ]),
    ],
};

const environment = {
    name: 'AutoRia Local',
    values: [{ key: 'baseUrl', value: 'http://localhost:3000', enabled: true }],
    _postman_variable_scope: 'environment',
};

const out = path.resolve(__dirname, '../postman');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'AutoRia.postman_collection.json'), JSON.stringify(collection, null, 2));
fs.writeFileSync(path.join(out, 'AutoRia.postman_environment.json'), JSON.stringify(environment, null, 2));
console.log('Postman files generated in /postman');

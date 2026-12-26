import bcrypt from 'bcryptjs';
import { connectDb } from '../config/db';
import env from '../config/env';
import Role from '../models/Role';
import User, { UserDoc } from '../models/User';
import Brand from '../models/Brand';
import CarModel from '../models/CarModel';
import Advert from '../models/Advert';
import AdvertView from '../models/AdvertView';
import * as advertService from '../services/advert.service';
import * as currency from '../services/currency.service';
import { DEFAULT_ROLES, ROLES } from '../constants/roles';
import type { CreateAdvertDto } from '../types';

const CATALOG: Record<string, string[]> = {
    BMW: ['X5', 'X3', '3 Series', '5 Series', 'M5'],
    Daewoo: ['Lanos', 'Nexia', 'Matiz', 'Sens'],
    Toyota: ['Camry', 'Corolla', 'RAV4', 'Land Cruiser'],
    Volkswagen: ['Golf', 'Passat', 'Tiguan', 'Touareg'],
    Audi: ['A4', 'A6', 'Q5', 'Q7'],
    'Mercedes-Benz': ['C-Class', 'E-Class', 'GLE', 'S-Class'],
    Skoda: ['Octavia', 'Superb', 'Fabia', 'Kodiaq'],
    Renault: ['Logan', 'Duster', 'Megane'],
    Ford: ['Focus', 'Mondeo', 'Kuga'],
    Honda: ['Civic', 'Accord', 'CR-V'],
    Hyundai: ['Elantra', 'Tucson', 'Santa Fe'],
    Kia: ['Ceed', 'Sportage', 'Rio'],
    Nissan: ['Qashqai', 'Leaf', 'X-Trail'],
    Mazda: ['3', '6', 'CX-5'],
    ZAZ: ['Sens', 'Tavria', 'Lanos'],
};

interface DemoUser {
    email: string; password: string; firstName: string; lastName: string; role: string; phone?: string; premium?: boolean;
}
const DEMO_USERS: DemoUser[] = [
    { email: 'manager@autoria.test', password: 'Manager123!', firstName: 'Maria', lastName: 'Manager', role: ROLES.MANAGER },
    { email: 'buyer@autoria.test', password: 'Buyer123!', firstName: 'Bohdan', lastName: 'Buyer', role: ROLES.BUYER, phone: '+380501111111' },
    { email: 'seller.basic@autoria.test', password: 'Seller123!', firstName: 'Stepan', lastName: 'Basic', role: ROLES.SELLER, phone: '+380502222222' },
    { email: 'seller.premium@autoria.test', password: 'Seller123!', firstName: 'Petro', lastName: 'Premium', role: ROLES.SELLER, phone: '+380503333333', premium: true },
];

export async function seedBase(): Promise<void> {
    for (const r of DEFAULT_ROLES) {
        await Role.updateOne({ name: r.name }, { $setOnInsert: { permissions: r.permissions } }, { upsert: true });
    }
    const admin = await Role.findOne({ name: ROLES.ADMIN });
    if (!admin) throw new Error('Admin role missing');
    if (!(await User.exists({ email: env.admin.email }))) {
        await User.create({
            email: env.admin.email,
            firstName: 'Super',
            lastName: 'Admin',
            role: admin.id,
            passwordHash: await bcrypt.hash(env.admin.password, 10),
        });
        console.log(`[seed] admin created: ${env.admin.email}`);
    }
    if (!(await Brand.countDocuments())) {
        for (const [brand, models] of Object.entries(CATALOG)) {
            const b = await Brand.create({ name: brand });
            await CarModel.insertMany(models.map((name) => ({ brand: b.id, name })));
        }
        console.log('[seed] brands & models created');
    }
    await currency.getLatest();
}

export async function seedDemo(): Promise<void> {
    const roles: Record<string, string> = Object.fromEntries((await Role.find()).map((r) => [r.name, r.id as string]));
    const users: Record<string, UserDoc> = {};
    for (const u of DEMO_USERS) {
        let doc = await User.findOne({ email: u.email });
        if (!doc) {
            doc = await User.create({
                email: u.email,
                firstName: u.firstName,
                lastName: u.lastName,
                phone: u.phone,
                role: roles[u.role],
                passwordHash: await bcrypt.hash(u.password, 10),
                ...(u.premium ? { accountType: 'premium', premiumUntil: new Date(Date.now() + 365 * 864e5) } : {}),
            });
        }
        users[u.email] = doc;
    }
    if (await Advert.countDocuments()) return;

    const find = async (brand: string, model: string) => {
        const b = await Brand.findOne({ name: brand });
        const m = b && await CarModel.findOne({ brand: b.id, name: model });
        if (!b || !m) throw new Error(`Catalog item not found: ${brand} ${model}`);
        return { brand: b.id as string, model: m.id as string };
    };
    const premium = users['seller.premium@autoria.test'];
    const basic = users['seller.basic@autoria.test'];
    const base: Pick<CreateAdvertDto, 'description' | 'mileage' | 'year'> = {
        description: 'Demo advert, in good condition', mileage: 120000, year: 2018,
    };
    type Demo = [UserDoc, string, string, Partial<CreateAdvertDto> & Pick<CreateAdvertDto, 'title' | 'region' | 'city' | 'price' | 'currency'>];
    const demo: Demo[] = [
        [premium, 'BMW', 'X5', { title: 'BMW X5 xDrive', region: 'Київ', city: 'Київ', price: 25000, currency: 'USD' }],
        [premium, 'BMW', 'X5', { title: 'BMW X5 M-package', region: 'Львівська область', city: 'Львів', price: 23000, currency: 'USD' }],
        [premium, 'BMW', 'X5', { title: 'BMW X5 30d', region: 'Київ', city: 'Київ', price: 27000, currency: 'USD' }],
        [premium, 'Daewoo', 'Lanos', { title: 'Daewoo Lanos 1.5', region: 'Київ', city: 'Київ', price: 120000, currency: 'UAH', year: 2008 }],
        [basic, 'Toyota', 'Camry', { title: 'Toyota Camry 2.5', region: 'Львівська область', city: 'Львів', price: 18000, currency: 'EUR' }],
    ];
    for (const [owner, brand, model, data] of demo) {
        const { advert } = await advertService.create(owner, { ...base, ...(await find(brand, model)), ...data } as CreateAdvertDto);
        // трохи переглядів для статистики
        const views = Array.from({ length: 5 }, (_, i) => ({ advert: advert.id, viewedAt: new Date(Date.now() - i * 3 * 864e5) }));
        await AdvertView.insertMany(views);
        await Advert.updateOne({ _id: advert.id }, { views: views.length });
    }
    console.log('[seed] demo users & adverts created');
}

if (require.main === module) {
    connectDb()
        .then(async () => { await seedBase(); await seedDemo(); console.log('[seed] done'); process.exit(0); })
        .catch((e: unknown) => { console.error(e); process.exit(1); });
}


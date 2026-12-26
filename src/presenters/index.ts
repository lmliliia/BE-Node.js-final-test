import { AdvertDoc } from '../models/Advert';
import { UserDoc, roleOf } from '../models/User';
import { PageMeta } from '../utils/pagination';

interface Named { _id?: unknown; id?: unknown; name?: string }
const named = (v: unknown) => {
    const n = v as Named;
    return n && n.name ? { id: n._id || n.id, name: n.name } : v;
};

export const user = (u: UserDoc) => {
    const role = u.role as unknown as { name?: string };
    return {
        id: u.id as string,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone,
        role: role && role.name ? roleOf(u).name : u.role,
        accountType: u.isPremium() ? 'premium' : 'basic',
        premiumUntil: u.premiumUntil,
        isBanned: u.isBanned,
        banReason: u.banReason,
        createdAt: u.createdAt,
    };
};

interface PopulatedOwner { id: string; firstName?: string; lastName?: string; phone?: string; accountType?: string }

// showViews: статистику бачить лише преміум-власник або менеджер/адмін
export const advert = (a: AdvertDoc, { forOwner = false, showViews = false } = {}) => {
    const o = a.owner as unknown as PopulatedOwner;
    const owner = o && o.firstName
        ? { id: o.id, name: `${o.firstName} ${o.lastName}`, phone: o.phone, accountType: o.accountType }
        : a.owner;
    return {
        id: a.id as string,
        title: a.title,
        description: a.description,
        brand: named(a.brand),
        model: named(a.model),
        year: a.year,
        mileage: a.mileage,
        region: a.region,
        city: a.city,
        price: a.price,
        prices: a.prices,
        exchangeRate: a.exchangeRate,
        status: a.status,
        ...(forOwner ? { editAttempts: a.editAttempts, moderationNote: a.moderationNote } : {}),
        images: a.images,
        ...(showViews ? { views: a.views } : {}),
        owner,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
    };
};

export const page = <T, R>(items: T[], meta: PageMeta, fn: (item: T) => R) => ({ data: items.map(fn), meta });

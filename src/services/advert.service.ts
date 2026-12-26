import { FilterQuery, PopulateOptions, Types } from 'mongoose';
import Advert, { AdvertDoc, IAdvert } from '../models/Advert';
import AdvertView from '../models/AdvertView';
import Brand from '../models/Brand';
import CarModel from '../models/CarModel';
import Inquiry from '../models/Inquiry';
import User, { UserDoc } from '../models/User';
import ApiError from '../utils/ApiError';
import * as pg from '../utils/pagination';
import * as profanity from '../utils/profanity';
import { round } from '../utils/money';
import * as currency from './currency.service';
import * as storage from './storage.service';
import * as mail from './mail.service';
import { moderatorEmails } from './recipients';
import P from '../constants/permissions';
import {
    ADVERT_STATUS as S, MAX_EDIT_ATTEMPTS, BASIC_ADVERT_LIMIT, MAX_IMAGES, Currency,
} from '../constants';
import {
    AdvertListQuery, AuthCtx, ContactDto, CreateAdvertDto, ModerateDto, Paged, UpdateAdvertDto,
} from '../types';

const POPULATE: PopulateOptions[] = [
    { path: 'brand', select: 'name' },
    { path: 'model', select: 'name' },
    { path: 'owner', select: 'firstName lastName phone accountType' },
];

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const textOf = (a: { title?: string | null; description?: string | null; city?: string | null }): string => `${a.title || ''} ${a.description || ''} ${a.city || ''}`;
const idOf = (v: unknown): string => String((v as { _id?: unknown })._id ?? v);

type Access = 'any' | 'own' | 'dealership' | null;

// ---------- права доступу до конкретного оголошення ----------
function canManage(ctx: AuthCtx, advert: AdvertDoc, action: 'update' | 'delete'): Access {
    const { user, can } = ctx;
    if (can(P.ALL) || can(`advert:${action}:any`)) return 'any';
    if (idOf(advert.owner) === user.id && can(`advert:${action}:own`)) return 'own';
    if (advert.dealership && user.dealership && String(advert.dealership) === String(user.dealership)
        && can(`advert:${action}:dealership`)) return 'dealership';
    return null;
}

async function findOrFail(id: string, populate = false): Promise<AdvertDoc> {
    const q = Advert.findById(id);
    const advert = await (populate ? q.populate(POPULATE) : q);
    if (!advert) throw ApiError.notFound('Advert not found');
    return advert;
}

async function assertCarExists(brandId: unknown, modelId: unknown): Promise<void> {
    if (!(await Brand.exists({ _id: brandId }))) throw ApiError.badRequest('Unknown brand. You can report a missing brand via /api/brand-requests');
    if (!(await CarModel.exists({ _id: modelId, brand: brandId }))) {
        throw ApiError.badRequest('Unknown model for this brand. You can report a missing model via /api/brand-requests');
    }
}

async function applyPrice(advert: AdvertDoc, price: { amount: number; currency: Currency }): Promise<void> {
    const rate = await currency.getLatest();
    advert.price = price;
    advert.prices = currency.convert(price.amount, price.currency, rate as never);
    advert.exchangeRate = currency.snapshot(rate);
}

/** Перераховує ціни всіх оголошень за останнім курсом (викликається після оновлення курсу). */
export async function recalcPrices(): Promise<void> {
    const rate = await currency.getLatest();
    const exchangeRate = currency.snapshot(rate);
    const save = (ops: Parameters<typeof Advert.bulkWrite>[0]) => Advert.bulkWrite(ops);
    let ops: Parameters<typeof Advert.bulkWrite>[0] = [];
    for await (const a of Advert.find().select('price').lean().cursor()) {
        if (!a.price) continue;
        const prices = currency.convert(a.price.amount, a.price.currency as Currency, rate as never);
        ops.push({ updateOne: { filter: { _id: a._id }, update: { $set: { prices, exchangeRate } }, timestamps: false } });
        if (ops.length === 500) { await save(ops); ops = []; }
    }
    if (ops.length) await save(ops);
}

async function notifyModerators(advert: AdvertDoc, owner: UserDoc): Promise<void> {
    await mail.send({
        to: await moderatorEmails(),
        subject: `Advert ${advert.id} requires manual review`,
        text: `Advert "${advert.title}" by ${owner.email} did not pass the automatic check in ${MAX_EDIT_ATTEMPTS} attempts and was deactivated.`,
    });
}

// ---------- CRUD ----------
export async function create(
    user: UserDoc,
    body: CreateAdvertDto,
    { unlimited = false } = {},
): Promise<{ advert: AdvertDoc; profanity: string[] }> {
    const limited = !unlimited && !user.isPremium();
    const limitError = () => ApiError.forbidden(`Basic account can publish only ${BASIC_ADVERT_LIMIT} advert. Upgrade to premium for unlimited adverts`);
    if (limited && (await Advert.countDocuments({ owner: user.id })) >= BASIC_ADVERT_LIMIT) throw limitError();
    await assertCarExists(body.brand, body.model);

    const advert = new Advert({
        owner: user.id,
        dealership: user.dealership || null,
        title: body.title,
        description: body.description,
        brand: body.brand,
        model: body.model,
        year: body.year,
        mileage: body.mileage,
        region: body.region,
        city: body.city,
        ...(limited ? { basicSlot: user.id } : {}),
    });
    await applyPrice(advert, { amount: body.price, currency: body.currency });

    const hits = profanity.check(textOf(advert));
    advert.status = hits.length ? S.NEEDS_EDIT : S.ACTIVE;
    try {
        await advert.save();
    } catch (e) {
        // 11000 = паралельний запит уже зайняв єдиний слот базового акаунту
        if (limited && (e as { code?: number }).code === 11000) throw limitError();
        throw e;
    }
    await advert.populate(POPULATE);
    return { advert, profanity: hits };
}

export async function update(ctx: AuthCtx, id: string, body: UpdateAdvertDto) {
    const advert = await findOrFail(id);
    const access = canManage(ctx, advert, 'update');
    if (!access) throw ApiError.forbidden('You cannot edit this advert');
    if (advert.status === S.INACTIVE && access !== 'any') {
        throw ApiError.forbidden('Advert is inactive and waits for manager review');
    }

    if (body.title !== undefined) advert.title = body.title;
    if (body.description !== undefined) advert.description = body.description;
    if (body.year !== undefined) advert.year = body.year;
    if (body.mileage !== undefined) advert.mileage = body.mileage;
    if (body.region !== undefined) advert.region = body.region;
    if (body.city !== undefined) advert.city = body.city;
    if (body.brand || body.model) {
        const brand = body.brand || advert.brand;
        const model = body.model || advert.model;
        await assertCarExists(brand, model);
        // `model` збігається з назвою методу Document.model(), тому використовуємо set()
        advert.set({ brand: new Types.ObjectId(String(brand)), model: new Types.ObjectId(String(model)) });
    }
    if (body.price !== undefined || body.currency !== undefined) {
        await applyPrice(advert, {
            amount: body.price ?? advert.price?.amount ?? 0,
            currency: body.currency || (advert.price?.currency as Currency),
        });
    }

    // Лексику перевіряємо лише коли змінився текст: зміна ціни не забирає спробу і не скасовує схвалення
    const textChanged = ['title', 'description', 'city'].some((path) => advert.isModified(path));
    const hits = textChanged ? profanity.check(textOf(advert)) : [];
    let justDeactivated = false;
    if (!textChanged) {
        // статус не змінюється
    } else if (!hits.length) {
        advert.status = S.ACTIVE;
    } else if (access === 'any') {
        advert.status = S.NEEDS_EDIT;
    } else {
        advert.editAttempts += 1;
        if (advert.editAttempts >= MAX_EDIT_ATTEMPTS) {
            advert.status = S.INACTIVE;
            justDeactivated = true;
        } else {
            advert.status = S.NEEDS_EDIT;
        }
    }
    await advert.save();
    if (justDeactivated) await notifyModerators(advert, ctx.user);
    await advert.populate(POPULATE);
    return { advert, profanity: hits, attemptsLeft: Math.max(0, MAX_EDIT_ATTEMPTS - advert.editAttempts) };
}

export async function remove(ctx: AuthCtx, id: string): Promise<void> {
    const advert = await findOrFail(id);
    const access = canManage(ctx, advert, 'delete');
    if (!access) throw ApiError.forbidden('You cannot delete this advert');
    // Інакше 3 спроби обходяться видаленням і повторним створенням
    if (advert.status === S.INACTIVE && access !== 'any') {
        throw ApiError.forbidden('Advert is inactive and waits for manager review');
    }
    await advert.deleteOne();
    await AdvertView.deleteMany({ advert: id });
}

export async function addImages(ctx: AuthCtx, id: string, files?: Express.Multer.File[]): Promise<AdvertDoc> {
    const advert = await findOrFail(id);
    if (!canManage(ctx, advert, 'update')) throw ApiError.forbidden('You cannot edit this advert');
    if (!files || !files.length) throw ApiError.badRequest('Attach at least one image in field "images"');
    if (advert.images.length + files.length > MAX_IMAGES) throw ApiError.badRequest(`Max ${MAX_IMAGES} images per advert`);
    const urls = await Promise.all(files.map((f) => storage.save(f)));
    advert.images.push(...urls);
    await advert.save();
    await advert.populate(POPULATE);
    return advert;
}

// ---------- читання ----------
export async function list(query: AdvertListQuery): Promise<Paged<AdvertDoc>> {
    const page = pg.parse(query);
    const cur = query.currency || 'UAH';
    const f: FilterQuery<IAdvert> = { status: S.ACTIVE };
    if (query.brand) f.brand = query.brand;
    if (query.model) f.model = query.model;
    if (query.region) f.region = query.region;
    if (query.city) f.city = new RegExp(`^${escapeRe(query.city)}$`, 'i');
    if (query.q) f.title = new RegExp(escapeRe(query.q), 'i');
    if (query.yearFrom || query.yearTo) f.year = { ...(query.yearFrom && { $gte: query.yearFrom }), ...(query.yearTo && { $lte: query.yearTo }) };
    if (query.minPrice || query.maxPrice) {
        f[`prices.${cur}`] = { ...(query.minPrice && { $gte: query.minPrice }), ...(query.maxPrice && { $lte: query.maxPrice }) };
    }
    const sorts = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        price_asc: { [`prices.${cur}`]: 1 },
        price_desc: { [`prices.${cur}`]: -1 },
        popular: { views: -1 },
    } as const;
    const [items, total] = await Promise.all([
        Advert.find(f).populate(POPULATE).sort(sorts[query.sort || 'newest'] as Record<string, 1 | -1>).skip(page.skip).limit(page.limit),
        Advert.countDocuments(f),
    ]);
    return { items, meta: pg.meta(total, page) };
}

export async function listMine(user: UserDoc, query: { page?: number; limit?: number; status?: string }): Promise<Paged<AdvertDoc>> {
    const page = pg.parse(query);
    const f: FilterQuery<IAdvert> = { owner: user.id };
    if (query.status) f.status = query.status;
    const [items, total] = await Promise.all([
        Advert.find(f).populate(POPULATE).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
        Advert.countDocuments(f),
    ]);
    return { items, meta: pg.meta(total, page) };
}

export async function getOne(ctx: AuthCtx | null, id: string): Promise<AdvertDoc> {
    const advert = await findOrFail(id, true);
    const isOwner = !!ctx && idOf(advert.owner) === ctx.user.id;
    const privileged = !!ctx && (isOwner || ctx.can(P.ADVERT_MODERATE) || !!canManage(ctx, advert, 'update'));
    if (advert.status !== S.ACTIVE && !privileged) throw ApiError.notFound('Advert not found');
    if (!isOwner) {
        await AdvertView.create({ advert: advert.id });
        await Advert.updateOne({ _id: advert.id }, { $inc: { views: 1 } });
        advert.views += 1;
    }
    return advert;
}

// ---------- модерація ----------
export async function moderationQueue(query: { page?: number; limit?: number; status?: string }): Promise<Paged<AdvertDoc>> {
    const page = pg.parse(query);
    const f: FilterQuery<IAdvert> = { status: query.status || { $in: [S.INACTIVE, S.NEEDS_EDIT] } };
    const [items, total] = await Promise.all([
        Advert.find(f).populate(POPULATE).sort({ updatedAt: -1 }).skip(page.skip).limit(page.limit),
        Advert.countDocuments(f),
    ]);
    return { items, meta: pg.meta(total, page) };
}

export async function moderate(id: string, { action, note }: ModerateDto): Promise<AdvertDoc> {
    const advert = await findOrFail(id);
    if (action === 'approve') {
        advert.status = S.ACTIVE;
        advert.editAttempts = 0;
        advert.moderationNote = note || null;
    } else {
        advert.status = S.INACTIVE;
        advert.moderationNote = note || 'Rejected by manager';
    }
    await advert.save();
    const owner = await User.findById(advert.owner);
    if (owner) {
        await mail.send({
            to: owner.email,
            subject: `Your advert was ${action === 'approve' ? 'approved' : 'rejected'}`,
            text: `Advert "${advert.title}". ${advert.moderationNote || ''}`,
        });
    }
    await advert.populate(POPULATE);
    return advert;
}

// ---------- контакт з продавцем ----------
export async function contactSeller(buyer: UserDoc, id: string, body: ContactDto) {
    const advert = await findOrFail(id);
    if (advert.status !== S.ACTIVE) throw ApiError.notFound('Advert not found');
    const seller = await User.findById(advert.owner);
    if (!seller) throw ApiError.notFound('Seller not found');
    const inquiry = await Inquiry.create({
        advert: advert.id, buyer: buyer.id, seller: seller.id, type: body.type, message: body.message, phone: body.phone || buyer.phone,
    });
    await mail.send({
        to: seller.email,
        subject: `New ${body.type.replace('_', ' ')} request: ${advert.title}`,
        text: `From: ${buyer.firstName} ${buyer.lastName} (${buyer.email}, ${body.phone || buyer.phone || 'no phone'})\n\n${body.message}`,
    });
    return inquiry;
}

// ---------- статистика (premium) ----------
interface AvgPrice { count: number; USD: number | null; EUR: number | null; UAH: number | null }

export async function statistics(ctx: AuthCtx, id: string) {
    const advert = await findOrFail(id);
    if (!ctx.can(P.ADVERT_STATS_ANY)) {
        if (!canManage(ctx, advert, 'update')) throw ApiError.forbidden('You cannot see statistics of this advert');
        if (!ctx.user.isPremium()) throw ApiError.forbidden('Statistics are available only for premium accounts');
    }
    const since = (ms: number): Date => new Date(Date.now() - ms);
    const [day, week, month] = await Promise.all([
        AdvertView.countDocuments({ advert: id, viewedAt: { $gte: since(864e5) } }),
        AdvertView.countDocuments({ advert: id, viewedAt: { $gte: since(7 * 864e5) } }),
        AdvertView.countDocuments({ advert: id, viewedAt: { $gte: since(30 * 864e5) } }),
    ]);

    const avg = async (extra: Record<string, unknown>): Promise<AvgPrice> => {
        const [r] = await Advert.aggregate<{ count: number; USD: number; EUR: number; UAH: number }>([
            { $match: { status: S.ACTIVE, brand: advert.brand, model: advert.model, ...extra } },
            { $group: { _id: null, count: { $sum: 1 }, USD: { $avg: '$prices.USD' }, EUR: { $avg: '$prices.EUR' }, UAH: { $avg: '$prices.UAH' } } },
        ]);
        return r
            ? { count: r.count, USD: round(r.USD), EUR: round(r.EUR), UAH: round(r.UAH) }
            : { count: 0, USD: null, EUR: null, UAH: null };
    };
    const [region, ukraine] = await Promise.all([avg({ region: advert.region }), avg({})]);

    return {
        advertId: advert.id as string,
        views: { total: advert.views, day, week, month },
        averagePrice: { region: { name: advert.region, ...region }, ukraine },
    };
}

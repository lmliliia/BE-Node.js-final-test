import Brand from '../models/Brand';
import CarModel from '../models/CarModel';
import BrandRequest from '../models/BrandRequest';
import { UserDoc } from '../models/User';
import ApiError from '../utils/ApiError';
import * as pg from '../utils/pagination';
import * as mail from './mail.service';
import { moderatorEmails } from './recipients';

export const listBrands = () => Brand.find().sort({ name: 1 });

export async function listModels(brandId: string) {
    if (!(await Brand.exists({ _id: brandId }))) throw ApiError.notFound('Brand not found');
    return CarModel.find({ brand: brandId }).sort({ name: 1 });
}

// Порівняння назв без урахування регістру: "BMW" і "bmw" це одна марка
const sameName = (name: string) => new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

export async function createBrand(name: string) {
    if (await Brand.exists({ name: sameName(name) })) throw ApiError.conflict('Brand already exists');
    return Brand.create({ name });
}

export async function createModel(brandId: string, name: string) {
    if (!(await Brand.exists({ _id: brandId }))) throw ApiError.notFound('Brand not found');
    if (await CarModel.exists({ brand: brandId, name: sameName(name) })) throw ApiError.conflict('Model already exists');
    return CarModel.create({ brand: brandId, name });
}

export interface BrandRequestDto { brandName: string; modelName?: string; comment?: string }

export async function createRequest(user: UserDoc, data: BrandRequestDto) {
    const request = await BrandRequest.create({ user: user.id, ...data });
    await mail.send({
        to: await moderatorEmails(),
        subject: 'Missing car brand/model request',
        text: `User ${user.email} reports a missing brand "${data.brandName}"${data.modelName ? ` / model "${data.modelName}"` : ''}.\n${data.comment || ''}`,
    });
    return request;
}

export async function listRequests(query: { page?: number; limit?: number; status?: string }) {
    const page = pg.parse(query);
    const filter = query.status ? { status: query.status } : {};
    const [items, total] = await Promise.all([
        BrandRequest.find(filter).populate('user', 'email firstName lastName').sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
        BrandRequest.countDocuments(filter),
    ]);
    return { items, meta: pg.meta(total, page) };
}

export async function resolveRequest(id: string, status: 'resolved' | 'rejected') {
    const request = await BrandRequest.findByIdAndUpdate(id, { status }, { new: true });
    if (!request) throw ApiError.notFound('Request not found');
    return request;
}

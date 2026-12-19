import { Currency } from '../constants';
import { UserDoc } from '../models/User';
import { PageMeta } from '../utils/pagination';

export interface AuthCtx { user: UserDoc; can: (permission: string) => boolean }
export interface Paged<T> { items: T[]; meta: PageMeta }

export interface RegisterDto {
    email: string; password: string; firstName: string; lastName: string; phone?: string; role: string;
}
export interface UserInput { email: string; password: string; firstName: string; lastName: string; phone?: string }

export interface CreateAdvertDto {
    title: string; description: string; brand: string; model: string; year: number; mileage: number;
    region: string; city: string; price: number; currency: Currency;
}
export type UpdateAdvertDto = Partial<CreateAdvertDto>;

export interface AdvertListQuery {
    page?: number; limit?: number; brand?: string; model?: string; region?: string; city?: string; q?: string;
    yearFrom?: number; yearTo?: number; minPrice?: number; maxPrice?: number; currency?: Currency;
    sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'popular';
}
export interface ContactDto { type: 'question' | 'inspection' | 'test_drive'; message: string; phone?: string }
export interface ModerateDto { action: 'approve' | 'reject'; note?: string }

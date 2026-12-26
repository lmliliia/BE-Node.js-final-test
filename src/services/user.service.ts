import bcrypt from 'bcryptjs';
import env from '../config/env';
import User, { UserDoc, roleOf } from '../models/User';
import Advert from '../models/Advert';
import Role from '../models/Role';
import ApiError from '../utils/ApiError';
import { ROLES } from '../constants/roles';
import { ACCOUNT_TYPES, ADVERT_STATUS, BANNED_OWNER_NOTE } from '../constants';
import P from '../constants/permissions';
import * as pg from '../utils/pagination';
import { Paged, UserInput } from '../types';
import * as tokens from './token.service';
import * as payments from './payment.service';
import * as mail from './mail.service';

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function createManager(data: UserInput): Promise<UserDoc> {
    if (await User.exists({ email: data.email.toLowerCase() })) throw ApiError.conflict('Email already registered');
    const role = await Role.findOne({ name: ROLES.MANAGER });
    if (!role) throw ApiError.badRequest('Manager role is not configured');
    const user = await User.create({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        passwordHash: await bcrypt.hash(data.password, 10),
        role: role.id,
    });
    return user.populate('role');
}

export interface UserListQuery { page?: number; limit?: number; role?: string; isBanned?: boolean; email?: string }

export async function list(query: UserListQuery): Promise<Paged<UserDoc>> {
    const page = pg.parse(query);
    const filter: Record<string, unknown> = {};
    if (query.role) {
        const role = await Role.findOne({ name: query.role });
        filter.role = role ? role.id : null;
    }
    if (query.isBanned !== undefined) filter.isBanned = query.isBanned;
    if (query.email) filter.email = new RegExp(escapeRe(query.email), 'i');
    const [items, total] = await Promise.all([
        User.find(filter).populate('role').sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
        User.countDocuments(filter),
    ]);
    return { items, meta: pg.meta(total, page) };
}

export async function setBan(actor: UserDoc, actorPerms: string[], targetId: string, banned: boolean, reason?: string): Promise<UserDoc> {
    const target = await User.findById(targetId).populate('role');
    if (!target) throw ApiError.notFound('User not found');
    const targetRole = roleOf(target);
    if (target.id === actor.id) throw ApiError.badRequest('You cannot ban yourself');
    if (targetRole.permissions.includes(P.ALL)) throw ApiError.forbidden('Administrators cannot be banned');
    if (targetRole.name === ROLES.MANAGER && !actorPerms.includes(P.ALL)) throw ApiError.forbidden('Only an administrator can ban a manager');
    target.isBanned = banned;
    target.banReason = banned ? reason || 'Violation of platform rules' : null;
    await target.save();
    // Оголошення забаненого ховаємо, після розбану повертаємо саме їх
    if (banned) {
        await Advert.updateMany({ owner: target.id, status: ADVERT_STATUS.ACTIVE }, { status: ADVERT_STATUS.INACTIVE, moderationNote: BANNED_OWNER_NOTE });
    } else {
        await Advert.updateMany({ owner: target.id, moderationNote: BANNED_OWNER_NOTE }, { status: ADVERT_STATUS.ACTIVE, moderationNote: null });
    }
    if (banned) {
        await tokens.revokeAll(target.id);
        await mail.send({ to: target.email, subject: 'Your account has been banned', text: `Reason: ${target.banReason}` });
    }
    return target;
}

export async function purchasePremium(user: UserDoc) {
    const payment = await payments.chargePremium(user);
    const base = user.isPremium() && user.premiumUntil ? user.premiumUntil : new Date();
    user.accountType = ACCOUNT_TYPES.PREMIUM;
    user.premiumUntil = new Date(base.getTime() + env.premium.days * 864e5);
    await user.save();
    return { user, payment };
}

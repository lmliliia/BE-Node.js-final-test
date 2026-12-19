import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env';
import User, { roleOf } from '../models/User';
import ApiError from '../utils/ApiError';
import asyncHandler from '../utils/asyncHandler';
import P from '../constants/permissions';

export const hasPermission = (permissions: string[] = [], p: string): boolean => permissions.includes(P.ALL) || permissions.includes(p);

async function load(req: Request, token: string): Promise<void> {
    let payload: jwt.JwtPayload;
    try {
        payload = jwt.verify(token, env.jwt.accessSecret) as jwt.JwtPayload;
    } catch {
        throw ApiError.unauthorized('Invalid or expired access token');
    }
    const user = await User.findById(payload.sub).populate('role');
    if (!user) throw ApiError.unauthorized('User no longer exists');
    if (user.isBanned) throw ApiError.forbidden(`Account is banned${user.banReason ? `: ${user.banReason}` : ''}`);
    req.user = user;
    req.permissions = roleOf(user).permissions;
    req.can = (p: string) => hasPermission(req.permissions, p);
}

export const authenticate = asyncHandler(async (req, _res, next) => {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw ApiError.unauthorized('Bearer token is required');
    await load(req, h.slice(7));
    next();
});

// Для публічних ендпоінтів, де авторизація не обов'язкова
export const optionalAuth = asyncHandler(async (req, _res, next) => {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) await load(req, h.slice(7));
    next();
});

// Потрібні ВСІ перелічені пермішини
export const authorize = (...perms: string[]): RequestHandler => (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    const missing = perms.filter((p) => !hasPermission(req.permissions, p));
    if (missing.length) return next(ApiError.forbidden(`Missing permission: ${missing.join(', ')}`));
    return next();
};
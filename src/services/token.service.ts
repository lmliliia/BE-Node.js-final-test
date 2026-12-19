import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { StringValue } from 'ms';
import env from '../config/env';
import Token from '../models/Token';
import { UserDoc, roleOf } from '../models/User';
import ApiError from '../utils/ApiError';

const sha = (t: string): string => crypto.createHash('sha256').update(t).digest('hex');
export interface TokenPair { accessToken: string; refreshToken: string }

export async function issuePair(user: UserDoc): Promise<TokenPair> {
    const accessToken = jwt.sign({ sub: user.id, role: roleOf(user).name }, env.jwt.accessSecret, { expiresIn: env.jwt.accessTtl as StringValue });
    const refreshToken = jwt.sign({ sub: user.id, jti: crypto.randomUUID() }, env.jwt.refreshSecret, { expiresIn: env.jwt.refreshTtl as StringValue });
    const { exp } = jwt.decode(refreshToken) as jwt.JwtPayload;
    await Token.create({ user: user.id, tokenHash: sha(refreshToken), expiresAt: new Date((exp as number) * 1000) });
    return { accessToken, refreshToken };
}

export async function consumeRefresh(refreshToken: string): Promise<string> {
    let payload: jwt.JwtPayload;
    try {
        payload = jwt.verify(refreshToken, env.jwt.refreshSecret) as jwt.JwtPayload;
    } catch {
        throw ApiError.unauthorized('Invalid or expired refresh token');
    }
    const stored = await Token.findOneAndDelete({ tokenHash: sha(refreshToken) });
    if (!stored) throw ApiError.unauthorized('Refresh token was revoked');
    return payload.sub as string;
}

export const revoke = (refreshToken: string) => Token.deleteOne({ tokenHash: sha(refreshToken) });
export const revokeAll = (userId: string) => Token.deleteMany({ user: userId });

// Одноразовий токен для reset-password: секрет залежить від поточного хешу пароля
const actionSecret = (user: UserDoc): string => env.jwt.actionSecret + user.passwordHash;
export const signReset = (user: UserDoc): string => jwt.sign({ sub: user.id, purpose: 'reset' }, actionSecret(user), { expiresIn: env.jwt.actionTtl as StringValue });

export function readResetSubject(token: string): string {
    const decoded = jwt.decode(token) as jwt.JwtPayload | null;
    if (!decoded || decoded.purpose !== 'reset') throw ApiError.badRequest('Invalid reset token');
    return decoded.sub as string;
}
export function verifyReset(token: string, user: UserDoc): void {
    try {
        jwt.verify(token, actionSecret(user));
    } catch {
        throw ApiError.badRequest('Reset token is invalid, expired or already used');
    }
}

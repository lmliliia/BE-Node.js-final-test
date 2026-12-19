import bcrypt from 'bcryptjs';
import env from '../config/env';
import User, { UserDoc } from '../models/User';
import Role from '../models/Role';
import ApiError from '../utils/ApiError';
import { RegisterDto } from '../types';
import * as tokens from './token.service';
import * as mail from './mail.service';

export interface AuthResult extends tokens.TokenPair { user: UserDoc }

export async function register(data: RegisterDto): Promise<AuthResult> {
    if (await User.exists({ email: data.email.toLowerCase() })) throw ApiError.conflict('Email already registered');
    const role = await Role.findOne({ name: data.role });
    if (!role) throw ApiError.badRequest('Role is not configured');
    const user = await User.create({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        passwordHash: await bcrypt.hash(data.password, 10),
        role: role.id,
    });
    await user.populate('role');
    await mail.send({ to: user.email, subject: 'Welcome to AutoRia Clone', text: `Hello ${user.firstName}! Your account (${role.name}) has been created.` });
    return { user, ...(await tokens.issuePair(user)) };
}

export async function login({ email, password }: { email: string; password: string }): Promise<AuthResult> {
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash').populate('role');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw ApiError.unauthorized('Invalid email or password');
    if (user.isBanned) throw ApiError.forbidden(`Account is banned${user.banReason ? `: ${user.banReason}` : ''}`);
    return { user, ...(await tokens.issuePair(user)) };
}

export async function refresh(refreshToken: string): Promise<tokens.TokenPair> {
    const userId = await tokens.consumeRefresh(refreshToken);
    const user = await User.findById(userId).populate('role');
    if (!user || user.isBanned) throw ApiError.unauthorized('User is not available');
    return tokens.issuePair(user);
}

export async function forgotPassword(email: string): Promise<{ message: string; debugToken?: string }> {
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    const result: { message: string; debugToken?: string } = { message: 'If this email exists, a reset link has been sent' };
    if (!user) return result;
    const token = tokens.signReset(user);
    await mail.send({
        to: user.email,
        subject: 'Password reset',
        text: `Reset your password: ${env.appUrl}/reset-password?token=${token}\nThe link is valid for ${env.jwt.actionTtl}.`,
    });
    // У mock-режимі віддаємо токен у відповіді, щоб флов можна було перевірити в Postman без пошти
    if (env.mail.mode !== 'smtp') result.debugToken = token;
    return result;
}

export async function resetPassword({ token, password }: { token: string; password: string }) {
    const user = await User.findById(tokens.readResetSubject(token)).select('+passwordHash');
    if (!user) throw ApiError.badRequest('Invalid reset token');
    tokens.verifyReset(token, user);
    user.passwordHash = await bcrypt.hash(password, 10);
    await user.save();
    await tokens.revokeAll(user.id);
    return { message: 'Password has been reset' };
}

export async function changePassword(userId: string, { oldPassword, newPassword }: { oldPassword: string; newPassword: string }) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw ApiError.notFound('User not found');
    if (!(await bcrypt.compare(oldPassword, user.passwordHash))) throw ApiError.badRequest('Old password is incorrect');
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await tokens.revokeAll(user.id);
    return { message: 'Password changed. Please login again' };
}

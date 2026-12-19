import User from '../models/User';
import Role from '../models/Role';
import env from '../config/env';
import { ROLES } from '../constants/roles';

/** Адреси менеджерів платформи: усі користувачі з роллю manager + службова адреса з .env */
export async function moderatorEmails(): Promise<string[]> {
    const role = await Role.findOne({ name: ROLES.MANAGER });
    const managers = role ? await User.find({ role: role.id, isBanned: false }).select('email') : [];
    return [...new Set([env.mail.managerEmail, ...managers.map((m) => m.email)])];
}

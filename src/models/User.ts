import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';
import { ACCOUNT_TYPES } from '../constants';
import { IRole } from './Role';

export interface IUser {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role: Types.ObjectId | (IRole & { _id: Types.ObjectId });
    accountType: 'basic' | 'premium';
    premiumUntil: Date | null;
    dealership: Types.ObjectId | null;
    isBanned: boolean;
    banReason: string | null;
    createdAt: Date;
    updatedAt: Date;
}
export interface IUserMethods { isPremium(): boolean }
type UserModel = Model<IUser, object, IUserMethods>;
export type UserDoc = HydratedDocument<IUser, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    role: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    accountType: { type: String, enum: Object.values(ACCOUNT_TYPES), default: ACCOUNT_TYPES.BASIC },
    premiumUntil: { type: Date, default: null },
    dealership: { type: Schema.Types.ObjectId, ref: 'Dealership', default: null },
    isBanned: { type: Boolean, default: false },
    banReason: { type: String, default: null },
}, { timestamps: true });

userSchema.methods.isPremium = function isPremium(this: UserDoc): boolean {
    return this.accountType === ACCOUNT_TYPES.PREMIUM && (!this.premiumUntil || this.premiumUntil > new Date());
};

/** Роль користувача після .populate('role') */
export function roleOf(user: UserDoc): IRole & { _id: Types.ObjectId } {
    if (user.role instanceof Types.ObjectId) throw new Error('Role is not populated');
    return user.role;
}

export default model<IUser, UserModel>('User', userSchema);

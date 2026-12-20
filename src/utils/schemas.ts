import Joi from 'joi';
import { CURRENCIES, REGIONS } from '../constants';

export const objectId = Joi.string().hex().length(24);
export const email = Joi.string().email({ tlds: { allow: false } });
export const password = Joi.string().min(8).max(64).pattern(/[A-Za-z]/).pattern(/\d/)
    .messages({ 'string.pattern.base': 'Password must contain letters and digits' });
export const maxYear = new Date().getFullYear() + 1;

export { Joi, CURRENCIES, REGIONS };


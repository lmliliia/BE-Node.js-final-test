import { Router } from 'express';
import { Joi, password } from '../../utils/schemas';
import validate from '../../middlewares/validate';
import { authenticate } from '../../middlewares/auth';
import asyncHandler from '../../utils/asyncHandler';
import * as auth from '../../services/auth.service';
import type { AuthResult } from '../../services/auth.service';
import * as tokens from '../../services/token.service';
import * as present from '../../presenters';
import type { RegisterDto } from '../../types';
import { SELF_REGISTER_ROLES } from '../../constants/roles';

const router = Router();

const registerSchema = Joi.object({
    email: Joi.string().email().required(),
    password: password.required(),
    firstName: Joi.string().min(2).max(50).required(),
    lastName: Joi.string().min(2).max(50).required(),
    phone: Joi.string().pattern(/^\+?\d{10,15}$/),
    role: Joi.string().valid(...SELF_REGISTER_ROLES).default('buyer'),
});
const loginSchema = Joi.object({ email: Joi.string().email().required(), password: Joi.string().required() });
const refreshSchema = Joi.object({ refreshToken: Joi.string().required() });
const forgotSchema = Joi.object({ email: Joi.string().email().required() });
const resetSchema = Joi.object({ token: Joi.string().required(), password: password.required() });
const changeSchema = Joi.object({ oldPassword: Joi.string().required(), newPassword: password.required() });

const withUser = (r: AuthResult) => ({ user: present.user(r.user), accessToken: r.accessToken, refreshToken: r.refreshToken });

router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
    res.status(201).json(withUser(await auth.register(req.body as RegisterDto)));
}));
router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
    res.json(withUser(await auth.login(req.body)));
}));
router.post('/refresh', validate(refreshSchema), asyncHandler(async (req, res) => {
    res.json(await auth.refresh(req.body.refreshToken));
}));
router.post('/logout', validate(refreshSchema), asyncHandler(async (req, res) => {
    await tokens.revoke(req.body.refreshToken);
    res.status(204).end();
}));
router.post('/forgot-password', validate(forgotSchema), asyncHandler(async (req, res) => {
    res.json(await auth.forgotPassword(req.body.email));
}));
router.post('/reset-password', validate(resetSchema), asyncHandler(async (req, res) => {
    res.json(await auth.resetPassword(req.body));
}));
router.post('/change-password', authenticate, validate(changeSchema), asyncHandler(async (req, res) => {
    res.json(await auth.changePassword(req.user.id, req.body));
}));
router.get('/me', authenticate, (req, res) => res.json(present.user(req.user)));

export default { name: 'auth', path: '/auth', router };

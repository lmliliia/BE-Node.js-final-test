import { Router } from 'express';
import { Joi, password, objectId } from '../../utils/schemas';
import validate from '../../middlewares/validate';
import { authenticate, authorize } from '../../middlewares/auth';
import asyncHandler from '../../utils/asyncHandler';
import * as users from '../../services/user.service';
import type { UserListQuery } from '../../services/user.service';
import * as present from '../../presenters';
import P from '../../constants/permissions';

const router = Router();

const managerSchema = Joi.object({
    email: Joi.string().email().required(),
    password: password.required(),
    firstName: Joi.string().min(2).max(50).required(),
    lastName: Joi.string().min(2).max(50).required(),
    phone: Joi.string().pattern(/^\+?\d{10,15}$/),
});
const listSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
    role: Joi.string(),
    isBanned: Joi.boolean(),
    email: Joi.string(),
});
const idSchema = Joi.object({ id: objectId.required() });
const banSchema = Joi.object({ reason: Joi.string().max(300) });

router.use(authenticate);

// Менеджера може створити лише адміністратор (пермішин user:create:manager є тільки в нього через '*')
router.post('/managers', authorize(P.MANAGER_CREATE), validate(managerSchema), asyncHandler(async (req, res) => {
    res.status(201).json(present.user(await users.createManager(req.body)));
}));

router.get('/', authorize(P.USER_READ), validate(listSchema, 'query'), asyncHandler(async (req, res) => {
    const { items, meta } = await users.list(req.query as unknown as UserListQuery);
    res.json(present.page(items, meta, present.user));
}));

router.patch('/:id/ban', authorize(P.USER_BAN), validate(idSchema, 'params'), validate(banSchema), asyncHandler(async (req, res) => {
    res.json(present.user(await users.setBan(req.user, req.permissions, String(req.params.id), true, req.body.reason)));
}));
router.patch('/:id/unban', authorize(P.USER_BAN), validate(idSchema, 'params'), asyncHandler(async (req, res) => {
    res.json(present.user(await users.setBan(req.user, req.permissions, String(req.params.id), false)));
}));

// Купівля преміум-акаунту (платіж замокано)
router.post('/me/premium', authorize(P.PREMIUM_PURCHASE), asyncHandler(async (req, res) => {
    const { user, payment } = await users.purchasePremium(req.user);
    res.json({
        user: present.user(user),
        payment: { id: payment.id, amount: payment.amount, currency: payment.currency, provider: payment.provider, status: payment.status },
    });
}));

export default { name: 'users', path: '/users', router };

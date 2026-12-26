import { Request, Router } from 'express';
import { Joi, objectId, CURRENCIES, REGIONS, maxYear } from '../../utils/schemas';
import validate from '../../middlewares/validate';
import upload from '../../middlewares/upload';
import { authenticate, optionalAuth, authorize } from '../../middlewares/auth';
import asyncHandler from '../../utils/asyncHandler';
import * as adverts from '../../services/advert.service';
import * as present from '../../presenters';
import type { AdvertDoc } from '../../models/Advert';
import type { AdvertListQuery, AuthCtx, CreateAdvertDto, ModerateDto, ContactDto, UpdateAdvertDto } from '../../types';
import P from '../../constants/permissions';
import { MAX_EDIT_ATTEMPTS } from '../../constants';

const router = Router();

const fields = {
    title: Joi.string().min(3).max(100),
    description: Joi.string().allow('').max(2000),
    brand: objectId,
    model: objectId,
    year: Joi.number().integer().min(1950).max(maxYear),
    mileage: Joi.number().integer().min(0).max(5000000),
    region: Joi.string().valid(...REGIONS),
    city: Joi.string().min(2).max(60),
    price: Joi.number().positive().max(1e9),
    currency: Joi.string().valid(...CURRENCIES),
};
const createSchema = Joi.object({
    ...fields,
    title: fields.title.required(),
    brand: fields.brand.required(),
    model: fields.model.required(),
    year: fields.year.required(),
    region: fields.region.required(),
    city: fields.city.required(),
    price: fields.price.required(),
    currency: fields.currency.required(),
    description: fields.description.default(''),
    mileage: fields.mileage.default(0),
});
const updateSchema = Joi.object(fields).min(1);

const idSchema = Joi.object({ id: objectId.required() });
const pageFields = { page: Joi.number().integer().min(1), limit: Joi.number().integer().min(1).max(50) };
const listSchema = Joi.object({
    ...pageFields,
    brand: objectId,
    model: objectId,
    region: Joi.string().valid(...REGIONS),
    city: Joi.string(),
    q: Joi.string().max(100),
    yearFrom: Joi.number().integer(),
    yearTo: Joi.number().integer(),
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
    currency: Joi.string().valid(...CURRENCIES),
    sort: Joi.string().valid('newest', 'oldest', 'price_asc', 'price_desc', 'popular'),
});
const mineSchema = Joi.object({ ...pageFields, status: Joi.string().valid('active', 'needs_edit', 'inactive') });
const queueSchema = Joi.object({ ...pageFields, status: Joi.string().valid('needs_edit', 'inactive') });
const moderateSchema = Joi.object({ action: Joi.string().valid('approve', 'reject').required(), note: Joi.string().max(300) });
const contactSchema = Joi.object({
    type: Joi.string().valid('question', 'inspection', 'test_drive').default('question'),
    message: Joi.string().min(3).max(1000).required(),
    phone: Joi.string().pattern(/^\+?\d{10,15}$/),
});

type PageQuery = { page?: number; limit?: number; status?: string };
const ctx = (req: Request): AuthCtx => ({ user: req.user, can: req.can });
const ownerIdOf = (a: AdvertDoc): string => String((a.owner as unknown as { _id?: unknown } | null)?._id ?? a.owner);
const canSeeViews = (req: Request, a: AdvertDoc): boolean => !!req.user
    && (req.can(P.ADVERT_STATS_ANY) || (req.user.isPremium() && ownerIdOf(a) === req.user.id));
const owned = (req: Request) => (a: AdvertDoc) => present.advert(a, { forOwner: true, showViews: canSeeViews(req, a) });

// ---- публічні ----
router.get('/', validate(listSchema, 'query'), asyncHandler(async (req, res) => {
    const { items, meta } = await adverts.list(req.query as unknown as AdvertListQuery);
    res.json(present.page(items, meta, (a) => present.advert(a)));
}));

// ---- кабінет продавця / модерація (мають бути ДО /:id) ----
router.get('/my', authenticate, validate(mineSchema, 'query'), asyncHandler(async (req, res) => {
    const { items, meta } = await adverts.listMine(req.user, req.query as unknown as PageQuery);
    res.json(present.page(items, meta, owned(req)));
}));
router.get('/moderation/queue', authenticate, authorize(P.ADVERT_MODERATE), validate(queueSchema, 'query'), asyncHandler(async (req, res) => {
    const { items, meta } = await adverts.moderationQueue(req.query as unknown as PageQuery);
    res.json(present.page(items, meta, owned(req)));
}));

router.get('/:id', optionalAuth, validate(idSchema, 'params'), asyncHandler(async (req, res) => {
    const advert = await adverts.getOne(req.user ? ctx(req) : null, String(req.params.id));
    const isOwner = !!req.user && ownerIdOf(advert) === req.user.id;
    res.json(present.advert(advert, {
        forOwner: isOwner || (!!req.user && req.can(P.ADVERT_MODERATE)),
        showViews: canSeeViews(req, advert),
    }));
}));

router.post('/', authenticate, authorize(P.ADVERT_CREATE), validate(createSchema), asyncHandler(async (req, res) => {
    const { advert, profanity } = await adverts.create(req.user, req.body as CreateAdvertDto, { unlimited: req.can(P.ALL) });
    res.status(201).json({
        advert: owned(req)(advert),
        ...(profanity.length ? {
            warning: 'The advert contains inappropriate words and was not published. Edit it to pass the check',
            profanity,
            attemptsLeft: MAX_EDIT_ATTEMPTS - advert.editAttempts,
        } : {}),
    });
}));

router.patch('/:id', authenticate, validate(idSchema, 'params'), validate(updateSchema), asyncHandler(async (req, res) => {
    const { advert, profanity, attemptsLeft } = await adverts.update(ctx(req), String(req.params.id), req.body as UpdateAdvertDto);
    res.json({
        advert: owned(req)(advert),
        ...(profanity.length ? {
            warning: advert.status === 'inactive'
                ? 'Edit attempts exhausted. The advert is inactive and was sent to a manager for review'
                : 'The advert still contains inappropriate words. Please edit it again',
            profanity,
            attemptsLeft,
        } : {}),
    });
}));

router.delete('/:id', authenticate, validate(idSchema, 'params'), asyncHandler(async (req, res) => {
    await adverts.remove(ctx(req), String(req.params.id));
    res.status(204).end();
}));

router.post('/:id/images', authenticate, validate(idSchema, 'params'), upload.array('images', 5), asyncHandler(async (req, res) => {
    res.json(owned(req)(await adverts.addImages(ctx(req), String(req.params.id), req.files as Express.Multer.File[])));
}));

router.get('/:id/statistics', authenticate, validate(idSchema, 'params'), asyncHandler(async (req, res) => {
    res.json(await adverts.statistics(ctx(req), String(req.params.id)));
}));

router.post('/:id/contact', authenticate, authorize(P.SELLER_CONTACT), validate(idSchema, 'params'), validate(contactSchema), asyncHandler(async (req, res) => {
    const inquiry = await adverts.contactSeller(req.user, String(req.params.id), req.body as ContactDto);
    res.status(201).json({ id: inquiry.id, message: 'Your request has been sent to the seller' });
}));

router.patch('/:id/moderation', authenticate, authorize(P.ADVERT_MODERATE), validate(idSchema, 'params'), validate(moderateSchema), asyncHandler(async (req, res) => {
    res.json(owned(req)(await adverts.moderate(String(req.params.id), req.body as ModerateDto)));
}));

export default { name: 'adverts', path: '/adverts', router };

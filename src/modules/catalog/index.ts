import { Router } from 'express';
import { Joi, objectId } from '../../utils/schemas';
import validate from '../../middlewares/validate';
import { authenticate, authorize } from '../../middlewares/auth';
import asyncHandler from '../../utils/asyncHandler';
import * as catalog from '../../services/catalog.service';
import P from '../../constants/permissions';

const router = Router();

const nameSchema = Joi.object({ name: Joi.string().min(1).max(60).required() });
const idSchema = Joi.object({ brandId: objectId.required() });
const reqIdSchema = Joi.object({ id: objectId.required() });
const requestSchema = Joi.object({
    brandName: Joi.string().min(1).max(60).required(),
    modelName: Joi.string().max(60),
    comment: Joi.string().max(500),
});
const listSchema = Joi.object({
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(50),
    status: Joi.string().valid('pending', 'resolved', 'rejected'),
});
const statusSchema = Joi.object({ status: Joi.string().valid('resolved', 'rejected').required() });

type BrandDoc = Awaited<ReturnType<typeof catalog.createBrand>>;
type ModelDoc = Awaited<ReturnType<typeof catalog.createModel>>;
const brandOut = (b: BrandDoc) => ({ id: b.id as string, name: b.name });
const modelOut = (m: ModelDoc) => ({ id: m.id as string, brand: m.brand, name: m.name });

const brands = Router();
brands.get('/', asyncHandler(async (_req, res) => res.json((await catalog.listBrands()).map(brandOut))));
brands.get('/:brandId/models', validate(idSchema, 'params'), asyncHandler(async (req, res) => {
    res.json((await catalog.listModels(String(req.params.brandId))).map(modelOut));
}));
brands.post('/', authenticate, authorize(P.CATALOG_MANAGE), validate(nameSchema), asyncHandler(async (req, res) => {
    res.status(201).json(brandOut(await catalog.createBrand(req.body.name)));
}));
brands.post('/:brandId/models', authenticate, authorize(P.CATALOG_MANAGE), validate(idSchema, 'params'), validate(nameSchema), asyncHandler(async (req, res) => {
    res.status(201).json(modelOut(await catalog.createModel(String(req.params.brandId), req.body.name)));
}));

// "Немає потрібної марки/моделі" -> повідомлення адміністрації
const requests = Router();
requests.use(authenticate);
requests.post('/', authorize(P.BRAND_REQUEST_CREATE), validate(requestSchema), asyncHandler(async (req, res) => {
    res.status(201).json(await catalog.createRequest(req.user, req.body));
}));
requests.get('/', authorize(P.BRAND_REQUEST_MANAGE), validate(listSchema, 'query'), asyncHandler(async (req, res) => {
    const { items, meta } = await catalog.listRequests(req.query as unknown as { page?: number; limit?: number; status?: string });
    res.json({ data: items, meta });
}));
requests.patch('/:id', authorize(P.BRAND_REQUEST_MANAGE), validate(reqIdSchema, 'params'), validate(statusSchema), asyncHandler(async (req, res) => {
    res.json(await catalog.resolveRequest(String(req.params.id), req.body.status));
}));

router.use('/brands', brands);
router.use('/brand-requests', requests);

export default { name: 'catalog', path: '', router };

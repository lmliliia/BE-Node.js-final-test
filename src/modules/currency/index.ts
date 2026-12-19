import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import asyncHandler from '../../utils/asyncHandler';
import * as currency from '../../services/currency.service';
import type { RateDoc } from '../../services/currency.service';
import P from '../../constants/permissions';

const router = Router();

const out = (r: RateDoc) => ({
    id: r.id as string, source: r.source, date: r.date, base: r.base, usd: r.usd, eur: r.eur, updatedAt: r.createdAt,
});

router.get('/rates', asyncHandler(async (_req, res) => res.json(out(await currency.getLatest()))));
router.post('/rates/refresh', authenticate, authorize(P.CURRENCY_REFRESH), asyncHandler(async (_req, res) => {
    res.json(out(await currency.updateRates()));
}));

export default { name: 'currency', path: '/currency', router };

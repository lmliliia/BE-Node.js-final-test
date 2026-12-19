import crypto from 'crypto';
import Payment from '../models/Payment';
import { UserDoc } from '../models/User';
import env from '../config/env';

/** Мок платіжного провайдера. Замініть реалізацію на Stripe/LiqPay, не чіпаючи решту коду. */
export async function chargePremium(user: UserDoc) {
    return Payment.create({
        user: user.id,
        amount: env.premium.price,
        currency: env.premium.currency,
        provider: 'mock',
        externalId: `mock_${crypto.randomUUID()}`,
        status: 'paid',
        purpose: 'premium',
    });
}

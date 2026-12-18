import { Schema, model } from 'mongoose';

export default model('Payment', new Schema({
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: Number,
    currency: String,
    provider: { type: String, default: 'mock' },
    externalId: String,
    status: { type: String, default: 'paid' },
    purpose: { type: String, default: 'premium' },
}, { timestamps: true }));

import { Schema, model } from 'mongoose';

const pair = { buy: Number, sale: Number };

export default model('CurrencyRate', new Schema({
    source: { type: String, required: true }, // privatbank | mock
    date: { type: String, required: true },   // YYYY-MM-DD
    base: { type: String, default: 'UAH' },
    usd: pair,
    eur: pair,
}, { timestamps: true }));
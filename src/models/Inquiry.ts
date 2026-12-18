import { Schema, model } from 'mongoose';

export default model('Inquiry', new Schema({
    advert: { type: Schema.Types.ObjectId, ref: 'Advert', required: true },
    buyer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['question', 'inspection', 'test_drive'], default: 'question' },
    message: { type: String, required: true },
    phone: String,
}, { timestamps: true }));
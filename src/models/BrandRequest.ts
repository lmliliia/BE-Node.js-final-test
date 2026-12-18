import { Schema, model } from 'mongoose';

export default model('BrandRequest', new Schema({
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    brandName: { type: String, required: true, trim: true },
    modelName: { type: String, trim: true },
    comment: { type: String, trim: true },
    status: { type: String, enum: ['pending', 'resolved', 'rejected'], default: 'pending' },
}, { timestamps: true }));

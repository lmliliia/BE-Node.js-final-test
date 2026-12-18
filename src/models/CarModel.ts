import { Schema, model } from 'mongoose';

const schema = new Schema({
    brand: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    name: { type: String, required: true, trim: true },
}, { timestamps: true });
schema.index({ brand: 1, name: 1 }, { unique: true });

export default model('CarModel', schema);

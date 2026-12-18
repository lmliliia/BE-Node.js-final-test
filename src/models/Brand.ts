import { Schema, model } from 'mongoose';

export default model('Brand', new Schema({
    name: { type: String, required: true, unique: true, trim: true },
}, { timestamps: true }));

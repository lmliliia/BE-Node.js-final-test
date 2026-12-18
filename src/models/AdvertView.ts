import { Schema, model } from 'mongoose';

const schema = new Schema({
    advert: { type: Schema.Types.ObjectId, ref: 'Advert', required: true },
    viewedAt: { type: Date, default: Date.now },
});
schema.index({ advert: 1, viewedAt: -1 });

export default model('AdvertView', schema);
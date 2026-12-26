import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';
import { CURRENCIES, REGIONS, ADVERT_STATUS } from '../constants';

const advertSchema = new Schema({
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dealership: { type: Schema.Types.ObjectId, ref: 'Dealership', default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    brand: { type: Schema.Types.ObjectId, ref: 'Brand', required: true },
    model: { type: Schema.Types.ObjectId, ref: 'CarModel', required: true },
    year: { type: Number, required: true },
    mileage: { type: Number, default: 0 },
    region: { type: String, enum: REGIONS, required: true },
    city: { type: String, required: true, trim: true },
    // Ціна, яку ввів користувач
    price: {
        amount: { type: Number, required: true },
        currency: { type: String, enum: CURRENCIES, required: true },
    },
    // Ціна у всіх валютах на момент розрахунку
    prices: { USD: Number, EUR: Number, UAH: Number },
    // За яким курсом робили розрахунок
    exchangeRate: {
        source: String,
        date: String,
        usdSale: Number,
        eurSale: Number,
        calculatedAt: Date,
    },
    status: { type: String, enum: Object.values(ADVERT_STATUS), default: ADVERT_STATUS.ACTIVE, index: true },
    editAttempts: { type: Number, default: 0 },
    moderationNote: { type: String, default: null },
    images: { type: [String], default: [] },
    views: { type: Number, default: 0 },
    // Заповнюється лише для базового акаунту: унікальний індекс не дає обійти ліміт паралельними запитами
    basicSlot: { type: Schema.Types.ObjectId },
}, { timestamps: true });

advertSchema.index({ status: 1, brand: 1, model: 1, region: 1 });
advertSchema.index({ status: 1, createdAt: -1 });
advertSchema.index({ basicSlot: 1 }, { unique: true, partialFilterExpression: { basicSlot: { $type: 'objectId' } } });

export type IAdvert = InferSchemaType<typeof advertSchema>;
export type AdvertDoc = HydratedDocument<IAdvert>;
export default model('Advert', advertSchema);
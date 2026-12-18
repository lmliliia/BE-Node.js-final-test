import { Schema, model } from 'mongoose';

// Заготовка під автосалони: користувачі та оголошення можуть бути прив'язані до автосалону.
export default model('Dealership', new Schema({
    name: { type: String, required: true, unique: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));

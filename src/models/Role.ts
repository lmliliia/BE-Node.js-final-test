import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';

const roleSchema = new Schema({
    name: { type: String, required: true, unique: true },
    permissions: { type: [String], default: [] },
}, { timestamps: true });

export type IRole = InferSchemaType<typeof roleSchema>;
export type RoleDoc = HydratedDocument<IRole>;
export default model('Role', roleSchema);

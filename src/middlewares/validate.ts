import { RequestHandler } from 'express';
import { Schema } from 'joi';
import ApiError from '../utils/ApiError';

type Source = 'body' | 'query' | 'params';

const validate = (schema: Schema, source: Source = 'body'): RequestHandler => (req, _res, next) => {
    const { value, error } = schema.validate(req[source], { abortEarly: false, stripUnknown: true, convert: true });
    if (error) {
        return next(ApiError.badRequest('Validation failed', error.details.map((d) => ({ field: d.path.join('.'), message: d.message }))));
    }
    req[source] = value;
    return next();
};
export default validate;

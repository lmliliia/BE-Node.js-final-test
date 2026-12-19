import { ErrorRequestHandler, RequestHandler } from 'express';
import ApiError from '../utils/ApiError';

export const notFound: RequestHandler = (req, _res, next) => next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

interface KnownError extends Error {
    status?: number;
    details?: unknown;
    path?: string;
    code?: number;
    keyPattern?: Record<string, unknown>;
    type?: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err: KnownError, _req, res, _next) => {
    let { status, message } = err;
    const { details } = err;

    if (err.name === 'CastError') { status = 400; message = `Invalid ${err.path}`; }
    else if (err.code === 11000) { status = 409; message = `Duplicate value: ${Object.keys(err.keyPattern || {}).join(', ')}`; }
    else if (err.name === 'MulterError') { status = 400; message = err.message; }
    else if (err.type === 'entity.parse.failed') { status = 400; message = 'Invalid JSON body'; }

    if (!status) {
        console.error(err);
        status = 500;
        message = 'Internal server error';
    }
    res.status(status).json({ status, message, ...(details ? { details } : {}) });
};

export default class ApiError extends Error {
    status: number;

    details?: unknown;

    constructor(status: number, message: string, details?: unknown) {
        super(message);
        this.status = status;
        this.details = details;
    }

    static badRequest(m = 'Bad request', d?: unknown) { return new ApiError(400, m, d); }

    static unauthorized(m = 'Unauthorized') { return new ApiError(401, m); }

    static forbidden(m = 'Forbidden') { return new ApiError(403, m); }

    static notFound(m = 'Not found') { return new ApiError(404, m); }

    static conflict(m = 'Conflict') { return new ApiError(409, m); }
}

export interface PageParams { page: number; limit: number; skip: number }
export interface PageMeta { page: number; limit: number; total: number; totalPages: number }

export const parse = (
    q: { page?: unknown; limit?: unknown } = {},
    { defLimit = 10, maxLimit = 50 } = {},
): PageParams => {
    const page = Math.max(1, parseInt(String(q.page), 10) || 1);
    const limit = Math.min(maxLimit, Math.max(1, parseInt(String(q.limit), 10) || defLimit));
    return { page, limit, skip: (page - 1) * limit };
};

export const meta = (total: number, { page, limit }: { page: number; limit: number }): PageMeta => ({
    page, limit, total, totalPages: Math.ceil(total / limit),
});

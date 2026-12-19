import multer from 'multer';
import ApiError from '../utils/ApiError';

export default multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
    fileFilter: (_req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
            return cb(ApiError.badRequest('Only jpeg/png/webp images are allowed'));
        }
        return cb(null, true);
    },
});
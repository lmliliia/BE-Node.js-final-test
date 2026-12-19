import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import env from '../config/env';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const uploadsDir = path.resolve(process.cwd(), 'uploads');

let s3: S3Client | undefined;
function getS3(): S3Client {
    if (!s3) {
        s3 = new S3Client({
            region: env.s3.region,
            credentials: env.s3.accessKeyId && env.s3.secretAccessKey
                ? { accessKeyId: env.s3.accessKeyId, secretAccessKey: env.s3.secretAccessKey }
                : undefined,
        });
    }
    return s3;
}

/** Зберігає файл у S3 (якщо задано AWS_S3_BUCKET) або локально в /uploads (mock). Повертає URL. */
export async function save(file: Express.Multer.File, folder = 'adverts'): Promise<string> {
    const name = `${folder}/${crypto.randomUUID()}.${EXT[file.mimetype]}`;
    if (env.storageMode === 's3') {
        await getS3().send(new PutObjectCommand({ Bucket: env.s3.bucket, Key: name, Body: file.buffer, ContentType: file.mimetype }));
        return env.s3.publicUrl ? `${env.s3.publicUrl}/${name}` : `https://${env.s3.bucket}.s3.${env.s3.region}.amazonaws.com/${name}`;
    }
    const full = path.join(uploadsDir, name);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, file.buffer);
    return `${env.appUrl}/uploads/${name}`;
}
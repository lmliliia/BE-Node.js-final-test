import path from 'path';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import loadModules from './modules';
import { notFound, errorHandler } from './middlewares/errorHandler';
import swaggerUi from 'swagger-ui-express';
import openapi from './docs/openapi';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/health', (_req, res) => res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
}));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
loadModules().forEach((m) => app.use(`/api${m.path}`, m.router));

app.use(notFound);
app.use(errorHandler);

export default app;

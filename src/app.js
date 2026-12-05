import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import authRoutes from './routes/authRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';

const app = express();
const publicDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public'
);

app.use(express.json());
app.use(express.static(publicDirectory));

app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Personal Finance API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res, next) => {
  next(ApiError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`));
});

app.use(errorHandler);

export default app;
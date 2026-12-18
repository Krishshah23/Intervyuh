import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import applicationRoutes from './routes/applicationRoutes.js';
import questionRoutes from './routes/questionRoutes.js';
import insightsRoutes from './routes/insightsRoutes.js';
import exportRoutes from './routes/exportRoutes.js';
import { getPublicConfig } from './controllers/configController.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  // Behind a hosting proxy, req.ip is the proxy's address unless we trust it.
  // Without this every user shares one rate-limit bucket.
  app.set('trust proxy', env.trustProxy);

  // "simple" parses ?a[b]=c as the literal key "a[b]", so query values can
  // never become objects like { $ne: ... }.
  app.set('query parser', 'simple');

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, server-to-server) are allowed;
        // they can't carry a browser user's token anyway.
        if (!origin || env.clientUrls.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ success: true, message: 'ok' }));
  app.get('/api/config', getPublicConfig);

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/interviews', interviewRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/questions', questionRoutes);
  app.use('/api/insights', insightsRoutes);
  app.use('/api/export', exportRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

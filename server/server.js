import dotenv from 'dotenv';
dotenv.config();

import { env, validateEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { runMigrations } from './services/migrations.js';

async function start() {
  try {
    const warnings = validateEnv();
    warnings.forEach((w) => console.warn(`Warning: ${w}`));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    await connectDB();
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  await runMigrations();

  const server = createApp().listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
    console.log(`AI features: ${env.aiEnabled ? `on (${env.aiModel})` : 'off'} | Email: ${env.emailMode}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    // Don't hang forever on open keep-alive connections.
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();

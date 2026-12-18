// Runs the API against a throwaway in-memory MongoDB, pre-loaded with the
// demo data. Nothing is written to your real database, and everything is
// gone when the process stops. Usage: npm run dev:memory
import dotenv from 'dotenv';
dotenv.config();

import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri('intervyuh-dev');
process.env.JWT_SECRET ||= 'dev-memory-only-secret-not-for-production-use';

const { connectDB } = await import('../config/db.js');
const { runMigrations } = await import('../services/migrations.js');
const { seedDemoData } = await import('./seedData.js');
const { createApp } = await import('../app.js');
const { env } = await import('../config/env.js');

await connectDB();
await runMigrations();
await seedDemoData();

const server = createApp().listen(env.port, () => {
  console.log(`In-memory API running on port ${env.port} (data resets on restart)`);
  console.log(`AI features: ${env.aiEnabled ? `on (${env.aiModel})` : 'off'} | Email: ${env.emailMode}`);
});

async function stop() {
  server.close();
  await mongod.stop();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

import dotenv from 'dotenv';
dotenv.config();

import { connectDB, disconnectDB } from '../config/db.js';
import { runMigrations } from '../services/migrations.js';
import { seedDemoData } from './seedData.js';

async function seed() {
  await connectDB();
  await runMigrations();
  await seedDemoData();
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

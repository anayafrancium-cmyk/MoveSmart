import { pool } from '../pool.js';
import { runMigrations } from '../migrate.js';
import { runSeed } from './seedData.js';

async function main() {
  await runMigrations();
  await runSeed();
  console.log('Database migrations and demonstration seed completed.');
  await pool.end();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

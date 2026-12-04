import 'dotenv/config';
import '@testing-library/jest-dom/vitest';
import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

process.env.DATABASE_URL = 'file:./test.db';
const testDatabase = path.resolve(process.cwd(), 'prisma/test.db');
const existing = existsSync(testDatabase);
const migrationRoot = path.resolve(process.cwd(), 'prisma/migrations');
const migrations = readdirSync(migrationRoot).filter(name => /^\d/.test(name)).sort();
const migrationClient = new PrismaClient();
try {
 const rows = await migrationClient.$queryRawUnsafe<Array<{user_version: bigint | number}>>('PRAGMA user_version');
 // Legacy test databases predate version tracking and already contain the first five migrations.
 const version = Number(rows[0]?.user_version ?? 0) || (existing ? 5 : 0);
 if (version < migrations.length) {
  await migrationClient.$transaction(async tx => {
   for (const name of migrations.slice(version)) {
    const sql = readFileSync(path.join(migrationRoot, name, 'migration.sql'), 'utf8');
    for (const statement of sql.split(';').map(value => value.trim()).filter(Boolean)) {
     if (/^PRAGMA/i.test(statement)) await tx.$queryRawUnsafe(statement);
     else await tx.$executeRawUnsafe(statement);
    }
   }
   await tx.$queryRawUnsafe(`PRAGMA user_version=${migrations.length}`);
  });
 }
} finally { await migrationClient.$disconnect(); }

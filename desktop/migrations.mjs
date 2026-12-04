import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function migrateLibrary(databasePath, migrationsPath) {
  const migrations = readdirSync(migrationsPath, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^\d{14}_/.test(entry.name))
    .map(entry => entry.name).sort();
  if (!migrations.length) throw new Error('The library migrations are missing from this installation.');

  const db = new DatabaseSync(databasePath);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "checksum" TEXT NOT NULL,
        "finished_at" DATETIME,
        "migration_name" TEXT NOT NULL,
        "logs" TEXT,
        "rolled_back_at" DATETIME,
        "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
        "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
      );
    `);
    const applied = db.prepare(`
      SELECT migration_name, finished_at FROM "_prisma_migrations"
      WHERE rolled_back_at IS NULL
    `).all();
    if (applied.some(row => !row.finished_at)) throw new Error('A previous library migration is unfinished.');
    const installed = new Set(applied.map(row => row.migration_name));
    if ([...installed].some(name => !migrations.includes(name))) {
      throw new Error('This library was updated by a newer version of Paper Organizer.');
    }

    const record = db.prepare(`
      INSERT INTO "_prisma_migrations"
        (id, checksum, migration_name, started_at, finished_at, applied_steps_count)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    for (const name of migrations) {
      if (installed.has(name)) continue;
      const sql = readFileSync(join(migrationsPath, name, 'migration.sql'), 'utf8');
      const started = new Date().toISOString();
      // SQLite requires this setting outside a transaction for table-rebuilding migrations.
      db.exec('PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;');
      try {
        if (!db.prepare('SELECT 1 FROM "_prisma_migrations" WHERE migration_name = ? AND finished_at IS NOT NULL AND rolled_back_at IS NULL').get(name)) {
          db.exec(sql);
          if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error(`Invalid references after migration ${name}.`);
          record.run(randomUUID(), createHash('sha256').update(sql).digest('hex'), name, started, new Date().toISOString());
        }
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      } finally {
        db.exec('PRAGMA foreign_keys = ON;');
      }
    }
  } finally {
    db.close();
  }
}

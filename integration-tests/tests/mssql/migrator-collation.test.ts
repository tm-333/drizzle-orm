import { sql } from 'drizzle-orm';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/node-mssql/migrator';
import { expect } from 'vitest';
import { test } from './instrumentation';

const migrationsFolder = './drizzle2/mssql-sc';

test.beforeAll(async ({ client }) => {
	await client.query('ALTER DATABASE CURRENT COLLATE Latin1_General_100_CI_AS_SC');
});

test('creates a migration journal with a supplementary-character collation', async ({ db, query }) => {
	await migrate(db, { migrationsFolder });
	await migrate(db, { migrationsFolder });

	expect(await query('SELECT name FROM [drizzle].[__drizzle_migrations]')).toEqual([
		{ name: '20250101000000_create_marker' },
	]);
});

test('upgrades a migration journal with a supplementary-character collation', async ({ db, query }) => {
	const config = { migrationsFolder, migrationsSchema: 'dbo', migrationsTable: 'legacy_journal' };
	const migration = readMigrationFiles(config)[0]!;
	await query(`CREATE TABLE dbo.legacy_journal (
		id bigint IDENTITY PRIMARY KEY,
		hash text COLLATE Latin1_General_100_CI_AS NOT NULL,
		created_at bigint
	)`);
	await db.execute(
		sql`INSERT INTO dbo.legacy_journal (hash, created_at) VALUES (${migration.hash}, ${migration.folderMillis})`,
	);

	await migrate(db, config);

	expect(await query('SELECT name, hash FROM dbo.legacy_journal')).toEqual([
		{ name: migration.name, hash: migration.hash },
	]);
});

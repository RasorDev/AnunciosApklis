import * as SQLite from 'expo-sqlite';

import type { PromotedApp } from '../types';
import type { AdStore, CachedCatalog } from './types';

const META_DEVELOPER = 'developer';
const META_FETCHED_AT = 'fetched_at';
const META_LAST_SHOWN = 'last_shown_package';

const MIGRATIONS: readonly string[] = [
  `
    CREATE TABLE IF NOT EXISTS apklis_ads_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS apklis_ads_apps (
      package_name TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      icon_url TEXT,
      position INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS apklis_ads_daily_impressions (
      day TEXT PRIMARY KEY NOT NULL,
      impressions INTEGER NOT NULL
    );
  `,
];

interface MetaRow {
  key: string;
  value: string;
}

interface AppRow {
  package_name: string;
  name: string;
  icon_url: string | null;
}

interface DailyRow {
  impressions: number;
}

interface VersionRow {
  user_version: number;
}

const connections = new Map<string, Promise<SQLite.SQLiteDatabase>>();

async function migrateDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<VersionRow>('PRAGMA user_version;');
  const currentVersion = versionRow?.user_version ?? 0;

  for (let index = currentVersion; index < MIGRATIONS.length; index += 1) {
    const migration = MIGRATIONS[index];

    if (!migration) {
      continue;
    }

    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(migration);
      await txn.execAsync(`PRAGMA user_version = ${index + 1};`);
    });
  }
}

function getDatabase(databaseName: string): Promise<SQLite.SQLiteDatabase> {
  const existing = connections.get(databaseName);

  if (existing) {
    return existing;
  }

  const opened = SQLite.openDatabaseAsync(databaseName).then(async (db) => {
    await migrateDatabase(db);
    return db;
  });

  connections.set(databaseName, opened);
  void opened.catch(() => {
    if (connections.get(databaseName) === opened) {
      connections.delete(databaseName);
    }
  });

  return opened;
}

async function readMeta(db: SQLite.SQLiteDatabase): Promise<Map<string, string>> {
  const rows = await db.getAllAsync<MetaRow>(
    'SELECT key, value FROM apklis_ads_meta;',
  );

  return new Map(rows.map((row) => [row.key, row.value]));
}

export function createSqliteAdStore(databaseName: string): AdStore {
  const dbPromise = getDatabase(databaseName);

  return {
    async getCatalog(): Promise<CachedCatalog | null> {
      const db = await dbPromise;
      const meta = await readMeta(db);
      const developer = meta.get(META_DEVELOPER);
      const fetchedAt = Number(meta.get(META_FETCHED_AT));

      if (!developer || !Number.isFinite(fetchedAt) || fetchedAt <= 0) {
        return null;
      }

      const rows = await db.getAllAsync<AppRow>(
        'SELECT package_name, name, icon_url FROM apklis_ads_apps ORDER BY position ASC;',
      );
      const apps: PromotedApp[] = rows.map((row) =>
        row.icon_url
          ? {
              packageName: row.package_name,
              name: row.name,
              iconUrl: row.icon_url,
            }
          : {
              packageName: row.package_name,
              name: row.name,
            },
      );

      return { developer, fetchedAt, apps };
    },

    async replaceCatalog(
      developer: string,
      apps: readonly PromotedApp[],
      fetchedAt: number,
    ): Promise<void> {
      const db = await dbPromise;

      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.execAsync('DELETE FROM apklis_ads_apps;');

        for (let index = 0; index < apps.length; index += 1) {
          const app = apps[index];

          if (!app) {
            continue;
          }

          await txn.runAsync(
            'INSERT OR REPLACE INTO apklis_ads_apps (package_name, name, icon_url, position) VALUES (?, ?, ?, ?);',
            app.packageName,
            app.name,
            app.iconUrl ?? null,
            index,
          );
        }

        await txn.runAsync(
          'INSERT OR REPLACE INTO apklis_ads_meta (key, value) VALUES (?, ?);',
          META_DEVELOPER,
          developer,
        );
        await txn.runAsync(
          'INSERT OR REPLACE INTO apklis_ads_meta (key, value) VALUES (?, ?);',
          META_FETCHED_AT,
          String(fetchedAt),
        );
      });
    },

    async getLastShownPackage(): Promise<string | null> {
      const db = await dbPromise;
      const meta = await readMeta(db);
      return meta.get(META_LAST_SHOWN) ?? null;
    },

    async getDailyImpressions(dayKey: string): Promise<number> {
      const db = await dbPromise;
      const row = await db.getFirstAsync<DailyRow>(
        'SELECT impressions FROM apklis_ads_daily_impressions WHERE day = ?;',
        dayKey,
      );

      return row?.impressions ?? 0;
    },

    async recordImpression(dayKey: string, packageName: string): Promise<void> {
      const db = await dbPromise;

      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.runAsync(
          'INSERT OR IGNORE INTO apklis_ads_daily_impressions (day, impressions) VALUES (?, 0);',
          dayKey,
        );
        await txn.runAsync(
          'UPDATE apklis_ads_daily_impressions SET impressions = impressions + 1 WHERE day = ?;',
          dayKey,
        );
        await txn.runAsync(
          'DELETE FROM apklis_ads_daily_impressions WHERE day <> ?;',
          dayKey,
        );
        await txn.runAsync(
          'INSERT OR REPLACE INTO apklis_ads_meta (key, value) VALUES (?, ?);',
          META_LAST_SHOWN,
          packageName,
        );
      });
    },
  };
}

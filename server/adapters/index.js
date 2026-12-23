// نقطة اختيار وضع التشغيل: local أو supabase. بقية المشروع لا تعرف أيًّا منهما.
import path from 'node:path';
import { createSqliteDriver } from './drivers/sqliteDriver.js';
import { createSupabaseClients, createSupabaseDriver } from './drivers/supabaseDriver.js';
import { createLocalAuth } from './providers/localAuth.js';
import { createSupabaseAuth } from './providers/supabaseAuth.js';
import { createLocalStorage } from './providers/localStorage.js';
import { createSupabaseStorage } from './providers/supabaseStorage.js';
import { createRepo } from './repository.js';

export async function createAdapter(config) {
  let driver, auth, storage;
  if (config.mode === 'supabase') {
    const clients = createSupabaseClients(config.supabase);
    driver = createSupabaseDriver(clients.admin);
    auth = createSupabaseAuth(clients, { appUrl: config.appUrl });
    storage = createSupabaseStorage(clients.admin, config.supabase.bucket);
  } else {
    driver = createSqliteDriver({
      file: config.sqliteFile,
      schemaFile: path.join(config.root, 'database', 'sqlite-schema.sql'),
    });
    auth = createLocalAuth(driver, { isProd: config.isProd, appUrl: config.appUrl });
    storage = createLocalStorage(config.uploadsDir);
  }
  const repo = createRepo(driver);
  await repo.ensureSeed();
  return { mode: config.mode, driver, auth, storage, repo };
}

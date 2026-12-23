import { config } from './config/env.js';
import { createServer } from './app.js';

const server = await createServer(config);
const port = await server.listen(config.port);
console.log(`\n  LOVE SPACE يعمل على: http://localhost:${port}`);
console.log(`  وضع البيانات: ${config.mode === 'supabase' ? 'Supabase' : 'محلي (SQLite)'}\n`);

const shutdown = async () => { await server.close().catch(() => {}); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

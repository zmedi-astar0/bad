// ينشئ حسابين تجريبيين في الوضع المحلي: npm run seed:demo
import { config } from '../server/config/env.js';
import { createAdapter } from '../server/adapters/index.js';

if (config.mode !== 'local') { console.error('هذا السكربت للوضع المحلي فقط'); process.exit(1); }
const a = await createAdapter(config);
for (const [email, name] of [['demo1@lovespace.local', 'ليلى'], ['demo2@lovespace.local', 'عمر']]) {
  try {
    const u = await a.auth.register({ email, password: 'Demo12345', displayName: name });
    await a.repo.createProfile({ id: u.id, email, displayName: name });
    console.log(`تم إنشاء ${email} / Demo12345`);
  } catch (e) { console.log(`${email}: ${e.message}`); }
}
await a.driver.close();

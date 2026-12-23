// ينشئ love-space.zip (بدون node_modules وبدون بيانات التشغيل): npm run zip
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(root, '..', 'love-space.zip');
execSync(`cd "${path.dirname(root)}" && rm -f "${out}" && zip -rq "${out}" love-space -x "love-space/node_modules/*" "love-space/data/*" "love-space/.env" "love-space/.git/*"`, { stdio: 'inherit' });
console.log('تم إنشاء', out);

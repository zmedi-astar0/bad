// تخزين الملفات محليًا داخل data/uploads. الوصول يتم دائمًا عبر /files بعد فحص الصلاحيات.
import fs from 'node:fs/promises';
import path from 'node:path';

export function createLocalStorage(uploadsDir) {
  const abs = (p) => {
    const full = path.resolve(uploadsDir, p);
    if (!full.startsWith(path.resolve(uploadsDir) + path.sep)) throw new Error('bad path');
    return full;
  };
  return {
    kind: 'local',
    async put(p, buffer) {
      const f = abs(p);
      await fs.mkdir(path.dirname(f), { recursive: true });
      await fs.writeFile(f, buffer);
    },
    async remove(paths) {
      for (const p of paths) await fs.rm(abs(p), { force: true });
    },
    // يعيد إما { file } للإرسال المباشر أو { redirect } لرابط موقّع
    async resolve(p) { return { file: abs(p) }; },
  };
}

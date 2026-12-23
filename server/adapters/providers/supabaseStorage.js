// تخزين الملفات في Supabase Storage (Bucket خاص). التسليم بروابط موقّعة قصيرة العمر بعد فحص الصلاحيات.
export function createSupabaseStorage(admin, bucket) {
  return {
    kind: 'supabase',
    async put(p, buffer, mime) {
      const { error } = await admin.storage.from(bucket).upload(p, buffer, { contentType: mime, upsert: true });
      if (error) throw new Error(`storage upload: ${error.message}`);
    },
    async remove(paths) {
      if (!paths.length) return;
      await admin.storage.from(bucket).remove(paths);
    },
    async resolve(p) {
      const { data, error } = await admin.storage.from(bucket).createSignedUrl(p, 60);
      if (error || !data) throw new Error('storage sign failed');
      return { redirect: data.signedUrl };
    },
  };
}

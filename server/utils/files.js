// فحص نوع الملف من محتواه (Magic Bytes) وليس من الامتداد أو الـ MIME القادم من المتصفح.
const starts = (b, sig, off = 0) => sig.every((v, i) => b[off + i] === v);
export function sniff(b) {
  if (!b || b.length < 12) return null;
  if (starts(b, [0xff, 0xd8, 0xff])) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (starts(b, [0x89, 0x50, 0x4e, 0x47])) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (starts(b, [0x47, 0x49, 0x46, 0x38])) return { kind: 'image', mime: 'image/gif', ext: 'gif' };
  if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)) return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x41, 0x56, 0x45], 8)) return { kind: 'audio', mime: 'audio/wav', ext: 'wav' };
  if (starts(b, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: 'audio', mime: 'audio/webm', ext: 'webm' };
  if (starts(b, [0x4f, 0x67, 0x67, 0x53])) return { kind: 'audio', mime: 'audio/ogg', ext: 'ogg' };
  if (starts(b, [0x66, 0x74, 0x79, 0x70], 4)) return { kind: 'audio', mime: 'audio/mp4', ext: 'm4a' };
  if (starts(b, [0x49, 0x44, 0x33]) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' };
  return null;
}

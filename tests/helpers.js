import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io as ioc } from 'socket.io-client';

// يجب استدعاؤها قبل أي import للإعدادات
export function setupEnv() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-test-'));
  process.env.DATA_DIR = dir;
  process.env.DATA_MODE = 'local';
  process.env.SESSION_PURGE_GRACE_SECONDS = '0';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
  return dir;
}

export async function boot() {
  const { config } = await import('../server/config/env.js');
  const { createServer } = await import('../server/app.js');
  const server = await createServer(config);
  const port = await server.listen(0);
  return { server, base: `http://127.0.0.1:${port}`, port, ctx: server.ctx };
}

export class Client {
  constructor(base) { this.base = base; this.cookie = ''; this.sockets = []; }
  async req(method, url, body) {
    const res = await fetch(this.base + url, { method, headers: { 'content-type': 'application/json', cookie: this.cookie }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    let data = null;
    try { data = await res.json(); } catch { /* not json */ }
    return { status: res.status, data };
  }
  get = (u) => this.req('GET', u);
  post = (u, b) => this.req('POST', u, b ?? {});
  async upload(url, buffer, field = 'file') {
    const fd = new FormData();
    fd.append(field, new Blob([buffer]), 'x.bin');
    const res = await fetch(this.base + url, { method: 'POST', headers: { cookie: this.cookie }, body: fd });
    return { status: res.status, data: await res.json().catch(() => null) };
  }
  connect() {
    const s = ioc(this.base, { extraHeaders: { cookie: this.cookie }, transports: ['websocket'], reconnection: false });
    this.sockets.push(s);
    return new Promise((res, rej) => { s.on('connect', () => res(s)); s.on('connect_error', rej); });
  }
  close() { this.sockets.forEach((s) => s.close()); }
}
export const emit = (s, ev, p) => new Promise((r) => s.emit(ev, p, r));
export const waitFor = (s, ev, pred = () => true, ms = 3000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error(`timeout waiting ${ev}`)), ms);
  const h = (d) => { if (pred(d)) { clearTimeout(t); s.off(ev, h); res(d); } };
  s.on(ev, h);
});
export async function register(base, name) {
  const c = new Client(base);
  const r = await c.post('/api/auth/register', { email: `${name}@test.com`, password: 'Passw0rdx', displayName: name });
  if (r.status !== 201) throw new Error('register failed ' + JSON.stringify(r));
  c.id = r.data.user.id;
  return c;
}

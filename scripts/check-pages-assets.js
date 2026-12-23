import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const rootArg = args.indexOf('--root');
const root = path.resolve(rootArg === -1 ? 'public' : args[rootArg + 1]);
const errors = [];

function filesIn(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

function checkReference(reference, source) {
  if (!reference || /^(?:[a-z]+:|\/\/|#)/i.test(reference)) return;
  const clean = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
  if (clean.startsWith('/')) {
    errors.push(`${path.relative(root, source)}: root-relative path "${reference}" breaks under /bad/`);
    return;
  }
  const target = path.resolve(path.dirname(source), clean);
  if (!target.startsWith(`${root}${path.sep}`) && target !== root) {
    errors.push(`${path.relative(root, source)}: path escapes the Pages artifact: "${reference}"`);
  } else if (!fs.existsSync(target)) {
    errors.push(`${path.relative(root, source)}: missing "${reference}"`);
  }
}

const index = path.join(root, 'index.html');
if (!fs.existsSync(index)) {
  errors.push('Missing index.html at the artifact root');
} else {
  const html = fs.readFileSync(index, 'utf8');
  if (!/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']js\/main\.js["']/i.test(html)) {
    errors.push('index.html must load js/main.js as an ES module');
  }
  const image = html.match(/<meta\b(?=[^>]*\bproperty=["']og:image["'])[^>]*\bcontent=["']([^"']+)["'][^>]*>/i);
  if (image) checkReference(image[1], index);
}

for (const file of filesIn(root)) {
  if (file.endsWith('.html')) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) checkReference(match[1], file);
  } else if (/\.(?:js|mjs)$/.test(file)) {
    const source = fs.readFileSync(file, 'utf8');
    const references = [
      ...source.matchAll(/\b(?:import|export)\s+(?:[^'"]*?\s+from\s*)?["']([^"']+)["']/g),
      ...source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
      ...source.matchAll(/\bL\(\s*["']([^"']+)["']\s*\)/g),
    ];
    for (const match of references) {
      const reference = match[1];
      if (reference.startsWith('.') || reference.startsWith('/')) checkReference(reference, file);
    }
    for (const match of source.matchAll(/\bfetch\(\s*["']([^"']+)["']/g)) {
      const reference = match[1];
      if ((reference.startsWith('.') || reference.startsWith('/')) && !reference.startsWith('/api/')) {
        checkReference(reference, file);
      }
    }

    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.status !== 0) {
      errors.push(`${path.relative(root, file)}: JavaScript syntax error: ${(result.stderr || result.stdout).trim()}`);
    }
  } else if (file.endsWith('.css')) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/url\(\s*["']?([^)"']+)["']?\s*\)/gi)) checkReference(match[1], file);
  } else if (file.endsWith('manifest.json')) {
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const icon of manifest.icons || []) checkReference(icon.src, file);
  } else if (file.endsWith('/sw.js')) {
    const source = fs.readFileSync(file, 'utf8');
    const shell = source.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\]/)?.[1] || '';
    for (const match of shell.matchAll(/["']([^"']+)["']/g)) checkReference(match[1], file);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Pages asset check passed for ${path.relative(process.cwd(), root) || '.'}`);
}

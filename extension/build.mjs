import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');

const files = ['content.js', 'background.js', 'popup.html', 'popup.js', 'options.html', 'options.js'];
const targets = [
  { name: 'chrome', manifest: 'manifest.chrome.json' },
  { name: 'firefox', manifest: 'manifest.firefox.json' }
];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const t of targets) {
  const dir = path.join(dist, t.name);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dir, f));
  fs.cpSync(path.join(src, 'icons'), path.join(dir, 'icons'), { recursive: true });
  fs.copyFileSync(path.join(src, t.manifest), path.join(dir, 'manifest.json'));
  console.log('built', dir);
}

for (const t of targets) {
  const zip = path.join(dist, `discord-translate-${t.name}.zip`);
  const cmd = `Compress-Archive -Path '${path.join(dist, t.name)}\\*' -DestinationPath '${zip}' -Force`;
  execFileSync('powershell', ['-NoProfile', '-Command', cmd], { stdio: 'inherit' });
  console.log('zip', zip);
}

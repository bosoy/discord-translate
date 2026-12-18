// Builds VencordTranslate-Setup.exe (WinForms installer for Vencord + DiscordTranslate userplugin)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const base = path.join(root, '..');
const csc = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const out = path.join(base, 'vtools', 'VencordTranslate-Setup.exe');
const payload = path.join(base, 'vtools', 'vencord-payload.zip');
const args = [
  '/nologo', '/target:winexe', '/optimize+', '/codepage:65001',
  '/out:' + out,
  '/resource:' + payload + ',payload.zip',
  '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll',
  '/r:System.IO.Compression.dll', '/r:System.IO.Compression.FileSystem.dll',
  '/r:System.Web.Extensions.dll', '/r:System.Core.dll',
  path.join(root, 'installer.cs')
];
execFileSync(csc, args, { stdio: 'inherit' });
console.log('built', out, fs.statSync(out).size, 'bytes');

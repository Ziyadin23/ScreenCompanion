import { createReadStream, realpathSync } from 'node:fs';
import { readFile, copyFile, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

function isDirectExecution(metaUrl) {
  if (!process.argv[1]) return false;
  try {
    const left = realpathSync(resolve(process.argv[1]));
    const right = realpathSync(fileURLToPath(metaUrl));
    return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right;
  } catch {
    return false;
  }
}

export function renderPortableReadme(template, version) {
  if (typeof version !== 'string' || !version.trim()) {
    throw new Error('A non-empty version string is required.');
  }
  const normalizedVersion = version.trim();
  const normalized = String(template).replace(/\r\n?/g, '\n');
  if (!normalized.includes('{{VERSION}}')) {
    throw new Error('Portable README template is missing the {{VERSION}} placeholder.');
  }
  const rendered = normalized.replaceAll('{{VERSION}}', normalizedVersion);
  if (/\{\{[^}]+\}\}/.test(rendered)) {
    throw new Error('Rendered portable README contains unresolved placeholders.');
  }
  return rendered.endsWith('\n') ? rendered : `${rendered}\n`;
}

async function packagePortableZip() {
  if (process.platform !== 'win32') {
    console.error('Create release ZIPs on Windows after native and runtime verification.');
    process.exit(1);
  }
  const root = fileURLToPath(new URL('../', import.meta.url));
  const rawVersion = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version;
  if (typeof rawVersion !== 'string' || !rawVersion.trim()) {
    throw new Error('Missing version in package.json.');
  }
  const version = rawVersion.trim();
  const executable = `SC-v${version}.exe`;
  const source = join(root, 'dist', executable);
  await stat(source);
  const template = await readFile(join(root, 'scripts', 'README-PORTABLE.txt'), 'utf8');
  const readmeContent = renderPortableReadme(template, version);
  const readmeArtifact = join(root, 'dist', `SC-v${version}-README.txt`);
  await writeFile(readmeArtifact, readmeContent, 'utf8');
  const stage = join(root, 'dist', 'zip-stage');
  await mkdir(stage, { recursive: true });
  try {
    await copyFile(source, join(stage, executable));
    await writeFile(join(stage, 'README.txt'), readmeContent, 'utf8');
    const destination = join(root, 'dist', `SC-v${version}.zip`);
    // Paths travel as process environment values, never interpolated PowerShell code.
    const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "$ErrorActionPreference='Stop'; Compress-Archive -LiteralPath @($env:SC_ZIP_EXE,$env:SC_ZIP_README) -DestinationPath $env:SC_ZIP_OUTPUT -Force"],
      { stdio: 'inherit', env: { ...process.env, SC_ZIP_EXE: join(stage, executable), SC_ZIP_README: join(stage, 'README.txt'), SC_ZIP_OUTPUT: destination } });
    if (result.status !== 0) process.exitCode = result.status ?? 1;
    else for (const path of [source, destination, readmeArtifact]) {
      const hash = createHash('sha256'); for await (const chunk of createReadStream(path)) hash.update(chunk);
      console.log(`${hash.digest('hex')}  ${path}`);
    }
  } finally { await rm(stage, { recursive: true, force: true }); }
}

if (isDirectExecution(import.meta.url)) {
  await packagePortableZip();
}

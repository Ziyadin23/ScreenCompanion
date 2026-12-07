// Counts SC app downloads from GitHub release assets and writes the README
// badge data. Usage: node .github/scripts/download-stats.mjs <output-folder>
// Reads GITHUB_REPOSITORY (owner/name) and an optional GITHUB_TOKEN.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HISTORY_HEADER = 'date,app_downloads';

// App files are installers, portable EXE/ZIP files and Linux packages. Updater
// metadata (latest.yml, .blockmap), checksums, licenses and source archives
// are not app downloads.
export function isAppAsset(name) {
  if (/^ThirdPartySources-/i.test(name)) return false;
  return /\.(exe|zip|rpm)$/i.test(name);
}

export function countAppDownloads(releases) {
  let total = 0;
  for (const release of releases) {
    if (release.draft) continue;
    for (const asset of release.assets ?? []) {
      if (isAppAsset(asset.name)) total += asset.download_count;
    }
  }
  return total;
}

export function badge(total) {
  return { schemaVersion: 1, label: 'downloads', message: total.toLocaleString('en-US'), color: 'blue' };
}

// Keeps one line per date; a second run on the same day replaces that line.
export function updateHistory(csv, date, total) {
  const rows = csv.split('\n').filter(line => line && line !== HISTORY_HEADER && !line.startsWith(`${date},`));
  rows.push(`${date},${total}`);
  return `${HISTORY_HEADER}\n${rows.join('\n')}\n`;
}

async function fetchReleases(repository, token) {
  const releases = [];
  for (let page = 1; ; page += 1) {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'sc-download-stats',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!response.ok) throw new Error(`GitHub releases request failed: HTTP ${response.status}`);
    const batch = await response.json();
    releases.push(...batch);
    if (batch.length < 100) return releases;
  }
}

async function main(outputFolder) {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!outputFolder || !repository) {
    throw new Error('Usage: GITHUB_REPOSITORY=owner/name node .github/scripts/download-stats.mjs <output-folder>');
  }
  const total = countAppDownloads(await fetchReleases(repository, process.env.GITHUB_TOKEN));
  const folder = resolve(outputFolder);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'downloads.json'), `${JSON.stringify(badge(total), null, 2)}\n`);
  const historyFile = join(folder, 'history.csv');
  const history = existsSync(historyFile) ? readFileSync(historyFile, 'utf8') : '';
  writeFileSync(historyFile, updateHistory(history, new Date().toISOString().slice(0, 10), total));
  console.log(`App downloads: ${total}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2]);
}

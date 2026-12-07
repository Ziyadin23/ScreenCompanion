import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badge, countAppDownloads, isAppAsset, updateHistory } from './download-stats.mjs';

test('counts installers, portable files and packages only', () => {
  for (const name of [
    'SC-Setup-v0.5.0-beta.16.exe',
    'SC-v0.5.0-beta.16.exe',
    'SC-v0.5.0-beta.16.zip',
    'SC-v0.5.0-beta.23-x86_64.rpm',
    'ScreenCompanion-v0.2.0-USB.zip',
  ]) assert.equal(isAppAsset(name), true, name);

  for (const name of [
    'latest.yml',
    'SC-Setup-v0.5.0-beta.16.exe.blockmap',
    'ThirdPartySources-v0.5.0-beta.16.zip',
    'SHA256SUMS.txt',
    'LICENSE.txt',
    'README.txt',
    'THIRD_PARTY_NOTICES.txt',
  ]) assert.equal(isAppAsset(name), false, name);
});

test('sums app downloads in published releases and skips drafts', () => {
  const releases = [
    { draft: false, assets: [
      { name: 'SC-Setup-v1.exe', download_count: 5 },
      { name: 'SC-Setup-v1.exe.blockmap', download_count: 50 },
      { name: 'latest.yml', download_count: 90 },
      { name: 'SC-v1.zip', download_count: 3 },
    ] },
    { draft: false, assets: [{ name: 'SC-v2-x86_64.rpm', download_count: 4 }] },
    { draft: true, assets: [{ name: 'SC-v3.exe', download_count: 7 }] },
  ];
  assert.equal(countAppDownloads(releases), 12);
});

test('writes a shields.io endpoint badge', () => {
  assert.deepEqual(badge(1234), {
    schemaVersion: 1,
    label: 'downloads',
    message: '1,234',
    color: 'blue',
  });
});

test('adds one history line per day', () => {
  const header = 'date,app_downloads\n';
  assert.equal(updateHistory('', '2026-12-07', 73), `${header}2026-12-07,73\n`);
  const day1 = updateHistory('', '2026-12-07', 73);
  assert.equal(updateHistory(day1, '2026-12-08', 75), `${header}2026-12-07,73\n2026-12-08,75\n`);
  assert.equal(updateHistory(day1, '2026-12-07', 74), `${header}2026-12-07,74\n`);
});

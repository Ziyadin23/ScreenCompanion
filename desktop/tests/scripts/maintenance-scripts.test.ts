import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackage } from '@electron/asar';
import { describe, expect, it, onTestFinished, test } from 'vitest';
import { PROVIDERS } from '../../src/contracts';
import { defaultModels, defaultSettings, PROVIDER_MODELS } from '../../src/contracts/defaults';
import providerModelsJson from '../../src/contracts/provider-models.json';
import { formatShortcut, SHORTCUT_FIELDS } from '../../src/contracts/shortcut-display';

interface PackageZipModule {
  renderPortableReadme(template: string, version: string): string;
}

interface BumpVersionModule {
  checkVersionSync(repoRoot: string): Promise<{
    ok: boolean;
    version: string;
    versions: {
      packageJson: string;
      packageLock: string;
      packageLockRoot: string | null;
      readme: string | null;
      publishing: string | null;
      status: string | null;
    };
    errors: string[];
  }>;
  bumpVersionInTree(repoRoot: string, nextVersion: string): Promise<{
    previousVersion: string;
    nextVersion: string;
    updatedFiles: string[];
  }>;
}

interface NoticesModule {
  generateThirdPartyNotices(repoRoot: string, options?: { bundledPackages?: string[] }): Promise<string>;
  checkThirdPartyNotices(repoRoot: string, options?: { bundledPackages?: string[] }): Promise<{
    ok: boolean;
    reason: 'missing' | 'mismatch' | null;
    expected: string;
    existing: string | null;
  }>;
}

const repoRoot = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const packageZipUrl = new URL('../../scripts/package-zip.mjs', import.meta.url).href;
const bumpVersionUrl = new URL('../../scripts/bump-version.mjs', import.meta.url).href;
const noticesUrl = new URL('../../scripts/generate-third-party-notices.mjs', import.meta.url).href;
const linuxAsarVerifier = fileURLToPath(new URL('../../scripts/verify-linux-asar.mjs', import.meta.url));
const portableTemplatePath = fileURLToPath(new URL('../../scripts/README-PORTABLE.txt', import.meta.url));

async function renderPackagedReadme(version: string): Promise<string> {
  const { renderPortableReadme } = (await import(packageZipUrl)) as PackageZipModule;
  return renderPortableReadme(await readFile(portableTemplatePath, 'utf8'), version);
}

/** Maps each heading underlined with dashes to the text below it. */
function readmeSections(readme: string): Map<string, string> {
  const sections = readme.matchAll(/^(.+)\n-{3,}\n((?:(?!.+\n-{3,}\n).*\n)*)/gm);
  return new Map([...sections].map(([, heading, body]) => [heading!, body!.trim()]));
}

async function createTempRepoFixture(version = '1.0.0'): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'sc-maint-fixture-'));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'desktop'), { recursive: true });
  await mkdir(join(root, 'docs'), { recursive: true });

  await writeFile(
    join(root, 'desktop', 'package.json'),
    `${JSON.stringify({ name: 'sc-desktop', version }, null, 2)}\n`,
    'utf8'
  );
  await writeFile(
    join(root, 'desktop', 'package-lock.json'),
    `${JSON.stringify({
      name: 'sc-desktop',
      version,
      lockfileVersion: 3,
      packages: {
        '': { name: 'sc-desktop', version },
        'node_modules/some-dep': { version }
      }
    }, null, 2)}\n`,
    'utf8'
  );
  await writeFile(
    join(root, 'README.md'),
    [
      '# SC',
      '',
      '| Edition | Version | Downloads and notes |',
      '| --- | --- | --- |',
      '| Latest published Windows beta | **v0.5.0-beta.16** | Notes |',
      `| Local candidate source | **${version}** | Windows and Fedora. |`,
      ''
    ].join('\n'),
    'utf8'
  );
  await writeFile(
    join(root, 'docs', 'PUBLISHING.md'),
    [
      '# Publishing SC',
      '',
      '## Source and release status',
      '',
      `The current source version is **${version}**.`,
      'Historical release **v0.5.0-beta.16** stays unchanged.',
      ''
    ].join('\n'),
    'utf8'
  );
  await writeFile(
    join(root, 'docs', 'STATUS.md'),
    [
      '# SC project status',
      '',
      `Snapshot updated **2026-12-01 UTC**. Application source is **${version}**.`,
      'The latest published Windows beta is **v0.5.0-beta.16**.',
      ''
    ].join('\n'),
    'utf8'
  );
  return root;
}

describe('portable ZIP README rendering', () => {
  it('renders README-PORTABLE.txt with the requested version and no unresolved placeholders', async () => {
    const { renderPortableReadme } = (await import(packageZipUrl)) as PackageZipModule;
    const template = await readFile(portableTemplatePath, 'utf8');
    const rendered = renderPortableReadme(template, '0.5.0-beta.99');

    expect(rendered).toContain('SC v0.5.0-beta.99 (Portable Windows 11 x64)');
    expect(rendered).toContain('SC-v0.5.0-beta.99.exe');
    expect(rendered).toContain('https://github.com/Ziyadin23/ScreenCompanion/releases');
    expect(rendered).toContain('https://github.com/Ziyadin23/ScreenCompanion/blob/main/docs/USER_GUIDE.md');
    expect(rendered).not.toMatch(/\{\{[^}]+\}\}/);
    expect(rendered).not.toContain('\r');
    expect(rendered.endsWith('\n')).toBe(true);
  });

  it('normalizes CRLF, trims version whitespace, and rejects missing or unknown placeholders', async () => {
    const { renderPortableReadme } = (await import(packageZipUrl)) as PackageZipModule;

    expect(renderPortableReadme('SC v{{VERSION}}\r\nRun SC-v{{VERSION}}.exe', '  1.2.3  ')).toBe(
      'SC v1.2.3\nRun SC-v1.2.3.exe\n'
    );
    expect(() => renderPortableReadme('SC v{{VERSION}}', '')).toThrow(/non-empty version/i);
    expect(() => renderPortableReadme('SC v{{VERSION}}', '   ')).toThrow(/non-empty version/i);
    expect(() => renderPortableReadme('SC portable README without placeholder', '1.2.3')).toThrow(
      /missing.*\{\{VERSION\}\}/i
    );
    expect(() => renderPortableReadme('SC v{{VERSION}} {{UNKNOWN}}', '1.2.3')).toThrow(/unresolved placeholders/i);
  });

  it('gives setup, controls, troubleshooting, updates and documentation their own sections', async () => {
    const sections = readmeSections(await renderPackagedReadme('0.5.0-beta.99'));

    for (const heading of ['Quick start', 'Default shortcuts', 'Troubleshooting', 'Updates', 'Releases and documentation']) {
      expect(sections.get(heading), heading).toBeTruthy();
    }
    expect(sections.get('Troubleshooting')).toContain('%LOCALAPPDATA%\\SC\\diagnostics.log');
  });

  it('lists the default keys of every action', async () => {
    const shortcuts = readmeSections(await renderPackagedReadme('0.5.0-beta.99')).get('Default shortcuts') ?? '';
    const listed = [...shortcuts.matchAll(/^- (\S+) *:/gm)].map(match => match[1]);
    const defaults = defaultSettings('');

    // Enter and Esc are fixed keys. The other keys are the defaults from Settings.
    expect(listed).toContain('Enter');
    const configurable = listed.filter(key => key !== 'Enter' && key !== 'Esc');
    expect(configurable.sort()).toEqual(SHORTCUT_FIELDS.map(({ field }) => formatShortcut(defaults[field])).sort());
  });

  it('uses only absolute https links that open from an extracted ZIP', async () => {
    const version = '0.5.0-beta.99';
    const rendered = await renderPackagedReadme(version);
    const urls = rendered.match(/[a-z][a-z\d+.-]*:\/\/\S+/gi) ?? [];

    expect(urls).not.toHaveLength(0);
    for (const url of urls) expect(new URL(url).protocol, url).toBe('https:');
    // A local beta has no public tag or release, so a link to its version would not open.
    expect(urls.filter(url => url.includes(version))).toEqual([]);

    // Without the links, the text has no Markdown link, .md file, repository path or address without https.
    const text = urls.reduce((rest, url) => rest.replace(url, ''), rendered);
    expect(text).not.toMatch(/\]\(|\.md\b|\b(?:docs|desktop|assets|tests)\/|\b[\w-]+\.(?:com|org|io)\//i);
  });

  it('says that the online guide can differ from the packaged version', async () => {
    const documentation = readmeSections(await renderPackagedReadme('0.5.0-beta.99')).get('Releases and documentation');

    expect(documentation).toMatch(/differ from v0\.5\.0-beta\.99/);
  });
});

describe('version check and bump script', () => {
  it('passes checkVersionSync when all five files match and detects mismatches, missing records, and duplicates', async () => {
    const { checkVersionSync } = (await import(bumpVersionUrl)) as BumpVersionModule;
    const root = await createTempRepoFixture('0.5.0-beta.24');

    const initial = await checkVersionSync(root);
    expect(initial.ok).toBe(true);
    expect(initial.version).toBe('0.5.0-beta.24');
    expect(initial.versions).toEqual({
      packageJson: '0.5.0-beta.24',
      packageLock: '0.5.0-beta.24',
      packageLockRoot: '0.5.0-beta.24',
      readme: '0.5.0-beta.24',
      publishing: '0.5.0-beta.24',
      status: '0.5.0-beta.24'
    });
    expect(initial.errors).toEqual([]);

    const lockPath = join(root, 'desktop', 'package-lock.json');
    const lock = JSON.parse(await readFile(lockPath, 'utf8')) as {
      version: string;
      packages: Record<string, { version: string }>;
    };
    lock.version = '0.5.0-beta.23';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
    const lockMismatch = await checkVersionSync(root);
    expect(lockMismatch.ok).toBe(false);
    expect(lockMismatch.errors.some((line) => line.includes('package-lock.json root version'))).toBe(true);

    lock.version = '0.5.0-beta.24';
    lock.packages['']!.version = '0.5.0-beta.22';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
    const rootPkgMismatch = await checkVersionSync(root);
    expect(rootPkgMismatch.ok).toBe(false);
    expect(rootPkgMismatch.errors.some((line) => line.includes('packages[""].version'))).toBe(true);

    lock.packages['']!.version = '0.5.0-beta.24';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');

    const readmePath = join(root, 'README.md');
    const readmeOriginal = await readFile(readmePath, 'utf8');
    await writeFile(readmePath, readmeOriginal.replace('**0.5.0-beta.24**', '**0.5.0-beta.20**'), 'utf8');
    const readmeMismatch = await checkVersionSync(root);
    expect(readmeMismatch.ok).toBe(false);
    expect(readmeMismatch.errors.some((line) => line.includes('README.md'))).toBe(true);
    await writeFile(readmePath, readmeOriginal, 'utf8');

    const publishingPath = join(root, 'docs', 'PUBLISHING.md');
    const publishingOriginal = await readFile(publishingPath, 'utf8');
    await writeFile(publishingPath, publishingOriginal.replace('**0.5.0-beta.24**', '**0.5.0-beta.20**'), 'utf8');
    const publishingMismatch = await checkVersionSync(root);
    expect(publishingMismatch.ok).toBe(false);
    expect(publishingMismatch.errors.some((line) => line.includes('docs/PUBLISHING.md'))).toBe(true);

    await writeFile(publishingPath, '# Publishing SC\n\nNo version sentence here.\n', 'utf8');
    const publishingMissingRecord = await checkVersionSync(root);
    expect(publishingMissingRecord.ok).toBe(false);
    expect(publishingMissingRecord.errors.some((line) => line.includes('docs/PUBLISHING.md is missing'))).toBe(true);

    await writeFile(
      publishingPath,
      `${publishingOriginal}\nThe current source version is **0.5.0-beta.24**.\n`,
      'utf8'
    );
    const publishingDuplicate = await checkVersionSync(root);
    expect(publishingDuplicate.ok).toBe(false);
    expect(publishingDuplicate.errors.some((line) => line.includes('docs/PUBLISHING.md contains multiple'))).toBe(true);

    await rm(publishingPath);
    const publishingMissingFile = await checkVersionSync(root);
    expect(publishingMissingFile.ok).toBe(false);
    expect(publishingMissingFile.errors.some((line) => line.includes('docs/PUBLISHING.md is missing'))).toBe(true);
    await writeFile(publishingPath, publishingOriginal, 'utf8');

    const statusPath = join(root, 'docs', 'STATUS.md');
    const statusOriginal = await readFile(statusPath, 'utf8');
    await writeFile(statusPath, statusOriginal.replace('**0.5.0-beta.24**', '**0.5.0-beta.20**'), 'utf8');
    const statusMismatch = await checkVersionSync(root);
    expect(statusMismatch.ok).toBe(false);
    expect(statusMismatch.errors.some((line) => line.includes('docs/STATUS.md'))).toBe(true);

    await writeFile(statusPath, '# SC project status\n\nNo application source sentence.\n', 'utf8');
    const statusMissingRecord = await checkVersionSync(root);
    expect(statusMissingRecord.ok).toBe(false);
    expect(statusMissingRecord.errors.some((line) => line.includes('docs/STATUS.md is missing'))).toBe(true);

    await writeFile(statusPath, `${statusOriginal}\nApplication source is **0.5.0-beta.24**.\n`, 'utf8');
    const statusDuplicate = await checkVersionSync(root);
    expect(statusDuplicate.ok).toBe(false);
    expect(statusDuplicate.errors.some((line) => line.includes('docs/STATUS.md contains multiple'))).toBe(true);

    await rm(statusPath);
    const statusMissingFile = await checkVersionSync(root);
    expect(statusMissingFile.ok).toBe(false);
    expect(statusMissingFile.errors.some((line) => line.includes('docs/STATUS.md is missing'))).toBe(true);
    await writeFile(statusPath, statusOriginal, 'utf8');
  });

  it('bumps all five tracked version files in lockstep and fails closed on drift or invalid semver', async () => {
    const { bumpVersionInTree, checkVersionSync } = (await import(bumpVersionUrl)) as BumpVersionModule;
    const root = await createTempRepoFixture('1.0.0');

    await expect(bumpVersionInTree(root, 'v1.0.1')).rejects.toThrow(/Invalid semver/);
    await expect(bumpVersionInTree(root, '1.0')).rejects.toThrow(/Invalid semver/);

    const statusPath = join(root, 'docs', 'STATUS.md');
    const statusOriginal = await readFile(statusPath, 'utf8');
    await writeFile(statusPath, statusOriginal.replace('**1.0.0**', '**0.9.9**'), 'utf8');
    await expect(bumpVersionInTree(root, '1.2.3-beta.4')).rejects.toThrow(/docs\/STATUS\.md/);
    expect(JSON.parse(await readFile(join(root, 'desktop', 'package.json'), 'utf8')).version).toBe('1.0.0');
    await writeFile(statusPath, statusOriginal, 'utf8');

    const result = await bumpVersionInTree(root, '1.2.3-beta.4');
    expect(result).toEqual({
      previousVersion: '1.0.0',
      nextVersion: '1.2.3-beta.4',
      updatedFiles: [
        'desktop/package.json',
        'desktop/package-lock.json',
        'README.md',
        'docs/PUBLISHING.md',
        'docs/STATUS.md'
      ]
    });

    const synced = await checkVersionSync(root);
    expect(synced.ok).toBe(true);
    expect(synced.version).toBe('1.2.3-beta.4');

    const lock = JSON.parse(await readFile(join(root, 'desktop', 'package-lock.json'), 'utf8')) as {
      packages: Record<string, { version: string }>;
    };
    expect(lock.packages['node_modules/some-dep']?.version).toBe('1.0.0');
    const readme = await readFile(join(root, 'README.md'), 'utf8');
    expect(readme).toContain('| Local candidate source | **1.2.3-beta.4** | Windows and Fedora. |');
    expect(readme).toContain('| Latest published Windows beta | **v0.5.0-beta.16** | Notes |');
    const publishing = await readFile(join(root, 'docs', 'PUBLISHING.md'), 'utf8');
    expect(publishing).toContain('The current source version is **1.2.3-beta.4**.');
    expect(publishing).toContain('Historical release **v0.5.0-beta.16** stays unchanged.');
    const status = await readFile(join(root, 'docs', 'STATUS.md'), 'utf8');
    expect(status).toContain('Application source is **1.2.3-beta.4**.');
    expect(status).toContain('The latest published Windows beta is **v0.5.0-beta.16**.');
  });

  it('passes version sync check on the repository root', async () => {
    const { checkVersionSync } = (await import(bumpVersionUrl)) as BumpVersionModule;
    const result = await checkVersionSync(repoRoot);
    expect(result.ok, result.errors.join('\n')).toBe(true);
  });
});

describe('third-party notices generator', () => {
  it('generates deterministic sorted notices, handles missing LICENSE fallbacks, and detects drift', async () => {
    const { generateThirdPartyNotices, checkThirdPartyNotices } = (await import(noticesUrl)) as NoticesModule;
    const root = await mkdtemp(join(tmpdir(), 'sc-notices-fixture-'));
    onTestFinished(() => rm(root, { recursive: true, force: true }));

    const desktop = join(root, 'desktop');
    await mkdir(join(desktop, 'node_modules', 'beta-pkg'), { recursive: true });
    await mkdir(join(desktop, 'node_modules', 'alpha-dep'), { recursive: true });
    await mkdir(join(desktop, 'node_modules', 'react'), { recursive: true });
    await mkdir(join(desktop, 'node_modules', 'scheduler'), { recursive: true });

    await writeFile(
      join(desktop, 'package.json'),
      `${JSON.stringify({
        name: 'fixture-desktop',
        version: '0.1.0',
        dependencies: { 'beta-pkg': '2.0.0' },
        devDependencies: {
          electron: '45.0.0',
          'node-addon-api': '8.9.2',
          'electron-builder': '26.18.0',
          react: '19.3.1',
          'unused-dev': '1.0.0'
        }
      }, null, 2)}\n`,
      'utf8'
    );
    await writeFile(
      join(desktop, 'package-lock.json'),
      `${JSON.stringify({
        name: 'fixture-desktop',
        version: '0.1.0',
        lockfileVersion: 3,
        packages: {
          '': { name: 'fixture-desktop', version: '0.1.0' },
          'node_modules/beta-pkg': { version: '2.0.0', license: 'MIT', dependencies: { 'alpha-dep': '1.1.0' } },
          'node_modules/alpha-dep': { version: '1.1.0', license: 'ISC' },
          'node_modules/react': { version: '19.3.1', license: 'MIT', dev: true, dependencies: { scheduler: '0.28.0' } },
          'node_modules/scheduler': { version: '0.28.0', license: 'MIT', dev: true },
          'node_modules/unused-dev': { version: '1.0.0', license: 'MIT', dev: true }
        }
      }, null, 2)}\n`,
      'utf8'
    );
    await writeFile(join(desktop, 'node_modules', 'beta-pkg', 'LICENSE'), 'MIT License\r\nCopyright Beta\r\n', 'utf8');
    await writeFile(
      join(desktop, 'node_modules', 'alpha-dep', 'package.json'),
      JSON.stringify({ name: 'alpha-dep', author: 'Alpha Author', homepage: 'https://example.invalid/alpha' }),
      'utf8'
    );
    await writeFile(join(desktop, 'node_modules', 'react', 'LICENSE'), 'MIT License\nCopyright React\n', 'utf8');
    await writeFile(join(desktop, 'node_modules', 'scheduler', 'LICENSE'), 'MIT License\nCopyright Scheduler\n', 'utf8');

    const missingCheck = await checkThirdPartyNotices(root);
    expect(missingCheck.ok).toBe(false);
    expect(missingCheck.reason).toBe('missing');

    const first = await generateThirdPartyNotices(root);
    const second = await generateThirdPartyNotices(root);
    expect(first).toBe(second);
    expect(first).not.toContain('\r');
    expect(first).toContain('Electron 45.0.0 includes Chromium');
    expect(first).toContain("Each Windows release's matching ThirdPartySources-v<version>.zip archive");
    expect(first).toContain('https://github.com/Ziyadin23/ScreenCompanion/releases');
    expect(first).not.toContain('ThirdPartySources-v0.5.0-beta.4.zip');
    expect(first).toContain('Declared license: ISC');
    expect(first).toContain('Author: Alpha Author');
    expect(first).toContain('Copyright Beta');
    expect(first).not.toContain('unused-dev');

    const alphaIdx = first.indexOf('alpha-dep 1.1.0 — ISC');
    const betaIdx = first.indexOf('beta-pkg 2.0.0 — MIT');
    const reactIdx = first.indexOf('react 19.3.1 — MIT');
    const schedulerIdx = first.indexOf('scheduler 0.28.0 — MIT');
    expect(alphaIdx).toBeGreaterThan(-1);
    expect(alphaIdx).toBeLessThan(betaIdx);
    expect(betaIdx).toBeLessThan(reactIdx);
    expect(reactIdx).toBeLessThan(schedulerIdx);

    const noticesPath = join(root, 'THIRD_PARTY_NOTICES.txt');
    await writeFile(noticesPath, `${first}\nstale line\n`, 'utf8');
    const mismatchCheck = await checkThirdPartyNotices(root);
    expect(mismatchCheck.ok).toBe(false);
    expect(mismatchCheck.reason).toBe('mismatch');

    await writeFile(noticesPath, first, 'utf8');
    const cleanCheck = await checkThirdPartyNotices(root);
    expect(cleanCheck.ok).toBe(true);
    expect(cleanCheck.reason).toBeNull();
  });

  it('fails fast when desktop/node_modules is absent', async () => {
    const { generateThirdPartyNotices, checkThirdPartyNotices } = (await import(noticesUrl)) as NoticesModule;
    const root = await mkdtemp(join(tmpdir(), 'sc-notices-no-nm-'));
    onTestFinished(() => rm(root, { recursive: true, force: true }));

    const desktop = join(root, 'desktop');
    await mkdir(desktop, { recursive: true });
    await writeFile(
      join(desktop, 'package.json'),
      `${JSON.stringify({ name: 'fixture-desktop', version: '0.1.0', devDependencies: { electron: '45.0.0' } }, null, 2)}\n`,
      'utf8'
    );
    await writeFile(
      join(desktop, 'package-lock.json'),
      `${JSON.stringify({
        name: 'fixture-desktop',
        version: '0.1.0',
        lockfileVersion: 3,
        packages: { '': { name: 'fixture-desktop', version: '0.1.0' } }
      }, null, 2)}\n`,
      'utf8'
    );

    await expect(generateThirdPartyNotices(root)).rejects.toThrow(/desktop\/node_modules is missing/i);
    await expect(checkThirdPartyNotices(root)).rejects.toThrow(/desktop\/node_modules is missing/i);
  });

  it('prefers lockfile-resolved versions over devDependencies range prefixes', async () => {
    const { generateThirdPartyNotices } = (await import(noticesUrl)) as NoticesModule;
    const root = await mkdtemp(join(tmpdir(), 'sc-notices-lock-ver-'));
    onTestFinished(() => rm(root, { recursive: true, force: true }));

    const desktop = join(root, 'desktop');
    await mkdir(join(desktop, 'node_modules'), { recursive: true });
    await writeFile(
      join(desktop, 'package.json'),
      `${JSON.stringify({
        name: 'fixture-desktop',
        version: '0.1.0',
        devDependencies: {
          electron: '^44.0.0',
          'node-addon-api': '^8.0.0',
          'electron-builder': '~26.0.0'
        }
      }, null, 2)}\n`,
      'utf8'
    );
    await writeFile(
      join(desktop, 'package-lock.json'),
      `${JSON.stringify({
        name: 'fixture-desktop',
        version: '0.1.0',
        lockfileVersion: 3,
        packages: {
          '': { name: 'fixture-desktop', version: '0.1.0' },
          'node_modules/electron': { version: '45.2.1', dev: true },
          'node_modules/node-addon-api': { version: '8.9.4', dev: true },
          'node_modules/electron-builder': { version: '26.18.3', dev: true }
        }
      }, null, 2)}\n`,
      'utf8'
    );

    const rendered = await generateThirdPartyNotices(root);
    expect(rendered).toContain('Electron 45.2.1 includes Chromium');
    expect(rendered).toContain('Electron 45.2.1\n---------------');
    expect(rendered).toContain('node-addon-api 8.9.4 — native headers / packaging code');
    expect(rendered).toContain('electron-builder 26.18.3 — native headers / packaging code');
    expect(rendered).not.toContain('44.0.0');
    expect(rendered).not.toContain('8.0.0');
    expect(rendered).not.toContain('26.0.0');
  });

  it('matches the repository THIRD_PARTY_NOTICES.txt byte-for-byte', async () => {
    const { checkThirdPartyNotices } = (await import(noticesUrl)) as NoticesModule;
    const result = await checkThirdPartyNotices(repoRoot);
    expect(result.ok).toBe(true);
  });
});

describe('Linux ASAR archive verification', () => {
  const script = '<script type="module" src="./assets/panel.js"></script>';
  const stylesheet = '<link rel="stylesheet" href="./assets/panel.css">';
  const markup = script + stylesheet;
  const productionFiles = [
    'package.json',
    'node_modules/fixture/package.json',
    'out/main/index.js',
    'out/preload/index.cjs',
    'out/renderer/index.html',
    'out/renderer/assets/panel.js',
    'out/renderer/assets/panel.css'
  ];

  test.each([
    { name: 'production bundles', status: 0 },
    { name: 'leftover preview build', extra: 'out/preview/index.html', status: 1 },
    { name: 'unexpected root file', extra: 'extra.txt', status: 1 },
    { name: 'missing renderer stylesheet', html: script, status: 1 },
    { name: 'missing renderer script', html: stylesheet, status: 1 },
    { name: 'empty script asset', empty: 'out/renderer/assets/panel.js', status: 1 }
  ])('checks Linux archive with $name', async ({ extra, html, empty, status }) => {
    const root = await mkdtemp(join(tmpdir(), 'sc-linux-asar-test-'));
    onTestFinished(() => rm(root, { recursive: true, force: true }));
    const source = join(root, 'app');
    const archive = join(root, 'app.asar');
    for (const file of extra ? [...productionFiles, extra] : productionFiles) {
      const path = join(source, file);
      await mkdir(dirname(path), { recursive: true });
      const contents = file === 'out/renderer/index.html' ? html ?? markup : 'fixture';
      await writeFile(path, file === empty ? '' : contents);
    }
    await createPackage(source, archive);
    const check = spawnSync(process.execPath, [linuxAsarVerifier, archive], { encoding: 'utf8' });
    if (check.error) throw check.error;
    expect(check.status, check.stderr).toBe(status);
  });
});

describe('provider-models.json catalog', () => {
  it('covers every ApiProvider in PROVIDERS with non-empty unique model IDs', () => {
    expect(Object.keys(providerModelsJson).sort()).toEqual([...PROVIDERS].sort());
    expect(PROVIDER_MODELS).toEqual(providerModelsJson);

    for (const provider of PROVIDERS) {
      const models = providerModelsJson[provider];
      expect(Array.isArray(models)).toBe(true);
      expect(models.length).toBeGreaterThan(0);
      expect(new Set(models).size).toBe(models.length);
      for (const modelId of models) {
        expect(typeof modelId).toBe('string');
        expect(modelId.trim()).toBe(modelId);
        expect(modelId).toMatch(/^[a-z0-9][a-z0-9./:_-]*$/i);
      }
      const selection = defaultModels(provider);
      expect(selection.AnswerModel).toBe(models[0]);
      expect(selection.VisionModel).toBe(models[0]);
    }
  });
});

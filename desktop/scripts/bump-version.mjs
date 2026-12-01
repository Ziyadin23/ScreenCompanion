import { realpathSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const CANDIDATE_ROW_LABEL = 'Local candidate source';
const PUBLISHING_PREFIX = 'The current source version is ';
const STATUS_PREFIX = 'Application source is ';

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

async function readOptionalText(filePath, displayPath) {
  try {
    return { content: await readFile(filePath, 'utf8'), error: null };
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') {
      return { content: null, error: `${displayPath} is missing.` };
    }
    throw error;
  }
}

async function readOptionalJson(filePath, displayPath) {
  const file = await readOptionalText(filePath, displayPath);
  if (file.error) {
    return { value: null, error: file.error };
  }
  try {
    const parsed = JSON.parse(file.content);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { value: null, error: `${displayPath} must contain a JSON object.` };
    }
    return { value: parsed, error: null };
  } catch {
    return { value: null, error: `${displayPath} is not valid JSON.` };
  }
}

function findCandidateSourceRow(readmeContent) {
  const matches = [];
  for (const row of readmeContent.matchAll(/^[^\r\n]*\|[^\r\n]*$/gm)) {
    const line = row[0];
    const trimmed = line.trimStart();
    const hasLeadingPipe = trimmed.startsWith('|');
    const firstPipe = line.indexOf('|');
    const secondPipe = hasLeadingPipe ? line.indexOf('|', firstPipe + 1) : firstPipe;
    const labelStart = hasLeadingPipe ? firstPipe + 1 : 0;
    const labelEnd = secondPipe === -1 ? line.length : secondPipe;
    const label = line.slice(labelStart, labelEnd).trim();
    if (label !== CANDIDATE_ROW_LABEL) continue;
    if (hasLeadingPipe && secondPipe === -1) {
      matches.push({ malformed: true });
      continue;
    }
    const versionCellStart = secondPipe + 1;
    const nextPipe = line.indexOf('|', versionCellStart);
    const versionCellEnd = nextPipe === -1 ? line.length : nextPipe;
    const versionCell = line.slice(versionCellStart, versionCellEnd);
    matches.push({
      malformed: false,
      lineStart: row.index,
      versionCellStart,
      versionCellEnd,
      versionCell
    });
  }
  if (matches.length === 0) {
    return { error: `README.md is missing a "${CANDIDATE_ROW_LABEL}" table row.` };
  }
  if (matches.length > 1) {
    return { error: `README.md contains multiple "${CANDIDATE_ROW_LABEL}" table rows.` };
  }
  const match = matches[0];
  if (match.malformed) {
    return { error: `README.md "${CANDIDATE_ROW_LABEL}" version cell must have the format **<version>**.` };
  }
  const cellMatch = /^\*\*([^*]+)\*\*$/.exec(match.versionCell.trim());
  if (!cellMatch) {
    return { error: `README.md "${CANDIDATE_ROW_LABEL}" version cell must have the format **<version>**.` };
  }
  const rawToken = cellMatch[0];
  const tokenOffset = match.versionCell.indexOf(rawToken);
  return {
    version: cellMatch[1],
    start: match.lineStart + match.versionCellStart + tokenOffset,
    end: match.lineStart + match.versionCellStart + tokenOffset + rawToken.length
  };
}

function findSentenceVersionRecord(content, displayPath, prefix) {
  const indices = [];
  let cursor = 0;
  while (true) {
    const found = content.indexOf(prefix, cursor);
    if (found === -1) break;
    indices.push(found);
    cursor = found + prefix.length;
  }
  if (indices.length === 0) {
    return { error: `${displayPath} is missing the "${prefix}**<version>**." version record.` };
  }
  if (indices.length > 1) {
    return { error: `${displayPath} contains multiple "${prefix}..." version records.` };
  }
  const start = indices[0] + prefix.length;
  const match = /^\*\*([^*\r\n]+)\*\*\./.exec(content.slice(start));
  if (!match) {
    return { error: `${displayPath} version record must have the format "${prefix}**<version>**.".` };
  }
  const rawToken = `**${match[1]}**`;
  return {
    version: match[1],
    start,
    end: start + rawToken.length
  };
}

async function inspectVersionSync(repoRoot) {
  const paths = {
    pkg: join(repoRoot, 'desktop', 'package.json'),
    lock: join(repoRoot, 'desktop', 'package-lock.json'),
    readme: join(repoRoot, 'README.md'),
    publishing: join(repoRoot, 'docs', 'PUBLISHING.md'),
    status: join(repoRoot, 'docs', 'STATUS.md')
  };

  const pkgRead = await readOptionalJson(paths.pkg, 'desktop/package.json');
  const lockRead = await readOptionalJson(paths.lock, 'desktop/package-lock.json');
  const readmeRead = await readOptionalText(paths.readme, 'README.md');
  const publishingRead = await readOptionalText(paths.publishing, 'docs/PUBLISHING.md');
  const statusRead = await readOptionalText(paths.status, 'docs/STATUS.md');

  const pkg = pkgRead.value;
  const lock = lockRead.value;
  const packageJson = pkg && typeof pkg.version === 'string' ? pkg.version : '';
  const packageLock = lock && typeof lock.version === 'string' ? lock.version : '';
  const packageLockRoot =
    lock && typeof lock.packages?.['']?.version === 'string' ? lock.packages[''].version : null;

  const errors = [];
  if (pkgRead.error) {
    errors.push(pkgRead.error);
  } else if (!SEMVER_PATTERN.test(packageJson)) {
    errors.push(`desktop/package.json version "${packageJson}" is not a valid semver version.`);
  }

  if (lockRead.error) {
    errors.push(lockRead.error);
  } else {
    if (packageLock !== packageJson) {
      errors.push(
        `desktop/package-lock.json root version (${packageLock || '<missing>'}) does not match desktop/package.json (${packageJson}).`
      );
    }
    if (packageLockRoot !== packageJson) {
      errors.push(
        `desktop/package-lock.json packages[""].version (${packageLockRoot ?? '<missing>'}) does not match desktop/package.json (${packageJson}).`
      );
    }
  }

  const readmeRow = readmeRead.error ? { error: readmeRead.error } : findCandidateSourceRow(readmeRead.content);
  if (readmeRow.error) {
    errors.push(readmeRow.error);
  } else if (readmeRow.version !== packageJson) {
    errors.push(
      `README.md "${CANDIDATE_ROW_LABEL}" version (${readmeRow.version}) does not match desktop/package.json (${packageJson}).`
    );
  }

  const publishingRecord = publishingRead.error
    ? { error: publishingRead.error }
    : findSentenceVersionRecord(publishingRead.content, 'docs/PUBLISHING.md', PUBLISHING_PREFIX);
  if (publishingRecord.error) {
    errors.push(publishingRecord.error);
  } else if (publishingRecord.version !== packageJson) {
    errors.push(
      `docs/PUBLISHING.md current source version (${publishingRecord.version}) does not match desktop/package.json (${packageJson}).`
    );
  }

  const statusRecord = statusRead.error
    ? { error: statusRead.error }
    : findSentenceVersionRecord(statusRead.content, 'docs/STATUS.md', STATUS_PREFIX);
  if (statusRecord.error) {
    errors.push(statusRecord.error);
  } else if (statusRecord.version !== packageJson) {
    errors.push(
      `docs/STATUS.md application source version (${statusRecord.version}) does not match desktop/package.json (${packageJson}).`
    );
  }

  return {
    paths,
    pkg,
    lock,
    readme: readmeRead.content,
    publishing: publishingRead.content,
    status: statusRead.content,
    readmeRow,
    publishingRecord,
    statusRecord,
    result: {
      ok: errors.length === 0,
      version: packageJson,
      versions: {
        packageJson,
        packageLock,
        packageLockRoot,
        readme: readmeRow.error ? null : readmeRow.version,
        publishing: publishingRecord.error ? null : publishingRecord.version,
        status: statusRecord.error ? null : statusRecord.version
      },
      errors
    }
  };
}

export async function checkVersionSync(repoRoot) {
  const state = await inspectVersionSync(repoRoot);
  return state.result;
}

export async function bumpVersionInTree(repoRoot, nextVersion) {
  if (typeof nextVersion !== 'string' || !SEMVER_PATTERN.test(nextVersion)) {
    throw new Error(`Invalid semver version "${nextVersion}". Expected format: X.Y.Z or X.Y.Z-prerelease.`);
  }

  const state = await inspectVersionSync(repoRoot);
  if (!state.result.ok) {
    throw new Error(
      `Version records are not in sync before bump:\n${state.result.errors.map((error) => `  - ${error}`).join('\n')}`
    );
  }

  const previousVersion = state.result.version;
  state.pkg.version = nextVersion;
  state.lock.version = nextVersion;
  state.lock.packages[''].version = nextVersion;

  const nextReadme =
    `${state.readme.slice(0, state.readmeRow.start)}**${nextVersion}**${state.readme.slice(state.readmeRow.end)}`;
  const nextPublishing =
    `${state.publishing.slice(0, state.publishingRecord.start)}**${nextVersion}**${state.publishing.slice(state.publishingRecord.end)}`;
  const nextStatus =
    `${state.status.slice(0, state.statusRecord.start)}**${nextVersion}**${state.status.slice(state.statusRecord.end)}`;

  await writeFile(state.paths.pkg, `${JSON.stringify(state.pkg, null, 2)}\n`, 'utf8');
  await writeFile(state.paths.lock, `${JSON.stringify(state.lock, null, 2)}\n`, 'utf8');
  await writeFile(state.paths.readme, nextReadme, 'utf8');
  await writeFile(state.paths.publishing, nextPublishing, 'utf8');
  await writeFile(state.paths.status, nextStatus, 'utf8');

  return {
    previousVersion,
    nextVersion,
    updatedFiles: [
      'desktop/package.json',
      'desktop/package-lock.json',
      'README.md',
      'docs/PUBLISHING.md',
      'docs/STATUS.md'
    ]
  };
}

async function runCli(argv) {
  const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
  const args = argv.slice(2);
  if (args.length !== 1 || args[0] === '--help' || args[0] === '-h') {
    console.error('Usage:\n  node scripts/bump-version.mjs --check\n  node scripts/bump-version.mjs <next-version>');
    process.exitCode = args.length === 1 && (args[0] === '--help' || args[0] === '-h') ? 0 : 1;
    return;
  }

  if (args[0] === '--check') {
    const result = await checkVersionSync(repoRoot);
    if (!result.ok) {
      console.error('Version check failed:');
      for (const error of result.errors) console.error(`  - ${error}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Version check passed (${result.version}).`);
    return;
  }

  try {
    const updated = await bumpVersionInTree(repoRoot, args[0]);
    console.log(`Updated version from ${updated.previousVersion} to ${updated.nextVersion}:`);
    for (const file of updated.updatedFiles) console.log(`  - ${file}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (isDirectExecution(import.meta.url)) {
  await runCli(process.argv);
}

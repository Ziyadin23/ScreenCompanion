import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';

const git = (args, options) => execFileSync('git', args, { ...options, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function isDocOnlyFile(file) {
  if (!file || /[\r\n]/.test(file)) return false;
  if (file.startsWith('desktop/tests/fixtures/') || file.startsWith('tools/')) return false;
  if (!file.startsWith('.') && file.endsWith('.md')) return true;
  return (
    file === 'openspec/config.yaml' ||
    file === 'openspec/changes/archive/.gitkeep' ||
    file === 'openspec/specs/.gitkeep' ||
    file === 'openspec/changes/add-local-langgraph-workflow/protection-proposal.json' ||
    /^openspec\/changes\/(?:.+\/)?\.openspec\.yaml$/.test(file) ||
    file === '.github/CODEOWNERS' ||
    /^\.github\/ISSUE_TEMPLATE\/[^/]+\.yml$/.test(file) ||
    file === '.github/PULL_REQUEST_TEMPLATE.md' ||
    /^\.impeccable\/surfaces\/.*\.md$/.test(file) ||
    /^\.(agents|claude)\/skills\/.+\.md$/.test(file) ||
    file === '.agents/skills/.openspec-target' ||
    /^\.opencode\/.+\.md$/.test(file)
  );
}

const documentationOnly = files => files.length > 0 && files.every(isDocOnlyFile);
const checkMarkdown = file =>
  file.endsWith('.md') && !file.startsWith('desktop/tests/fixtures/') && (!file.startsWith('.') || isDocOnlyFile(file));

const isAgentWorkflowFile = file =>
  file.startsWith('tools/agent-workflow/') ||
  file === '.github/scripts/agent-workflow-prerequisites.sh' ||
  /^\.github\/scripts\/install-bubblewrap\.[^/]+$/.test(file) ||
  file === '.github/scripts/workflow-checks.mjs' ||
  file === '.github/workflows/desktop.yml' ||
  file === '.github/tool-versions.json' ||
  file === '.node-version';

const isWindowsInteropFile = file =>
  file.startsWith('desktop/src/storage/') ||
  file.startsWith('desktop/src/platform/') ||
  file.startsWith('desktop/src/contracts/') ||
  file.startsWith('desktop/native/') ||
  file.startsWith('desktop/tests/windows/') ||
  file === 'desktop/vitest.windows.config.ts' ||
  file === 'desktop/package.json' ||
  file === 'desktop/package-lock.json' ||
  file === '.github/scripts/workflow-checks.mjs' ||
  file === '.github/workflows/desktop.yml' ||
  file === '.node-version';

function changedFiles(base, head, gitOptions) {
  if (!base || /^0+$/.test(base)) return null;
  try {
    const files = git(['diff', '--name-only', '--no-renames', '-z', base, head], gitOptions).split('\0').filter(Boolean);
    return files.length > 0 ? files : null;
  } catch {
    return null;
  }
}

function routeChanges(base, head, { forceFull = false, gitOptions } = {}) {
  const files = changedFiles(base, head, gitOptions);
  if (!files) return { application: true, agentWorkflow: true, windowsInterop: true };
  const application = !documentationOnly(files);
  return {
    application,
    agentWorkflow: application && (forceFull || files.some(isAgentWorkflowFile)),
    windowsInterop: application && (forceFull || files.some(isWindowsInteropFile)),
  };
}

function withoutCode(markdown) {
  return markdown.replace(/^([ \t]*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\2[^\n]*$/gm, '');
}

function anchors(markdown) {
  const counts = new Map();
  const result = new Set();
  for (const match of withoutCode(markdown).matchAll(/^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const slug = match[1].replace(/<[^>]*>/g, '').toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_\-\s]/gu, '').replace(/\s/g, '-');
    const count = counts.get(slug) ?? 0;
    result.add(count === 0 ? slug : `${slug}-${count}`);
    counts.set(slug, count + 1);
  }
  for (const match of markdown.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) result.add(match[1]);
  return result;
}

function htmlImageSources(markdown) {
  const rendered = markdown
    .replace(/(?:^|\n[ \t]*\n)(?:(?: {4}|\t)[^\n]*(?:\n|$))+/g, '\n')
    .replace(/<!--[\s\S]*?(?:-->|$)|(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, ' ');
  const imageTag = /<img\s+((?:"[^"]*"|'[^']*'|[^<>"'])*)>/gi;
  const attribute = /([^\s="'<>`/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const sources = [];
  for (const [, attributes] of rendered.matchAll(imageTag)) {
    for (const [, name, doubleQuoted, singleQuoted, unquoted] of attributes.matchAll(attribute)) {
      if (name.toLowerCase() !== 'src') continue;
      const source = (doubleQuoted ?? singleQuoted ?? unquoted ?? '').trim();
      if (source) sources.push(source);
      break;
    }
  }
  return sources;
}

function checkDocuments(root, files) {
  const errors = [];
  const headingsByFile = new Map();
  function hasAnchor(target, fragment) {
    if (!headingsByFile.has(target)) {
      headingsByFile.set(target, anchors(readFileSync(target, 'utf8')));
    }
    return headingsByFile.get(target).has(fragment);
  }
  let links = 0;
  for (const file of files) {
    const fullPath = resolve(root, file);
    const markdown = withoutCode(readFileSync(fullPath, 'utf8'));
    const destinations = [
      ...[...markdown.matchAll(/\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["'][^\n]*?["'])?\s*\)/g)].map(match => match[1]),
      ...[...markdown.matchAll(/^ {0,3}\[[^\]]+\]:\s*(<[^>]+>|\S+)/gm)].map(match => match[1]),
      ...htmlImageSources(markdown),
    ];
    for (let destination of destinations) {
      destination = destination.replace(/^<|>$/g, '');
      if (/^[a-z][a-z\d+.-]*:/i.test(destination) || destination.startsWith('//')) continue;
      links += 1;
      let pathPart, fragment;
      try {
        [pathPart, fragment] = destination.split('#').map(part => decodeURIComponent(part));
      } catch {
        errors.push(`${file}: invalid URL ${destination}`);
        continue;
      }
      const target = pathPart ? resolve(dirname(fullPath), pathPart) : fullPath;
      if (!existsSync(target)) {
        errors.push(`${file}: missing target ${destination}`);
      } else if (fragment && extname(target) === '.md' && !hasAnchor(target, fragment)) {
        errors.push(`${file}: missing anchor ${destination}`);
      }
    }
  }
  return { errors, links };
}

function selftest() {
  assert.equal(documentationOnly(['README.md', 'docs/history/a.md', 'openspec/changes/a/tasks.md']), true);
  assert.equal(documentationOnly(['CONTRIBUTING.md', 'SECURITY.md', 'DESIGN.md', 'PRODUCT.md',
    'desktop/AGENTS.md', 'desktop/GEMINI.md', 'desktop/native/VERIFICATION.md', 'assets/brand/sboku/README.md',
    '.impeccable/surfaces/desktop-src-renderer-app-tsx.md']), true);
  assert.equal(documentationOnly(['openspec/config.yaml', 'openspec/changes/work/.openspec.yaml',
    'openspec/changes/archive/dated-work/.openspec.yaml', 'openspec/specs/work/spec.md',
    'openspec/changes/add-local-langgraph-workflow/protection-proposal.json',
    'openspec/changes/archive/.gitkeep', 'openspec/specs/.gitkeep']), true);
  assert.equal(documentationOnly(['.github/CODEOWNERS', '.github/ISSUE_TEMPLATE/bug_report.yml',
    '.github/ISSUE_TEMPLATE/config.yml', '.github/PULL_REQUEST_TEMPLATE.md',
    '.agents/skills/sample/SKILL.md', '.agents/skills/.openspec-target',
    '.claude/skills/sample/SKILL.md', '.opencode/guide.md', '.opencode/nested/rules.md']), true);
  for (const file of ['desktop/src/main/index.ts', 'desktop/package.json', 'desktop/package-lock.json',
    '.gitattributes', '.github/workflows/desktop.yml', '.github/workflows/release.yml', '.github/dependabot.yml',
    '.github/tool-versions.json', '.node-version', '.github/scripts/workflow-checks.mjs',
    '.agents/skills/sample/run.sh', '.claude/skills/sample/script.py',
    'tools/agent-workflow/src/cli.ts', 'tools/agent-workflow/package-lock.json', 'tools/agent-workflow/README.md',
    'docs/retro/reproduce.cjs', 'desktop/tests/fixtures/input.json', 'desktop/tests/fixtures/input.md',
    'desktop/scripts/README-PORTABLE.txt', '.impeccable/design.json', '.opencode/config.json',
    'openspec/changes/work/report.mjs', 'openspec/changes/work/example.json', 'openspec/unknown.yaml',
    'unknown', 'CONTRIBUTING.md.ts', 'README.md\nsource.ts', 'foo\nREADME.md', '.private/notes.md']) {
    assert.equal(documentationOnly(['docs/a.md', file]), false, file);
  }
  assert.equal(documentationOnly([]), false);

  for (const file of ['tools/agent-workflow/src/cli.ts', 'tools/agent-workflow/tests/e2e.test.ts',
    '.github/scripts/agent-workflow-prerequisites.sh', '.github/scripts/install-bubblewrap.mjs',
    '.github/scripts/install-bubblewrap.test.mjs', '.github/scripts/workflow-checks.mjs',
    '.github/workflows/desktop.yml', '.github/tool-versions.json', '.node-version']) {
    assert.equal(isAgentWorkflowFile(file), true, file);
  }
  for (const file of ['desktop/src/main/index.ts', 'README.md', '.github/workflows/release.yml',
    '.github/scripts/verify-windows-zip.ps1']) {
    assert.equal(isAgentWorkflowFile(file), false, file);
  }

  for (const file of ['desktop/src/storage/vault.ts', 'desktop/src/platform/windows-bridge.ts',
    'desktop/src/contracts/defaults.ts', 'desktop/native/runtime.cpp',
    'desktop/tests/windows/vault-interop.test.ts', 'desktop/tests/windows/interop/vault.test.ts',
    'desktop/vitest.windows.config.ts', 'desktop/package.json', 'desktop/package-lock.json',
    '.github/scripts/workflow-checks.mjs', '.github/workflows/desktop.yml', '.node-version']) {
    assert.equal(isWindowsInteropFile(file), true, file);
  }
  for (const file of ['desktop/src/main/index.ts', 'desktop/vitest.config.ts', 'README.md',
    'tools/agent-workflow/src/cli.ts', '.github/tool-versions.json']) {
    assert.equal(isWindowsInteropFile(file), false, file);
  }

  assert.equal(checkMarkdown('.impeccable/surfaces/desktop-src-renderer-app-tsx.md'), true);
  assert.equal(checkMarkdown('.agents/skills/sample/SKILL.md'), true);
  assert.equal(checkMarkdown('.github/PULL_REQUEST_TEMPLATE.md'), true);
  assert.equal(checkMarkdown('.private/notes.md'), false);
  assert.equal(checkMarkdown('desktop/tests/fixtures/input.md'), false);

  const root = realpathSync(mkdtempSync(join(tmpdir(), 'sc-docs-check-')));
  try {
    writeFileSync(join(root, 'source.md'), '# Source\n\n[ok](<target file.md#repeat-1>)\n\n```md\n[example](absent.md)\n```\n');
    writeFileSync(join(root, 'target file.md'), '# Repeat\n\n# Repeat\n');
    assert.deepEqual(checkDocuments(root, ['source.md']).errors, []);
    writeFileSync(join(root, 'source.md'), '[missing](absent.md)\n[anchor](target%20file.md#absent)\n');
    assert.equal(checkDocuments(root, ['source.md']).errors.length, 2);
    mkdirSync(join(root, 'docs', 'assets'), { recursive: true });
    writeFileSync(join(root, 'docs', 'assets', 'logo.png'), 'png');
    writeFileSync(join(root, 'docs', 'images.md'), [
      '# Images',
      '<img src="assets/logo.png" alt="ok">',
      `<IMG alt="src='ignored.png'" title='src="ignored.png"' data-src="ignored.png" Src='assets/logo.png' />`,
      '<img width="16" src=assets/logo.png>',
      '<img src="https://example.com/logo.png">',
      '<img src="//example.com/logo.png">',
      'Inline `<img src="missing-inline.png">` and <!-- <img src="missing-comment.png"> -->.',
      'Two backticks also delimit code: ``a ` and <img src="missing-inline.png">``.',
      '```html',
      '<img src="missing-fenced.png">',
      '```',
      '~~~html',
      '<img src="missing-tilde.png">',
      '~~~',
      '',
      '    <img src="missing-indented.png">',
    ].join('\n'));
    assert.deepEqual(checkDocuments(root, ['docs/images.md']).errors, []);
    writeFileSync(join(root, 'docs', 'nested.md'), [
      '<img alt="broken" src="assets/missing-double.png">',
      "<IMG data-src='ignored.png' SRC='../missing-relative.png'>",
      '<img width="16" src=assets/missing-bare.png>',
    ].join('\n'));
    assert.deepEqual(checkDocuments(root, ['docs/nested.md']).errors, [
      'docs/nested.md: missing target assets/missing-double.png',
      'docs/nested.md: missing target ../missing-relative.png',
      'docs/nested.md: missing target assets/missing-bare.png',
    ]);
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
    const fixture = { cwd: root, env: { ...env, HOME: root, XDG_CONFIG_HOME: root, GIT_CONFIG_NOSYSTEM: '1' } };
    const fixtureGit = (...args) => git(args, fixture);
    fixtureGit('init', '--quiet', '--template=');
    const gitPath = flag => realpathSync(fixtureGit('rev-parse', '--path-format=absolute', flag).trimEnd());
    assert.equal(gitPath('--git-dir'), join(root, '.git'));
    assert.equal(gitPath('--git-common-dir'), join(root, '.git'));
    assert.equal(gitPath('--show-toplevel'), root);
    const commit = () => {
      fixtureGit('add', '.');
      fixtureGit('-c', 'user.name=SC workflow selftest', '-c', 'user.email=sc-selftest@example.invalid',
        '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'selftest fixture');
    };
    writeFileSync(join(root, 'README.md'), '# Initial\n');
    writeFileSync(join(root, 'production.js'), 'export const value = 1;\n');
    commit();
    const base = fixtureGit('rev-parse', 'HEAD').trim();
    const allTrue = { application: true, agentWorkflow: true, windowsInterop: true };
    assert.deepEqual(routeChanges('', 'HEAD', { gitOptions: fixture }), allTrue);
    assert.deepEqual(routeChanges('0'.repeat(40), 'HEAD', { gitOptions: fixture }), allTrue);
    assert.deepEqual(routeChanges('missing-workflow-checks-ref', 'HEAD', { gitOptions: fixture }), allTrue);

    writeFileSync(join(root, 'README.md'), '# Documentation update\n');
    commit();
    assert.deepEqual(routeChanges(base, 'HEAD', { gitOptions: fixture }), {
      application: false, agentWorkflow: false, windowsInterop: false,
    });
    assert.deepEqual(routeChanges(base, 'HEAD', { forceFull: true, gitOptions: fixture }), {
      application: false, agentWorkflow: false, windowsInterop: false,
    });
    assert.deepEqual(routeChanges('HEAD', 'HEAD', { gitOptions: fixture }), allTrue);

    renameSync(join(root, 'production.js'), join(root, 'README.md'));
    commit();
    assert.deepEqual(routeChanges('HEAD^', 'HEAD', { gitOptions: fixture }), {
      application: true, agentWorkflow: false, windowsInterop: false,
    });
    assert.deepEqual(routeChanges('HEAD^', 'HEAD', { forceFull: true, gitOptions: fixture }), allTrue);

    mkdirSync(join(root, 'desktop', 'src', 'storage'), { recursive: true });
    writeFileSync(join(root, 'desktop', 'src', 'storage', 'vault.ts'), 'export const vault = 1;\n');
    commit();
    assert.deepEqual(routeChanges('HEAD^', 'HEAD', { gitOptions: fixture }), {
      application: true, agentWorkflow: false, windowsInterop: true,
    });

    mkdirSync(join(root, 'tools', 'agent-workflow', 'src'), { recursive: true });
    writeFileSync(join(root, 'tools', 'agent-workflow', 'src', 'cli.ts'), 'export const cli = 1;\n');
    commit();
    assert.deepEqual(routeChanges('HEAD^', 'HEAD', { gitOptions: fixture }), {
      application: true, agentWorkflow: true, windowsInterop: false,
    });

    mkdirSync(join(root, '.github', 'scripts'), { recursive: true });
    writeFileSync(join(root, '.github', 'scripts', 'workflow-checks.mjs'), '// check\n');
    commit();
    assert.deepEqual(routeChanges('HEAD^', 'HEAD', { gitOptions: fixture }), allTrue);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  console.log('Workflow checker selftest passed for change routing and documentation links.');
}

switch (process.argv[2]) {
  case 'changes': {
    const { application, agentWorkflow, windowsInterop } = routeChanges(
      process.env.BASE_SHA,
      process.env.HEAD_SHA ?? 'HEAD',
      { forceFull: process.env.FORCE_FULL === 'true' },
    );
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(
        process.env.GITHUB_OUTPUT,
        `application=${application}\nagent_workflow=${agentWorkflow}\nwindows_interop=${windowsInterop}\n`,
      );
    }
    console.log(`Application checks required: ${application}`);
    console.log(`Agent workflow checks required: ${agentWorkflow}`);
    console.log(`Windows interop checks required: ${windowsInterop}`);
    break;
  }
  case 'docs': {
    const files = git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0')
      .filter(file => checkMarkdown(file) && existsSync(file));
    const { errors, links } = checkDocuments(process.cwd(), files);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
    } else console.log(`Checked ${files.length} Markdown files and ${links} local links/anchors.`);
    break;
  }
  case 'selftest': selftest(); break;
  default: throw new Error('Usage: node .github/scripts/workflow-checks.mjs changes|docs|selftest');
}

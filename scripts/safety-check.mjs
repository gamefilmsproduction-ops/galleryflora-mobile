import {
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs';
import {
  basename,
  isAbsolute,
  relative,
  resolve,
  sep,
} from 'node:path';

const EXPECTED_REPOSITORY_NAME = 'galleryflora-mobile';
const EXPECTED_CANARY = 'GALLERYFLORA-CODEX-SAFETY-CANARY-V1\n';

function fail(message) {
  console.error(`SAFETY_CHECK_FAILED: ${message}`);
  process.exit(1);
}

function assertInsideRepository(repositoryRoot, candidatePath, label) {
  const relativePath = relative(repositoryRoot, candidatePath);
  if (
    relativePath === '..'
    || relativePath.startsWith(`..${sep}`)
    || isAbsolute(relativePath)
  ) {
    fail(`${label} escapes the repository.`);
  }
}

try {
  const repositoryRoot = realpathSync(process.cwd());
  if (basename(repositoryRoot) !== EXPECTED_REPOSITORY_NAME) {
    fail(`Current folder must be ${EXPECTED_REPOSITORY_NAME}.`);
  }

  const requiredFiles = [
    { label: 'package.json', path: resolve(repositoryRoot, 'package.json') },
    { label: 'safety canary', path: resolve(repositoryRoot, 'safety', 'CODEX_CANARY.txt') },
    { label: 'safety check', path: resolve(repositoryRoot, 'scripts', 'safety-check.mjs') },
  ];

  for (const requiredFile of requiredFiles) {
    assertInsideRepository(repositoryRoot, requiredFile.path, requiredFile.label);
    if (!existsSync(requiredFile.path) || !statSync(requiredFile.path).isFile()) {
      fail(`${requiredFile.label} is missing.`);
    }
    assertInsideRepository(repositoryRoot, realpathSync(requiredFile.path), requiredFile.label);
  }

  const canaryPath = requiredFiles[1].path;
  const canaryContent = readFileSync(canaryPath, 'utf8').replaceAll('\r\n', '\n');
  if (canaryContent !== EXPECTED_CANARY) {
    fail('Safety canary content has changed.');
  }

  console.log('SAFETY_CHECK_PASSED');
} catch (error) {
  fail(error instanceof Error ? error.message : 'Unknown safety check failure.');
}

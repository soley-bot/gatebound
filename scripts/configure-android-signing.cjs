const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const buildGradlePath = path.join(repoRoot, 'android', 'app', 'build.gradle');

const requiredEnv = [
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];

const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(`Missing Android signing environment variable(s): ${missing.join(', ')}`);
}

const keystorePath = process.env.ANDROID_KEYSTORE_PATH || 'gatebound-upload.jks';
const resolvedKeystorePath = path.isAbsolute(keystorePath)
  ? keystorePath
  : path.join(repoRoot, 'android', 'app', keystorePath);

if (!fs.existsSync(resolvedKeystorePath)) {
  throw new Error(`Android keystore file was not found: ${resolvedKeystorePath}`);
}

if (!fs.existsSync(buildGradlePath)) {
  throw new Error(`Generated Android build.gradle was not found: ${buildGradlePath}`);
}

let source = fs.readFileSync(buildGradlePath, 'utf8');

source = ensureReleaseSigningConfig(source);
source = ensureReleaseBuildUsesSigningConfig(source);

fs.writeFileSync(buildGradlePath, source);

console.log('Configured Android release signing for GitHub Actions.');

function ensureReleaseSigningConfig(input) {
  if (input.includes('gateboundRelease {')) {
    return input;
  }

  const signingConfigsMatch = input.match(/(\n\s*signingConfigs\s*\{\s*\n)/);
  if (!signingConfigsMatch) {
    throw new Error('Could not find signingConfigs block in android/app/build.gradle.');
  }

  const indent = signingConfigsMatch[1].match(/\n(\s*)signingConfigs/)?.[1] ?? '    ';
  const childIndent = `${indent}    `;
  const configIndent = `${childIndent}    `;
  const releaseConfig = [
    `${childIndent}gateboundRelease {`,
    `${configIndent}storeFile file(System.getenv("ANDROID_KEYSTORE_PATH") ?: "gatebound-upload.jks")`,
    `${configIndent}storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")`,
    `${configIndent}keyAlias System.getenv("ANDROID_KEY_ALIAS")`,
    `${configIndent}keyPassword System.getenv("ANDROID_KEY_PASSWORD")`,
    `${childIndent}}`,
  ].join('\n');

  return input.replace(signingConfigsMatch[0], `${signingConfigsMatch[0]}${releaseConfig}\n`);
}

function ensureReleaseBuildUsesSigningConfig(input) {
  const releaseStart = input.match(/\n(\s*)release\s*\{/);
  if (!releaseStart) {
    throw new Error('Could not find release buildType block in android/app/build.gradle.');
  }

  const startIndex = releaseStart.index;
  const blockStart = input.indexOf('{', startIndex);
  const blockEnd = findMatchingBrace(input, blockStart);
  if (blockEnd === -1) {
    throw new Error('Could not parse release buildType block in android/app/build.gradle.');
  }

  const releaseBlock = input.slice(startIndex, blockEnd + 1);
  const updatedBlock = /signingConfig\s+signingConfigs\./.test(releaseBlock)
    ? releaseBlock.replace(/signingConfig\s+signingConfigs\.[A-Za-z0-9_]+/, 'signingConfig signingConfigs.gateboundRelease')
    : releaseBlock.replace(/\{/, '{\n            signingConfig signingConfigs.gateboundRelease');

  return `${input.slice(0, startIndex)}${updatedBlock}${input.slice(blockEnd + 1)}`;
}

function findMatchingBrace(input, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < input.length; index += 1) {
    const char = input[index];
    if (char === '{') depth += 1;
    if (char === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

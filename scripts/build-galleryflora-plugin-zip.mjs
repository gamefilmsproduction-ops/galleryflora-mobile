import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const repositoryRoot = path.resolve(import.meta.dirname, '..');
const pluginRoot = path.join(repositoryRoot, 'wordpress-plugins', 'galleryflora-vendor-workflow');
const outputPath = path.join(repositoryRoot, 'wordpress-plugins', 'dist', 'galleryflora-vendor-workflow.zip');
const archiveFiles = [
  ['galleryflora-vendor-workflow/galleryflora-vendor-workflow.php', 'galleryflora-vendor-workflow.php'],
  ['galleryflora-vendor-workflow/readme.txt', 'readme.txt'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-account-service.php', 'includes/class-gfvw-account-service.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-chat-attachment-service.php', 'includes/class-gfvw-chat-attachment-service.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-chat-repository.php', 'includes/class-gfvw-chat-repository.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-chat-schema.php', 'includes/class-gfvw-chat-schema.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-chat-service.php', 'includes/class-gfvw-chat-service.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-order-service.php', 'includes/class-gfvw-order-service.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-product-service.php', 'includes/class-gfvw-product-service.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-response-normalizer.php', 'includes/class-gfvw-response-normalizer.php'],
  ['galleryflora-vendor-workflow/includes/class-gfvw-rest-controller.php', 'includes/class-gfvw-rest-controller.php'],
];
const requiredVersion = '1.6.0';
const requiredSchemaVersion = '1';

function fail(message) {
  throw new Error(`ZIP_BUILD_FAILED: ${message}`);
}

function readSource(relativePath) {
  const sourcePath = path.join(pluginRoot, relativePath);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isFile()) fail(`required file is missing: ${relativePath}`);
  return fs.readFileSync(sourcePath);
}

function validateInputs() {
  if (!fs.existsSync(pluginRoot)) fail(`plugin directory is missing: ${pluginRoot}`);
  const requiredRelativePaths = new Set(archiveFiles.map(([, relativePath]) => relativePath));
  for (const relativePath of requiredRelativePaths) readSource(relativePath);

  const unexpectedPhp = [];
  const visit = (directory, relativeDirectory = '') => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const relativePath = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!['tests', 'docs', 'dist', 'node_modules'].includes(entry.name)) visit(path.join(directory, entry.name), relativePath);
      } else if (entry.name.toLowerCase().endsWith('.php') && !requiredRelativePaths.has(relativePath)) {
        unexpectedPhp.push(relativePath);
      }
    }
  };
  visit(pluginRoot);
  if (unexpectedPhp.length) fail(`unexpected production PHP files: ${unexpectedPhp.join(', ')}`);

  const pluginSource = readSource('galleryflora-vendor-workflow.php').toString('utf8');
  const headerVersion = pluginSource.match(/^\s*\*\s*Version:\s*([^\r\n]+)/m)?.[1]?.trim();
  const versionConstant = pluginSource.match(/define\(\s*['"]GFVW_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\)/)?.[1];
  const schemaConstant = pluginSource.match(/define\(\s*['"]GFVW_CHAT_SCHEMA_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\)/)?.[1];
  if (headerVersion !== requiredVersion) fail(`plugin header version is ${headerVersion ?? 'missing'}, expected ${requiredVersion}`);
  if (versionConstant !== requiredVersion) fail(`GFVW_VERSION is ${versionConstant ?? 'missing'}, expected ${requiredVersion}`);
  if (schemaConstant !== requiredSchemaVersion) fail(`GFVW_CHAT_SCHEMA_VERSION is ${schemaConstant ?? 'missing'}, expected ${requiredSchemaVersion}`);
  return { headerVersion, schemaConstant, versionConstant };
}

const crcTable = new Uint32Array(256);
for (let index = 0; index < crcTable.length; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  crcTable[index] = value >>> 0;
}

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function dosTime() {
  return { date: (1 << 5) | 1, time: 0 };
}

function u16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value, 0);
  return buffer;
}

function u32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value >>> 0, 0);
  return buffer;
}

function localHeader(name, checksum, compressedSize, size, offset) {
  const nameBytes = Buffer.from(name, 'utf8');
  const stamp = dosTime();
  return Buffer.concat([
    u32(0x04034b50), u16(20), u16(0), u16(8), u16(stamp.time), u16(stamp.date), u32(checksum), u32(compressedSize), u32(size), u16(nameBytes.length), u16(0), nameBytes,
  ]);
}

function centralHeader(name, checksum, compressedSize, size, offset) {
  const nameBytes = Buffer.from(name, 'utf8');
  const stamp = dosTime();
  return Buffer.concat([
    u32(0x02014b50), u16(20), u16(20), u16(0), u16(8), u16(stamp.time), u16(stamp.date), u32(checksum), u32(compressedSize), u32(size), u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nameBytes,
  ]);
}

function endOfCentralDirectory(entryCount, centralSize, centralOffset) {
  return Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(entryCount), u16(entryCount), u32(centralSize), u32(centralOffset), u16(0)]);
}

function createArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const compressed = zlib.deflateRawSync(entry.data, { level: 9 });
    const local = localHeader(entry.name, crc32(entry.data), compressed.length, entry.data.length, offset);
    localParts.push(local, compressed);
    centralParts.push(centralHeader(entry.name, crc32(entry.data), compressed.length, entry.data.length, offset));
    offset += local.length + compressed.length;
  }
  const central = Buffer.concat(centralParts);
  return Buffer.concat([...localParts, central, endOfCentralDirectory(entries.length, central.length, offset)]);
}

function readEntries(archive) {
  const entries = [];
  let offset = 0;
  while (offset + 4 <= archive.length && archive.readUInt32LE(offset) === 0x04034b50) {
    const compression = archive.readUInt16LE(offset + 8);
    const compressedSize = archive.readUInt32LE(offset + 18);
    const size = archive.readUInt32LE(offset + 22);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const name = archive.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
    const dataStart = offset + 30 + nameLength + extraLength;
    const compressed = archive.subarray(dataStart, dataStart + compressedSize);
    if (compression !== 8) fail(`unexpected compression method for ${name}`);
    const data = zlib.inflateRawSync(compressed);
    if (data.length !== size) fail(`size mismatch for ${name}`);
    entries.push({ data, name });
    offset = dataStart + compressedSize;
  }
  return entries;
}

function verifyArchive(archive, sourceEntries) {
  const entries = readEntries(archive);
  const names = entries.map((entry) => entry.name);
  if (entries.length !== archiveFiles.length) fail(`archive entry count is ${entries.length}, expected ${archiveFiles.length}`);
  if (entries.filter((entry) => entry.name.toLowerCase().endsWith('.php')).length !== 10) fail('archive PHP entry count is not 10');
  if (names.some((name) => name.includes('\\') || name.startsWith('/') || /^[A-Za-z]:/.test(name) || name.split('/').includes('..'))) fail('archive contains an unsafe entry path');
  if (names.some((name) => name.includes('/tests/') || name.includes('/docs/') || name.includes('/dist/'))) fail('archive contains excluded files');
  const extracted = fs.mkdtempSync(path.join(os.tmpdir(), 'galleryflora-plugin-verify-'));
  try {
    for (const entry of entries) {
      const destination = path.join(extracted, ...entry.name.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, entry.data);
      const source = sourceEntries.get(entry.name);
      if (!source || !source.equals(entry.data)) fail(`archived source mismatch for ${entry.name}`);
    }
  } finally {
    fs.rmSync(extracted, { recursive: true, force: true });
  }
  const sourcePlugin = sourceEntries.get('galleryflora-vendor-workflow/galleryflora-vendor-workflow.php').toString('utf8');
  if (!sourcePlugin.includes(`Version: ${requiredVersion}`) || !sourcePlugin.includes(`'GFVW_VERSION', '${requiredVersion}'`) || !sourcePlugin.includes(`'GFVW_CHAT_SCHEMA_VERSION', '${requiredSchemaVersion}'`)) fail('plugin version markers do not match expected values');
  return names;
}

function build() {
  const versions = validateInputs();
  const sourceEntries = new Map(archiveFiles.map(([name, relativePath]) => [name, readSource(relativePath)]));
  const archive = createArchive([...sourceEntries].map(([name, data]) => ({ data, name })));
  const outputDirectory = path.dirname(outputPath);
  fs.mkdirSync(outputDirectory, { recursive: true });
  const temporaryOutput = `${outputPath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryOutput, archive);
  try {
    verifyArchive(archive, sourceEntries);
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    fs.renameSync(temporaryOutput, outputPath);
  } catch (error) {
    if (fs.existsSync(temporaryOutput)) fs.unlinkSync(temporaryOutput);
    throw error;
  }
  const finalArchive = fs.readFileSync(outputPath);
  const names = verifyArchive(finalArchive, sourceEntries);
  console.log(`ZIP_OUTPUT=${outputPath}`);
  console.log(`ZIP_SIZE_BYTES=${finalArchive.length}`);
  console.log(`ZIP_SHA256=${crypto.createHash('sha256').update(finalArchive).digest('hex').toUpperCase()}`);
  console.log(`ZIP_ENTRY_COUNT=${names.length}`);
  console.log(`ZIP_PHP_COUNT=${names.filter((name) => name.toLowerCase().endsWith('.php')).length}`);
  console.log(`PLUGIN_HEADER_VERSION=${versions.headerVersion}`);
  console.log(`GFVW_VERSION=${versions.versionConstant}`);
  console.log(`GFVW_CHAT_SCHEMA_VERSION=${versions.schemaConstant}`);
  console.log('ZIP_ENTRIES=');
  names.forEach((name) => console.log(name));
  console.log('POSIX_PATH_VALIDATION=passed');
  console.log('SOURCE_MATCH_VALIDATION=passed');
}

try {
  build();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'dist');

const esmPath = path.join(distDir, 'index.js');
const cjsPath = path.join(distDir, 'index.cjs');
const dtsPath = path.join(distDir, 'index.d.ts');
const dctsPath = path.join(distDir, 'index.d.cts');

const require = createRequire(import.meta.url);

const EXPECTED_STORE_KEYS = ['RhinoProvider', 'useRhinoState', 'useRhinoValue', 'useSetRhinoState'];

function assertFileExists(filePath, label) {
  assert.ok(
    fs.existsSync(filePath),
    `Missing ${label}: ${filePath}. Run "npm run build" before "npm run test:pkg".`,
  );
}

function assertStoreShape(createRhinoStore, label) {
  const store = createRhinoStore({ count: 0 });
  assert.equal(typeof store, 'object', `${label}: store must be an object`);
  assert.ok(store !== null, `${label}: store must not be null`);

  for (const key of EXPECTED_STORE_KEYS) {
    assert.equal(typeof store[key], 'function', `${label}: store.${key} must be a function`);
  }

  assert.equal(
    store.RhinoProvider.displayName,
    'RhinoProvider',
    `${label}: store.RhinoProvider.displayName must be "RhinoProvider"`,
  );
}

function assertNoRelativeImports(filePath, label) {
  const source = fs.readFileSync(filePath, 'utf8');
  const relativeImportPattern = /\bfrom\s*["']\.{1,2}\/|\brequire\(\s*["']\.{1,2}\/|\bimport\(\s*["']\.{1,2}\//;
  const match = source.match(relativeImportPattern);
  assert.equal(
    match,
    null,
    `${label}: unexpected relative import/require found in bundle (${match ? match[0] : ''})`,
  );
}

function assertDeclarationContents(filePath, label) {
  const content = fs.readFileSync(filePath, 'utf8');
  assert.match(
    content,
    /\bcreateRhinoStore\b/,
    `${label}: missing declaration for "createRhinoStore"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+RhinoStore\b/,
    `${label}: missing declaration for "RhinoStore"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+RhinoProviderProps\b/,
    `${label}: missing declaration for "RhinoProviderProps"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+CreateRhinoStoreOptions\b/,
    `${label}: missing declaration for "CreateRhinoStoreOptions"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+PersistConfig\b/,
    `${label}: missing declaration for "PersistConfig"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+PersistEntry\b/,
    `${label}: missing declaration for "PersistEntry"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+PersistKeyOptions\b/,
    `${label}: missing declaration for "PersistKeyOptions"`,
  );
  assert.match(
    content,
    /\b(?:interface|type)\s+RhinoStorage\b/,
    `${label}: missing declaration for "RhinoStorage"`,
  );
}

function formatBytes(bytes) {
  return `${bytes.toLocaleString('en-US')} B (${(bytes / 1024).toFixed(2)} KB)`;
}

function runNodeNextTypeCheck() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'react-rhino-smoke-'));
  try {
    const nodeModulesDir = path.join(tempDir, 'node_modules');
    fs.mkdirSync(nodeModulesDir, { recursive: true });
    fs.symlinkSync(
      repoRoot,
      path.join(nodeModulesDir, 'react-rhino'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );

    fs.writeFileSync(
      path.join(tempDir, 'package.json'),
      JSON.stringify({
        name: 'react-rhino-smoke-consumer',
        private: true,
        type: 'module',
      }),
      'utf8',
    );

    const consumerSource = `import createRhinoStoreDefault, { createRhinoStore } from 'react-rhino';
import type {
  CreateRhinoStoreOptions,
  PersistConfig,
  PersistEntry,
  PersistKeyOptions,
  RhinoProviderProps,
  RhinoStorage,
  RhinoStore,
} from 'react-rhino';

interface DemoState {
  count: number;
  label: string;
}

const map = new Map<string, string>();
const customStorage: RhinoStorage = {
  getItem: (key) => map.get(key) ?? null,
  setItem: (key, value) => {
    map.set(key, value);
  },
};
const labelEntry: PersistKeyOptions<string> = { key: 'customLabel' };
const countEntry: PersistEntry<number> = true;
const persistConfig: PersistConfig<DemoState> = {
  count: countEntry,
  label: labelEntry,
};
const options: CreateRhinoStoreOptions<DemoState> = {
  persist: persistConfig,
  storage: customStorage,
};

const storeA: RhinoStore<DemoState> = createRhinoStore<DemoState>({ count: 0, label: 'ok' }, options);
const storeB = createRhinoStoreDefault({ active: true });
const storeC = createRhinoStore(
  { count: 0, label: 'ok' },
  { persist: { count: true, label: { key: 'customLabel' } } },
);

const providerProps: RhinoProviderProps = { children: null };
const count: number = storeA.useRhinoValue('count');
const [label, setLabel] = storeA.useRhinoState('label');
const setCount = storeA.useSetRhinoState('count');
const active: boolean = storeB.useRhinoValue('active');

setCount((prev) => prev + 1);
setLabel('done');

void storeA.RhinoProvider;
void storeB.RhinoProvider;
void storeC.RhinoProvider;
void providerProps;
void count;
void label;
void active;
`;

    fs.writeFileSync(path.join(tempDir, 'consumer.mts'), consumerSource, 'utf8');
    fs.writeFileSync(path.join(tempDir, 'consumer.cts'), consumerSource, 'utf8');

    const tscBin = require.resolve('typescript/bin/tsc');
    try {
      execFileSync(
        process.execPath,
        [
          tscBin,
          '--module',
          'nodenext',
          '--moduleResolution',
          'nodenext',
          '--noEmit',
          '--strict',
          '--skipLibCheck',
          'consumer.mts',
          'consumer.cts',
        ],
        { cwd: tempDir, encoding: 'utf8', stdio: 'pipe' },
      );
    } catch (error) {
      const stdout =
        error && typeof error === 'object' && 'stdout' in error ? String(error.stdout || '') : '';
      const stderr =
        error && typeof error === 'object' && 'stderr' in error ? String(error.stderr || '') : '';
      throw new Error(`NodeNext TypeScript consumer check failed:\n${stdout}${stderr}`.trim());
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

async function main() {
  // 0. Ensure build artifacts exist
  assertFileExists(esmPath, 'ESM bundle');
  assertFileExists(cjsPath, 'CJS bundle');
  assertFileExists(dtsPath, 'ESM declaration file');
  assertFileExists(dctsPath, 'CJS declaration file');

  // 1. Native Node ESM check
  const esmMod = await import(pathToFileURL(esmPath).href);
  assert.equal(
    typeof esmMod.createRhinoStore,
    'function',
    'ESM: named export "createRhinoStore" must be a function',
  );
  assert.equal(typeof esmMod.default, 'function', 'ESM: default export must be a function');
  assert.strictEqual(
    esmMod.default,
    esmMod.createRhinoStore,
    'ESM: default export must strictly equal named export "createRhinoStore"',
  );
  assertStoreShape(esmMod.createRhinoStore, 'ESM');
  assertNoRelativeImports(esmPath, 'ESM');
  console.log('✓ Native Node ESM check passed');

  // 2. CommonJS check
  const cjsMod = require(cjsPath);
  assert.ok(
    cjsMod !== null && (typeof cjsMod === 'object' || typeof cjsMod === 'function'),
    'CJS: module export must be an object or function',
  );
  assert.equal(
    typeof cjsMod.createRhinoStore,
    'function',
    'CJS: named export "createRhinoStore" must be a function',
  );
  assert.equal(typeof cjsMod.default, 'function', 'CJS: default export must be a function');
  assert.strictEqual(
    cjsMod.default,
    cjsMod.createRhinoStore,
    'CJS: default export must strictly equal named export "createRhinoStore"',
  );
  assertStoreShape(cjsMod.createRhinoStore, 'CJS');
  assertNoRelativeImports(cjsPath, 'CJS');
  console.log('✓ CommonJS check passed');

  // 3. Declaration files check
  assertDeclarationContents(dtsPath, 'dist/index.d.ts');
  assertDeclarationContents(dctsPath, 'dist/index.d.cts');
  assertNoRelativeImports(dtsPath, 'dist/index.d.ts');
  assertNoRelativeImports(dctsPath, 'dist/index.d.cts');
  console.log('✓ Declaration files check passed');

  // 4. NodeNext TypeScript consumer check (.mts and .cts)
  runNodeNextTypeCheck();
  console.log('✓ NodeNext TypeScript consumer check passed (.mts & .cts)');

  // 5. Bundle size report (shipped unminified + simulated consumer minzipped)
  const tsupRequire = createRequire(require.resolve('tsup'));
  const { transformSync } = tsupRequire('esbuild');
  console.log('\nBundle sizes:');
  for (const [label, filePath, format] of [
    ['dist/index.js ', esmPath, 'esm'],
    ['dist/index.cjs', cjsPath, 'cjs'],
  ]) {
    const raw = fs.readFileSync(filePath);
    const gzipped = zlib.gzipSync(raw, { level: 9 });
    const minified = Buffer.from(
      transformSync(raw.toString('utf8'), {
        minify: true,
        target: 'es2020',
        loader: 'js',
        format,
      }).code,
      'utf8',
    );
    const minzipped = zlib.gzipSync(minified, { level: 9 });
    console.log(
      `  ${label}  raw: ${formatBytes(raw.length)}  |  gzip: ${formatBytes(
        gzipped.length,
      )}  |  min: ${formatBytes(minified.length)}  |  minzip: ${formatBytes(minzipped.length)}`,
    );
  }
}

main().catch((error) => {
  console.error(
    `\nPackage smoke test failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});

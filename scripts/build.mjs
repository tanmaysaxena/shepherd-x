import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });

for (const [entry, format, file] of [
  ['src/index.ts', 'es', 'shepherd-x.js'],
  ['src/iife.ts', 'iife', 'shepherd-x.iife.js'],
]) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: dist,
      emptyOutDir: false,
      minify: format === 'iife',
      target: 'es2020',
      lib: { entry, formats: [format], name: 'ShepherdX', fileName: () => file },
      rollupOptions: format === 'iife' ? { output: { exports: 'default' } } : {},
    },
  });
}

copyFileSync(join(root, 'src/shepherd-x.css'), join(dist, 'shepherd-x.css'));

const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', root, '--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir', join(dist, 'types')], {
  stdio: 'inherit',
});
// Declarations must not point at .ts files that dist/ does not have.
for (const name of readdirSync(join(dist, 'types'))) {
  const path = join(dist, 'types', name);
  writeFileSync(path, readFileSync(path, 'utf8').replace(/(['"]\.\.?\/[^'"]+)\.ts(['"])/g, '$1.js$2'));
}
rmSync(join(dist, 'types', 'iife.d.ts'), { force: true });
writeFileSync(join(dist, 'shepherd-x.d.ts'), "export * from './types/index.js';\nexport { default } from './types/index.js';\n");

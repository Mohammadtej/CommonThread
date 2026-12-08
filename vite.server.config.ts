import { defineConfig } from 'vite';
import { builtinModules } from 'node:module';
import path from 'node:path';

const nodeBuiltins = new Set([
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
]);

export default defineConfig({
  ssr: {
    noExternal: true,
  },
  build: {
    ssr: path.resolve(__dirname, 'src/server/index.ts'),
    outDir: path.resolve(__dirname, 'dist/server'),
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    sourcemap: false,
    rollupOptions: {
      external: (id) => nodeBuiltins.has(id),
      output: {
        format: 'cjs',
        entryFileNames: 'index.cjs',
      },
    },
  },
});

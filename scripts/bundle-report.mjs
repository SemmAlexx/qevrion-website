import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';

/** @returns {import('vite').Plugin} */
export function bundleReport(file) {
  return {
    name: 'qevrion-bundle-report',
    apply: 'build',
    async generateBundle(_options, bundle) {
      if (!file) return;
      const chunks = Object.values(bundle).filter(output => output.type === 'chunk').map(chunk => ({
        file: chunk.fileName,
        bytes: Buffer.byteLength(chunk.code),
        gzipBytes: gzipSync(chunk.code).length,
        brotliBytes: brotliCompressSync(chunk.code).length,
        imports: chunk.imports,
        dynamicImports: chunk.dynamicImports,
        modules: Object.entries(chunk.modules).map(([id, module]) => ({ id: relative(process.cwd(), id), renderedBytes: module.renderedLength })).sort((a, b) => b.renderedBytes - a.renderedBytes),
      })).sort((a, b) => b.bytes - a.bytes);
      // Astro has server and client build environments. Report the browser
      // graph, identified by its React DOM client module, rather than SSR code.
      if (!chunks.some(chunk => chunk.modules.some(module => /react-dom[\\/].*client/i.test(module.id)))) return;
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify({ generatedAt: new Date().toISOString(), chunks }, null, 2) + '\n');
    },
  };
}

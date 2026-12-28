/**
 * Build config for the single-file offline version: index-standalone.html.
 *
 * Everything (JS, CSS, fonts, icons, pdf.js worker) is inlined into one HTML file
 * so that it runs from file:// by double-click, with no server, extension, or network.
 * The normal web build (vite.config.ts -> dist/) is not affected.
 *
 *   npm run build:standalone
 */
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = 'dist-standalone';
const OUTPUT_FILE = 'index-standalone.html';

function dataUri(publicName: string, mime: string): string {
  const bytes = readFileSync(resolve(root, 'public', publicName));
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

function standaloneInlinePlugin(): Plugin {
  return {
    name: 'standalone-inline-html',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace('href="/icon.svg"', `href="${dataUri('icon.svg', 'image/svg+xml')}"`)
          .replace('href="/icon-192.png"', `href="${dataUri('icon-192.png', 'image/png')}"`);
      }
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const htmlAsset = bundle['index.html'];
        if (!htmlAsset || htmlAsset.type !== 'asset') throw new Error('index.html was not emitted');

        const take = (url: string): string => {
          const name = url.replace(/^\.?\//, '');
          const asset = bundle[name];
          if (asset?.type === 'asset') return String(asset.source);
          if (asset?.type === 'chunk') return asset.code;
          throw new Error(`Standalone build: asset not found for ${url}`);
        };

        let html = String(htmlAsset.source);

        // Inline every stylesheet.
        html = html.replace(/<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*\/?>/g, (_m, href: string) => {
          const css = take(href);
          if (/url\((["']?)(?:\.{1,2}\/|\/)?assets\//.test(css)) {
            throw new Error('Standalone build: CSS still references external asset files');
          }
          return `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
        });
        html = html.replace(/<link\s+rel="modulepreload"[^>]*\/?>\s*/g, '');

        // Inline the JavaScript bundle as a module script.
        let scriptsInlined = 0;
        html = html.replace(/<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_m, src: string) => {
          scriptsInlined += 1;
          const js = take(src).replace(/<\/script/gi, '<\\/script');
          return `<script type="module">\n${js}\n</script>`;
        });
        if (scriptsInlined !== 1) throw new Error(`Standalone build: expected 1 entry script, inlined ${scriptsInlined}`);

        // Nothing in the HTML shell may point at a separate asset file any more.
        const shell = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
        const leftover = shell.match(/(?:src|href)="(?!data:|#|https?:)[^"]+"/g);
        if (leftover) throw new Error(`Standalone build: external references remain: ${leftover.slice(0, 5).join(', ')}`);

        htmlAsset.source = html;
        for (const key of Object.keys(bundle)) {
          if (key !== 'index.html') delete bundle[key];
        }
      }
    },
    writeBundle() {
      copyFileSync(resolve(root, OUT_DIR, 'index.html'), resolve(root, OUTPUT_FILE));
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), standaloneInlinePlugin()],
  resolve: {
    alias: [
      { find: /^virtual:pwa-register$/, replacement: resolve(root, 'src/lib/swStub.ts') },
      { find: /^pdfjs-dist\/build\/pdf\.worker\.min\.mjs\?url$/, replacement: resolve(root, 'src/lib/pdfWorker.standalone.ts') }
    ]
  },
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 30_000,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});

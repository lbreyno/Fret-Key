import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Inject built hashed asset filenames into dist/sw.js for full offline launch on iOS 12.5.8
      {
        name: 'inject-sw-precache',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const swPath = path.resolve(distDir, 'sw.js');
          if (!fs.existsSync(swPath)) return;

          const collected: string[] = ['./', './index.html'];
          const walk = (dir: string, prefix: string) => {
            const entries = fs.readdirSync(dir, {withFileTypes: true});
            for (const entry of entries) {
              const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                walk(full, rel);
              } else if (
                entry.name !== 'sw.js' &&
                /\.(js|css|html|svg|png|webmanifest|ico)$/i.test(entry.name)
              ) {
                const urlPath = `./${rel}`;
                if (collected.indexOf(urlPath) === -1) collected.push(urlPath);
              }
            }
          };
          walk(distDir, '');

          const swContent = fs.readFileSync(swPath, 'utf8');
          const updated = swContent.replace(
            /\/\*__PRECACHE_ASSETS__\*\/[\s\S]*?\/\*__END_PRECACHE_ASSETS__\*\//,
            `/*__PRECACHE_ASSETS__*/${JSON.stringify(collected, null, 2)}/*__END_PRECACHE_ASSETS__*/`
          );
          const stamped = updated.replace(
            "var CACHE_NAME = 'fret-and-key-v1';",
            `var CACHE_NAME = 'fret-and-key-${Date.now()}';`
          );
          fs.writeFileSync(swPath, stamped, 'utf8');
        },
      },
    ],
    build: {
      target: ['es2015', 'safari12'],
    },
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

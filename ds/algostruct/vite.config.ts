import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'copy-static-runtime-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          for (const dirName of ['shared', 'apps']) {
            const srcDir = path.resolve(__dirname, dirName);
            const targetDir = path.resolve(distDir, dirName);
            if (fs.existsSync(srcDir)) {
              fs.cpSync(srcDir, targetDir, {recursive: true, force: true});
            }
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          avl: path.resolve(__dirname, 'avl.html'),
          singly: path.resolve(__dirname, 'singly.html'),
          playlist: path.resolve(__dirname, 'playlist.html'),
          heap: path.resolve(__dirname, 'heap.html'),
          maxiphobic: path.resolve(__dirname, 'maxiphobic.html'),
          arraylist: path.resolve(__dirname, 'arraylist.html'),
          arraystack: path.resolve(__dirname, 'arraystack.html'),
          linkedstack: path.resolve(__dirname, 'linkedstack.html'),
          arrayqueue: path.resolve(__dirname, 'arrayqueue.html'),
          sortedarrayset: path.resolve(__dirname, 'sortedarrayset.html'),
        },
      },
    },
    resolve: {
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

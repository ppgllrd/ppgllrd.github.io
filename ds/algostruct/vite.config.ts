import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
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
          avldictionary: path.resolve(__dirname, 'avldictionary.html'),
          bst: path.resolve(__dirname, 'bst.html'),
          singly: path.resolve(__dirname, 'singly.html'),
          playlist: path.resolve(__dirname, 'playlist.html'),
          taskscheduler: path.resolve(__dirname, 'taskscheduler.html'),
          heap: path.resolve(__dirname, 'heap.html'),
          leftist: path.resolve(__dirname, 'leftist.html'),
          maxiphobic: path.resolve(__dirname, 'maxiphobic.html'),
          arraylist: path.resolve(__dirname, 'arraylist.html'),
          carraylist: path.resolve(__dirname, 'carraylist.html'),
          arraystack: path.resolve(__dirname, 'arraystack.html'),
          linkedstack: path.resolve(__dirname, 'linkedstack.html'),
          linkedqueue: path.resolve(__dirname, 'linkedqueue.html'),
          sortedlinkedpriorityqueue: path.resolve(__dirname, 'sortedlinkedpriorityqueue.html'),
          linkedlist: path.resolve(__dirname, 'linkedlist.html'),
          clinkedlist: path.resolve(__dirname, 'clinkedlist.html'),
          sortedlinkedset: path.resolve(__dirname, 'sortedlinkedset.html'),
          sortedlinkeddictionary: path.resolve(__dirname, 'sortedlinkeddictionary.html'),
          arrayqueue: path.resolve(__dirname, 'arrayqueue.html'),
          sortedarraypriorityqueue: path.resolve(__dirname, 'sortedarraypriorityqueue.html'),
          sortedarrayset: path.resolve(__dirname, 'sortedarrayset.html'),
          sortedarraydictionary: path.resolve(__dirname, 'sortedarraydictionary.html'),
          linearprobing: path.resolve(__dirname, 'linearprobing.html'),
          linearprobingtombstones: path.resolve(__dirname, 'linearprobingtombstones.html'),
          separatechaining: path.resolve(__dirname, 'separatechaining.html'),
          dft: path.resolve(__dirname, 'dft.html'),
          bft: path.resolve(__dirname, 'bft.html'),
          dijkstra: path.resolve(__dirname, 'dijkstra.html'),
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

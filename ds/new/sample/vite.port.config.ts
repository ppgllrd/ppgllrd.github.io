import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  publicDir: false,
  build: {
    outDir: path.resolve(import.meta.dirname, '..'),
    emptyOutDir: false,
    rollupOptions: {
      input: {
        avl: path.resolve(import.meta.dirname, 'AVL.html'),
        avlset: path.resolve(import.meta.dirname, 'AVLSet.html'),
        avldictionary: path.resolve(import.meta.dirname, 'AVLDictionary.html'),
        bst: path.resolve(import.meta.dirname, 'BST.html'),
        linkedstack: path.resolve(import.meta.dirname, 'LinkedStack.html'),
        linkedqueue: path.resolve(import.meta.dirname, 'LinkedQueue.html'),
        javalinkedlist: path.resolve(import.meta.dirname, 'LinkedList.html'),
        javaarraystack: path.resolve(import.meta.dirname, 'ArrayStack.html'),
        javaarrayqueue: path.resolve(import.meta.dirname, 'ArrayQueue.html'),
        javaarraylist: path.resolve(import.meta.dirname, 'ArrayList.html'),
        bft: path.resolve(import.meta.dirname, 'BFT.html'),
        dft: path.resolve(import.meta.dirname, 'DFT.html'),
        leftist: path.resolve(import.meta.dirname, 'LeftistHeap.html'),
        maxiphobic: path.resolve(import.meta.dirname, 'MaxiphobicHeap.html'),
        hashfunctions: path.resolve(import.meta.dirname, 'HashFunctions.html'),
        dijkstra: path.resolve(import.meta.dirname, 'DijkstraShortestPaths.html'),
        dijkstraopt: path.resolve(import.meta.dirname, 'DijkstraShortestPathsOpt.html'),
        linearprobing: path.resolve(import.meta.dirname, 'LinearProbing.html'),
        separatechaining: path.resolve(import.meta.dirname, 'SeparateChaining.html'),
        sortedarrayset: path.resolve(import.meta.dirname, 'SortedArraySet.html'),
        sortedlinkedset: path.resolve(import.meta.dirname, 'SortedLinkedSet.html'),
        binaryheap: path.resolve(import.meta.dirname, 'BinaryHeap.html'),
        singly: path.resolve(import.meta.dirname, 'c/SinglyLinkedList.html'),
        linked: path.resolve(import.meta.dirname, 'c/LinkedList.html'),
        playlist: path.resolve(import.meta.dirname, 'c/PlayList.html'),
        arraylist: path.resolve(import.meta.dirname, 'c/ArrayList.html'),
        scheduler: path.resolve(import.meta.dirname, 'c/TaskScheduler.html'),
      },
    },
  },
});

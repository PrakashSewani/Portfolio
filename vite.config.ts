import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    // three.js is most of the stage chunk, which loads after the words are on screen.
    chunkSizeWarningLimit: 800,
  },
});

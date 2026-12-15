import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    // Flattens nested rules for phones that have not been updated in a while.
    cssTarget: ['chrome111', 'safari16.4'],
    // three.js is most of the stage chunk, which loads after the words are on screen.
    chunkSizeWarningLimit: 800,
  },
});

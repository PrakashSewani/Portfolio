import { defineConfig, type Plugin } from 'vite';

/**
 * Puts the finished stylesheet inside each page, so a page is never without it while a new version goes live.
 * A <style> tag in the source would be simpler, but Vite does not apply cssTarget to those.
 */
const stylesInPage: Plugin = {
  name: 'styles-in-page',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) =>
      html.replace(/<link rel="stylesheet"[^>]* href="\/([^"]+)">/g, (_, file) => {
        const css = bundle![file];
        if (css?.type !== 'asset') throw new Error(`${file} is not in the build`);
        return `<style>${css.source}</style>`;
      }),
  },
};

export default defineConfig({
  plugins: [stylesInPage],
  build: {
    target: 'es2022',
    // Flattens nested rules for phones that have not been updated in a while.
    cssTarget: ['chrome111', 'safari16.4'],
    // Cloudflare answers with 404.html when a file does not exist. Without one it sends the front page instead.
    rollupOptions: { input: ['index.html', '404.html'] },
    // three.js is most of the stage chunk, which loads after the words are on screen.
    chunkSizeWarningLimit: 800,
  },
});

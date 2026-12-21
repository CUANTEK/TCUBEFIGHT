import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// `vite build --mode artifact` genera una versión ligera para el enlace de prueba:
// Phaser y la fuente se cargan desde CDN. La build normal (Play Store) lo empaqueta todo.
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
    base: './',
    resolve: {
      alias: artifact
        ? {
            phaser: fileURLToPath(new URL('./src/phaser-global.ts', import.meta.url)),
            '@fontsource/luckiest-guy/400.css': fileURLToPath(new URL('./src/empty.css', import.meta.url)),
          }
        : {},
    },
    build: {
      outDir: artifact ? 'dist-artifact' : 'dist',
      chunkSizeWarningLimit: 2000,
      minify: !artifact,
    },
    plugins: [
      {
        name: 'artifact-html',
        transformIndexHtml(html: string) {
          if (!artifact) return html;
          return html.replace(
            '</head>',
            '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Luckiest+Guy&display=swap" />\n' +
              '  <script src="https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js"></script>\n</head>',
          );
        },
      },
    ],
  };
});

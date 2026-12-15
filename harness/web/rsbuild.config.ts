import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { createHarnessMiddleware } from './middleware.mjs';

export default defineConfig({
  plugins: [pluginReact()],
  html: {
    title: 'AI Harness',
    favicon: './public/favicon.svg',
    meta: {
      description:
        'AI Harness Portal untuk dokumentasi, grooming tugas, multi-screen artifacts, dan verifikasi lintas repo.',
      author: 'Muhammad Imam Rozali <muh.imamrozali@gmail.com>',
      robots: 'noindex, nofollow',
      'theme-color': '#18181b',
      'color-scheme': 'light dark',
    },
  },
  output: {
    sourceMap: {
      js: false,
      css: false,
    },
    legalComments: 'none',
  },
  server: {
    port: 4100,
    open: process.env.HARNESS_OPEN === '1',
    historyApiFallback: true,
    setup({ action, server }) {
      if (action === 'dev') {
        server.middlewares.use('/api/harness', createHarnessMiddleware());
      }
    },
  },
});

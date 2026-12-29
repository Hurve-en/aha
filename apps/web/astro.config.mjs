import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  // dist/privacy.html instead of dist/privacy/index.html, so the address is /privacy
  build: { format: 'file' },
  trailingSlash: 'never',
});

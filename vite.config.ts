import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const MIME_MAP: Record<string, string> = {
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function pwaAssetsPlugin(): Plugin {
  const pwaDir = path.resolve(__dirname, 'pwa');
  return {
    name: 'pwa-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (!cleanUrl || cleanUrl === '/' || cleanUrl.includes('..')) {
          return next();
        }
        const filePath = path.join(pwaDir, cleanUrl);
        if (filePath.startsWith(pwaDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath);
          res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      if (fs.existsSync(pwaDir) && fs.existsSync(distDir)) {
        fs.cpSync(pwaDir, distDir, { recursive: true });
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), pwaAssetsPlugin()],
  publicDir: command === 'serve' ? 'public' : false,
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
}));

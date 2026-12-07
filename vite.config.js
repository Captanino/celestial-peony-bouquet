import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const AUDIO_FILE_PATH = path.win32.normalize(
  'C:\\Users\\fatih\\Music\\Unstoppable Power Packed Anthems\\Self Aware.mp3'
);
const AUDIO_ROUTE = '/local-audio/self-aware.mp3';

function createLocalAudioHandler() {
  return (req, res, next) => {
    const reqUrl = (req.url || '').split('?')[0];
    if (reqUrl !== AUDIO_ROUTE) {
      return next();
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.end();
      return;
    }

    fs.stat(AUDIO_FILE_PATH, (err, stats) => {
      if (err || !stats.isFile()) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: 'Audio file not found',
            expectedPath: AUDIO_FILE_PATH,
          })
        );
        return;
      }

      const fileSize = stats.size;
      const rangeHeader = req.headers.range;

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'no-cache');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${fileSize}`);
          res.end();
          return;
        }

        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? parseInt(match[2], 10) : fileSize - 1;

        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${fileSize}`);
          res.end();
          return;
        }

        const clampedEnd = Math.min(end, fileSize - 1);
        const chunkSize = clampedEnd - start + 1;

        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${clampedEnd}/${fileSize}`);
        res.setHeader('Content-Length', chunkSize);

        if (req.method === 'HEAD') {
          res.end();
          return;
        }

        const stream = fs.createReadStream(AUDIO_FILE_PATH, {
          start,
          end: clampedEnd,
        });
        stream.on('error', () => {
          if (!res.headersSent) res.statusCode = 500;
          res.end();
        });
        stream.pipe(res);
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Length', fileSize);

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(AUDIO_FILE_PATH);
      stream.on('error', () => {
        if (!res.headersSent) res.statusCode = 500;
        res.end();
      });
      stream.pipe(res);
    });
  };
}

function localAudioPlugin() {
  const handler = createLocalAudioHandler();
  return {
    name: 'local-audio-middleware',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [localAudioPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
    strictPort: false,
  },
});

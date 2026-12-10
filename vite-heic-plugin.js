import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const MAX_BODY_BYTES = 150 * 1024 * 1024; // 150MB 上限，兼容 48MP/ProRAW HEIC

function sanitizeExt(filenameHeader) {
  const raw = typeof filenameHeader === 'string' ? filenameHeader : '';
  const match = raw.match(/\.(heic|heif|hif)$/i);
  return match ? `.${match[1].toLowerCase()}` : '.heic';
}

function attachHeicMiddleware(middlewares) {
  middlewares.use('/api/decode-heic', async (req, res, next) => {
    if (req.method !== 'POST') {
      next();
      return;
    }

    if (process.platform !== 'darwin') {
      res.statusCode = 501;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: '仅 macOS 本地服务支持 sips 原生解码兜底' }));
      return;
    }

    const chunks = [];
    let totalBytes = 0;

    try {
      await new Promise((resolve, reject) => {
        req.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_BODY_BYTES) {
            reject(new Error('文件体积超过 150MB 限制'));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        req.on('end', resolve);
        req.on('error', reject);
      });
    } catch (err) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : '读取请求失败' }));
      return;
    }

    const buffer = Buffer.concat(chunks);
    if (buffer.length === 0) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: '空的图像数据' }));
      return;
    }

    const id = randomUUID();
    const ext = sanitizeExt(req.headers['x-filename']);
    const inputPath = join(tmpdir(), `photoborder-${id}${ext}`);
    const outputPath = join(tmpdir(), `photoborder-${id}.jpg`);

    try {
      await writeFile(inputPath, buffer);
      await execFileAsync(
        '/usr/bin/sips',
        ['-s', 'format', 'jpeg', '-s', 'formatOptions', '96', inputPath, '--out', outputPath],
        { timeout: 30000 }
      );
      const jpegBuf = await readFile(outputPath);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.end(jpegBuf);
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'stderr' in err && err.stderr
          ? String(err.stderr).trim()
          : err instanceof Error
            ? err.message
            : 'sips 解码失败';
      res.statusCode = 422;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: `macOS 原生解码失败: ${detail}` }));
    } finally {
      await Promise.allSettled([unlink(inputPath), unlink(outputPath)]);
    }
  });
}

export function macosHeicFallbackPlugin() {
  return {
    name: 'photoborder-macos-heic-fallback',
    configureServer(server) {
      attachHeicMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachHeicMiddleware(server.middlewares);
    },
  };
}

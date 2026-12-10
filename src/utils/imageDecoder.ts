/**
 * 统一本地图像解码器（三层渐进式解码）：
 * 1. 优先尝试浏览器原生 createImageBitmap（JPG/PNG/WebP 及 Safari/WKWebView 原生 HEIC 零开销直出）
 * 2. 若原生失败且为 HEIC/HEIF/HIF（含魔数检测），按需加载 heic-to (libheif WASM) 及其 CSP 版本解码
 * 3. 若浏览器端 WASM 仍无法解出（如 iOS 18+ GainMap、10-bit HDR、48MP 网格分块或 ProRAW），
 *    在 Tauri 桌面 App 中调用 Rust 原生 sips 命令；在 Web 开发模式下回退到本地 Vite 服务的 /api/decode-heic
 */

import { decodeHeicViaTauri, isTauriRuntime } from './tauriRuntime';

const HEIC_MIME_SET = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]);

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

export function isHeicOrHeifFilename(file: File): boolean {
  if (HEIC_MIME_SET.has(file.type.toLowerCase())) return true;
  return /\.(heic|heif|hif)$/i.test(file.name);
}

async function hasHeicMagicBytes(file: File): Promise<boolean> {
  try {
    const header = await file.slice(0, 12).arrayBuffer();
    if (header.byteLength < 12) return false;
    const text = new TextDecoder('ascii').decode(header);
    const boxType = text.slice(4, 8);
    const brand = text.slice(8, 12).toLowerCase();
    return boxType === 'ftyp' && HEIC_BRANDS.has(brand);
  } catch {
    return false;
  }
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err) return err;
  return String(err);
}

async function runHeicToModule(
  mod: { heicTo: typeof import('heic-to').heicTo },
  file: File
): Promise<ImageBitmap> {
  try {
    const bitmap = await mod.heicTo({
      blob: file,
      type: 'bitmap',
    });
    if (bitmap instanceof ImageBitmap) {
      return bitmap;
    }
  } catch {
    // 部分浏览器环境下直接转 bitmap 可能失败，继续尝试 JPEG/PNG Blob 回退
  }

  const jpegBlob = await mod.heicTo({
    blob: file,
    type: 'image/jpeg',
    quality: 0.96,
  });
  return createImageBitmap(jpegBlob);
}

async function decodeWithHeicTo(file: File): Promise<ImageBitmap> {
  const errors: string[] = [];

  try {
    const mod = await import('heic-to');
    return await runHeicToModule(mod, file);
  } catch (err) {
    errors.push(`heic-to: ${formatError(err)}`);
  }

  try {
    const cspMod = await import('heic-to/csp');
    return await runHeicToModule(cspMod, file);
  } catch (err) {
    errors.push(`heic-to/csp: ${formatError(err)}`);
  }

  throw new Error(errors.join(' | '));
}

async function decodeWithLocalMacFallback(file: File): Promise<ImageBitmap> {
  // 桌面 App 模式优先调用 Tauri Rust 原生 /usr/bin/sips 命令
  if (isTauriRuntime()) {
    return decodeHeicViaTauri(file);
  }

  // Web 开发/预览模式回退到本地 Vite 中间件
  const res = await fetch('/api/decode-heic', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Filename': encodeURIComponent(file.name),
    },
    body: file,
  });

  if (!res.ok) {
    let reason = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) reason = data.error;
    } catch {
      // 静态部署环境无此接口时会返回 404 HTML
    }
    throw new Error(reason);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error('本地 HEIC 兜底接口不可用');
  }

  const blob = await res.blob();
  return createImageBitmap(blob);
}

export async function decodeFileToBitmap(file: File): Promise<ImageBitmap> {
  // 1. 优先尝试浏览器原生解码（Safari 原生支持 HEIC，Chrome/Edge 极速解码普通格式）
  let nativeErr: unknown;
  try {
    return await createImageBitmap(file);
  } catch (err) {
    nativeErr = err;
  }

  // 2. 判断是否为 HEIC/HEIF/HIF（文件名或容器魔数）
  const isHeic = isHeicOrHeifFilename(file) || (await hasHeicMagicBytes(file));
  if (!isHeic) {
    throw nativeErr instanceof Error
      ? nativeErr
      : new Error(`无法解码图像文件: ${file.name}`);
  }

  // 3. 尝试浏览器端 libheif WASM 解码
  let wasmErr: unknown;
  try {
    return await decodeWithHeicTo(file);
  } catch (err) {
    wasmErr = err;
    console.warn(`[PhotoBorder] heic-to 解码 ${file.name} 失败，尝试本地 macOS 兜底:`, err);
  }

  // 4. 尝试本地 Vite 服务 macOS 原生 ImageIO/sips 兜底
  try {
    return await decodeWithLocalMacFallback(file);
  } catch (localErr) {
    throw new Error(
      `HEIC 解码失败（WASM: ${formatError(wasmErr)}；本地兜底: ${formatError(localErr)}）`
    );
  }
}

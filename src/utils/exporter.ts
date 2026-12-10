import JSZip from 'jszip';
import type { ExportOptions, FrameStyle, GlobalDefaults, PhotoItem } from '../types';
import { decodeFileToBitmap } from './imageDecoder';
import { renderFramedCanvas, resolveEffectiveMeta } from './layoutEngine';
import {
  isTauriRuntime,
  pickExportDirectoryViaTauri,
  pickExportFileViaTauri,
  saveExportBlobToDirViaTauri,
  saveExportBlobToPathViaTauri,
} from './tauriRuntime';

interface DirectoryHandleLike {
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

function getExtension(format: ExportOptions['format']): string {
  switch (format) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/jpeg':
    default:
      return 'jpg';
  }
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'photo';
}

export function buildOutputFilename(
  photo: PhotoItem,
  index: number,
  globalDefaults: GlobalDefaults,
  options: ExportOptions
): string {
  const baseName = photo.name.replace(/\.[^/.]+$/, '');
  const meta = resolveEffectiveMeta(photo, globalDefaults);
  const ext = getExtension(options.format);

  const rendered = (options.filenameTemplate || '{name}_frame')
    .replace(/\{name\}/g, baseName)
    .replace(/\{model\}/g, meta.model || 'camera')
    .replace(/\{date\}/g, meta.date || 'nodate')
    .replace(/\{index\}/g, String(index + 1).padStart(3, '0'));

  return `${sanitizeFilename(rendered)}.${ext}`;
}

export async function renderPhotoToBlob(
  photo: PhotoItem,
  style: FrameStyle,
  globalDefaults: GlobalDefaults,
  options: ExportOptions
): Promise<Blob> {
  const bitmap = await decodeFileToBitmap(photo.file);
  const canvas = document.createElement('canvas');

  try {
    await renderFramedCanvas(canvas, bitmap, photo, style, globalDefaults, {
      maxLongEdge: options.maxLongEdge,
    });

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(
        (b) => resolve(b),
        options.format,
        options.format === 'image/png' ? undefined : options.quality
      )
    );

    if (!blob) {
      throw new Error('Canvas 图像编码失败');
    }
    return blob;
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 写入本地目录时自动检测同名并递增编号，避免覆盖已有文件。
 */
async function writeUniqueFileToDir(
  dirHandle: DirectoryHandleLike,
  desiredFilename: string,
  blob: Blob
): Promise<void> {
  const dotIdx = desiredFilename.lastIndexOf('.');
  const stem = dotIdx > 0 ? desiredFilename.slice(0, dotIdx) : desiredFilename;
  const ext = dotIdx > 0 ? desiredFilename.slice(dotIdx) : '';

  let candidate = desiredFilename;
  let counter = 1;

  while (counter < 1000) {
    try {
      await dirHandle.getFileHandle(candidate, { create: false });
      candidate = `${stem}_${counter}${ext}`;
      counter += 1;
    } catch {
      break;
    }
  }

  const fileHandle = await dirHandle.getFileHandle(candidate, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
}

export async function exportSinglePhoto(
  photo: PhotoItem,
  style: FrameStyle,
  globalDefaults: GlobalDefaults,
  options: ExportOptions
): Promise<void> {
  const filename = buildOutputFilename(photo, 0, globalDefaults, options);

  if (isTauriRuntime()) {
    const ext = getExtension(options.format);
    const savePath = await pickExportFileViaTauri(filename, ext);
    if (!savePath) return;
    const blob = await renderPhotoToBlob(photo, style, globalDefaults, options);
    await saveExportBlobToPathViaTauri(savePath, blob);
    return;
  }

  const blob = await renderPhotoToBlob(photo, style, globalDefaults, options);
  triggerBlobDownload(blob, filename);
}

export interface BatchExportCallbacks {
  isCancelled: () => boolean;
  onStart: (mode: 'directory' | 'zip') => void;
  onItemProgress: (completed: number, currentName: string) => void;
  onItemSuccess: (photoId: string) => void;
  onItemError: (photoId: string, name: string, reason: string) => void;
  onComplete: () => void;
}

export async function exportBatchPhotos(
  photos: PhotoItem[],
  style: FrameStyle,
  globalDefaults: GlobalDefaults,
  options: ExportOptions,
  callbacks: BatchExportCallbacks
): Promise<void> {
  if (photos.length === 0) return;

  // Tauri 桌面 App：直接调用 macOS 原生文件夹选择器并流式写盘，无需内存打包 ZIP
  let tauriDirPath: string | null = null;
  let dirHandle: DirectoryHandleLike | null = null;

  if (isTauriRuntime()) {
    tauriDirPath = await pickExportDirectoryViaTauri();
    if (!tauriDirPath) {
      return;
    }
  } else {
    // 浏览器 Web 模式：优先尝试 File System Access API 目录直出（Chrome / Edge / Arc）
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirectoryHandleLike>;
      }
    ).showDirectoryPicker;

    if (typeof picker === 'function') {
      try {
        dirHandle = await picker({ mode: 'readwrite' });
      } catch (err) {
        // 用户主动取消选择目录时直接中止导出
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        dirHandle = null;
      }
    }
  }

  const mode: 'directory' | 'zip' = tauriDirPath || dirHandle ? 'directory' : 'zip';
  callbacks.onStart(mode);

  const zip = mode === 'zip' ? new JSZip() : null;
  const usedZipNames = new Set<string>();

  for (let i = 0; i < photos.length; i += 1) {
    if (callbacks.isCancelled()) break;

    const photo = photos[i];
    callbacks.onItemProgress(i, photo.name);

    try {
      const blob = await renderPhotoToBlob(photo, style, globalDefaults, options);
      const filename = buildOutputFilename(photo, i, globalDefaults, options);

      if (tauriDirPath) {
        await saveExportBlobToDirViaTauri(tauriDirPath, filename, blob);
      } else if (dirHandle) {
        await writeUniqueFileToDir(dirHandle, filename, blob);
      } else if (zip) {
        let zipName = filename;
        let counter = 1;
        while (usedZipNames.has(zipName)) {
          const dotIdx = filename.lastIndexOf('.');
          const stem = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
          const ext = dotIdx > 0 ? filename.slice(dotIdx) : '';
          zipName = `${stem}_${counter}${ext}`;
          counter += 1;
        }
        usedZipNames.add(zipName);
        zip.file(zipName, blob);
      }

      callbacks.onItemSuccess(photo.id);
    } catch (err) {
      const reason = err instanceof Error ? err.message : '未知渲染错误';
      callbacks.onItemError(photo.id, photo.name, reason);
    }
  }

  if (zip && usedZipNames.size > 0 && !callbacks.isCancelled()) {
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(zipBlob, `PhotoBorder_${stamp}.zip`);
  }

  callbacks.onComplete();
}

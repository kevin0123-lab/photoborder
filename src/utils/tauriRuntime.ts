/**
 * Tauri v2 桌面端运行时桥接层（零前端 npm 依赖）：
 * - 通过 `tauri.conf.json` 的 `app.withGlobalTauri: true` 注入 `window.__TAURI__`；
 * - 浏览器 Web 模式下无需安装 `@tauri-apps/*` 即可直接 `npm run dev` / `npm run build`，彻底隔离桌面依赖。
 */

interface TauriGlobal {
  core?: {
    invoke: <T = unknown>(
      cmd: string,
      args?: Record<string, unknown> | Uint8Array | ArrayBuffer,
      options?: { headers?: Record<string, string> }
    ) => Promise<T>;
  };
  dialog?: {
    open: (options?: {
      title?: string;
      directory?: boolean;
      multiple?: boolean;
    }) => Promise<string | string[] | null>;
    save: (options?: {
      title?: string;
      defaultPath?: string;
      filters?: Array<{ name: string; extensions: string[] }>;
    }) => Promise<string | null>;
  };
}

function getTauriGlobal(): TauriGlobal | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI__?: TauriGlobal };
  return w.__TAURI__ ?? null;
}

export function isTauriRuntime(): boolean {
  return Boolean(getTauriGlobal()?.core?.invoke);
}

/**
 * 调用 Rust 端的 `decode_heic` 命令（底层使用 macOS `/usr/bin/sips` / ImageIO）
 * 以原始二进制字节流传输，避免 Base64 / JSON 序列化开销。
 */
export async function decodeHeicViaTauri(file: File): Promise<ImageBitmap> {
  const invoke = getTauriGlobal()?.core?.invoke;
  if (!invoke) {
    throw new Error('当前非 Tauri 桌面运行环境');
  }
  const rawBuffer = await file.arrayBuffer();
  const jpegBuffer = await invoke<ArrayBuffer>('decode_heic', new Uint8Array(rawBuffer), {
    headers: {
      'x-filename': encodeURIComponent(file.name),
    },
  });
  const blob = new Blob([jpegBuffer], { type: 'image/jpeg' });
  return createImageBitmap(blob);
}

/**
 * 打开 macOS 原生“另存为”对话框，用于单张照片导出。
 * 返回选中的完整路径；用户取消则返回 null。
 */
export async function pickExportFileViaTauri(
  defaultFilename: string,
  extension: string
): Promise<string | null> {
  const save = getTauriGlobal()?.dialog?.save;
  if (!save) return null;
  const selected = await save({
    title: '导出照片',
    defaultPath: defaultFilename,
    filters: [
      {
        name: extension.toUpperCase(),
        extensions: [extension],
      },
    ],
  });
  return typeof selected === 'string' && selected.length > 0 ? selected : null;
}

/**
 * 打开 macOS 原生文件夹选择对话框，用于批量照片直出。
 * 返回选中的文件夹路径；用户取消则返回 null。
 */
export async function pickExportDirectoryViaTauri(): Promise<string | null> {
  const open = getTauriGlobal()?.dialog?.open;
  if (!open) return null;
  const selected = await open({
    title: '选择批量导出文件夹',
    directory: true,
    multiple: false,
  });
  return typeof selected === 'string' && selected.length > 0 ? selected : null;
}

/**
 * 通过 Rust 原生命令将导出的 Blob 直接写入指定文件路径。
 */
export async function saveExportBlobToPathViaTauri(
  targetPath: string,
  blob: Blob
): Promise<string> {
  const invoke = getTauriGlobal()?.core?.invoke;
  if (!invoke) {
    throw new Error('当前非 Tauri 桌面运行环境');
  }
  const rawBuffer = await blob.arrayBuffer();
  return invoke<string>('save_export_file', new Uint8Array(rawBuffer), {
    headers: {
      'x-export-path': encodeURIComponent(targetPath),
    },
  });
}

/**
 * 通过 Rust 原生命令将导出的 Blob 写入目标目录（自动检测同名并递增编号防覆盖）。
 */
export async function saveExportBlobToDirViaTauri(
  dirPath: string,
  desiredFilename: string,
  blob: Blob
): Promise<string> {
  const invoke = getTauriGlobal()?.core?.invoke;
  if (!invoke) {
    throw new Error('当前非 Tauri 桌面运行环境');
  }
  const rawBuffer = await blob.arrayBuffer();
  return invoke<string>('save_export_file', new Uint8Array(rawBuffer), {
    headers: {
      'x-export-dir': encodeURIComponent(dirPath),
      'x-export-filename': encodeURIComponent(desiredFilename),
    },
  });
}

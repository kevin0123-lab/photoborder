import { useRef } from 'react';
import {
  Camera,
  Download,
  FolderOpen,
  Images,
  Upload,
} from 'lucide-react';
import { useStore } from '../store/useStore';

interface TopBarProps {
  onExportCurrent: () => void;
  onExportBatch: () => void;
}

export function TopBar({ onExportCurrent, onExportBatch }: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const photos = useStore((s) => s.photos);
  const activePhotoId = useStore((s) => s.activePhotoId);
  const importing = useStore((s) => s.importing);
  const addFiles = useStore((s) => s.addFiles);
  const exportProgress = useStore((s) => s.exportProgress);

  const selectedCount = photos.filter((p) => p.selected).length;
  const isMac =
    typeof navigator !== 'undefined' &&
    /mac/i.test((navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || navigator.userAgent);

  return (
    <header className="h-14 shrink-0 border-b border-zinc-800 bg-zinc-950/90 px-4 flex items-center justify-between gap-4 select-none">
      {/* 左侧品牌 */}
      <div className="flex items-center gap-2.5">
        <div className="h-8 w-8 rounded-lg bg-zinc-100 text-zinc-950 flex items-center justify-center shadow-sm">
          <Camera className="w-4 h-4" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold tracking-tight text-zinc-100 leading-none">
            PhotoBorder
          </span>
          <span className="text-[11px] text-zinc-500 mt-0.5 leading-none">
            本地批量 EXIF 画廊边框
          </span>
        </div>
      </div>

      {/* 中间导入操作 */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif,.hif,.tif,.tiff"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory 是浏览器标准目录选择属性
          webkitdirectory=""
          directory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{importing ? '导入中…' : '添加照片'}</span>
        </button>

        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          disabled={importing}
          className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>导入文件夹</span>
        </button>
      </div>

      {/* 右侧导出按钮 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onExportCurrent}
          disabled={!activePhotoId || exportProgress.active}
          title={isMac ? '快捷键 ⌘E' : '快捷键 Ctrl+E'}
          className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <Download className="w-3.5 h-3.5" />
          <span>导出当前</span>
        </button>

        <button
          type="button"
          onClick={onExportBatch}
          disabled={selectedCount === 0 || exportProgress.active}
          title={isMac ? '快捷键 ⇧⌘E' : '快捷键 Ctrl+Shift+E'}
          className="h-8 px-3.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <Images className="w-3.5 h-3.5" />
          <span>批量导出 ({selectedCount})</span>
        </button>
      </div>
    </header>
  );
}

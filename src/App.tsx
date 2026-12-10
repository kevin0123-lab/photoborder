import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { CanvasPreview } from './components/CanvasPreview';
import { ExportModal } from './components/ExportModal';
import { InspectorPanel } from './components/InspectorPanel';
import { PhotoQueue } from './components/PhotoQueue';
import { TopBar } from './components/TopBar';
import { useStore } from './store/useStore';
import { exportBatchPhotos, exportSinglePhoto } from './utils/exporter';

export default function App() {
  const [draggingOver, setDraggingOver] = useState(false);
  const cancelRef = useRef(false);

  const photos = useStore((s) => s.photos);
  const activePhotoId = useStore((s) => s.activePhotoId);
  const importNotice = useStore((s) => s.importNotice);
  const dismissImportNotice = useStore((s) => s.dismissImportNotice);
  const style = useStore((s) => s.style);
  const globalDefaults = useStore((s) => s.globalDefaults);
  const exportOptions = useStore((s) => s.exportOptions);
  const addFiles = useStore((s) => s.addFiles);
  const setActivePhoto = useStore((s) => s.setActivePhoto);
  const setExportProgress = useStore((s) => s.setExportProgress);
  const markPhotoExportError = useStore((s) => s.markPhotoExportError);

  const handleExportCurrent = useCallback(async () => {
    const active = photos.find((p) => p.id === activePhotoId);
    if (!active) return;
    try {
      await exportSinglePhoto(active, style, globalDefaults, exportOptions);
      markPhotoExportError(active.id, undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '导出失败';
      markPhotoExportError(active.id, msg);
    }
  }, [photos, activePhotoId, style, globalDefaults, exportOptions, markPhotoExportError]);

  const handleExportBatch = useCallback(async () => {
    const targets = photos.filter((p) => p.selected);
    if (targets.length === 0) return;

    cancelRef.current = false;
    let succeeded = 0;
    let failed = 0;
    const failedItems: { name: string; reason: string }[] = [];

    await exportBatchPhotos(targets, style, globalDefaults, exportOptions, {
      isCancelled: () => cancelRef.current,
      onStart: (mode) => {
        setExportProgress({
          active: true,
          done: false,
          cancelled: false,
          mode,
          total: targets.length,
          completed: 0,
          succeeded: 0,
          failed: 0,
          currentName: targets[0]?.name ?? '',
          failedItems: [],
        });
      },
      onItemProgress: (completed, currentName) => {
        setExportProgress({ completed, currentName });
      },
      onItemSuccess: (photoId) => {
        succeeded += 1;
        markPhotoExportError(photoId, undefined);
        setExportProgress({
          completed: succeeded + failed,
          succeeded,
        });
      },
      onItemError: (photoId, name, reason) => {
        failed += 1;
        failedItems.push({ name, reason });
        markPhotoExportError(photoId, reason);
        setExportProgress({
          completed: succeeded + failed,
          failed,
          failedItems: [...failedItems],
        });
      },
      onComplete: () => {
        setExportProgress({
          active: false,
          done: true,
          cancelled: cancelRef.current,
          completed: succeeded + failed,
          succeeded,
          failed,
          failedItems: [...failedItems],
        });
      },
    });
  }, [
    photos,
    style,
    globalDefaults,
    exportOptions,
    setExportProgress,
    markPhotoExportError,
  ]);

  // 键盘快捷键：↑/↓ 切图，⌘E 导出当前，⇧⌘E 批量导出
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (e.shiftKey) {
          void handleExportBatch();
        } else {
          void handleExportCurrent();
        }
        return;
      }

      if (isEditing || photos.length === 0) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = photos.findIndex((p) => p.id === activePhotoId);
        if (idx === -1) {
          setActivePhoto(photos[0].id);
          return;
        }
        const nextIdx =
          e.key === 'ArrowDown'
            ? (idx + 1) % photos.length
            : (idx - 1 + photos.length) % photos.length;
        setActivePhoto(photos[nextIdx].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photos, activePhotoId, setActivePhoto, handleExportCurrent, handleExportBatch]);

  return (
    <div
      className="h-screen w-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        if (e.dataTransfer.files?.length) {
          void addFiles(e.dataTransfer.files);
        }
      }}
    >
      <TopBar
        onExportCurrent={() => void handleExportCurrent()}
        onExportBatch={() => void handleExportBatch()}
      />

      <div className="flex-1 min-h-0 flex">
        <PhotoQueue />
        <CanvasPreview />
        <InspectorPanel />
      </div>

      <ExportModal
        onCancel={() => {
          cancelRef.current = true;
        }}
      />

      {/* 导入失败/格式警告提示 Toast */}
      {importNotice && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-red-500/40 bg-zinc-950/95 backdrop-blur px-4 py-3 shadow-2xl shadow-black/60">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-zinc-100">
                {importNotice.title}
              </div>
              <ul className="mt-1 space-y-0.5 text-[11px] text-zinc-400 break-all">
                {importNotice.details.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={dismissImportNotice}
              className="p-0.5 rounded text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
              aria-label="关闭提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 全局拖拽遮罩 */}
      {draggingOver && (
        <div className="fixed inset-0 z-40 bg-zinc-950/80 backdrop-blur-sm border-2 border-dashed border-zinc-400 m-4 rounded-2xl flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="text-lg font-semibold text-zinc-100">松开鼠标即可批量导入照片</p>
            <p className="text-xs text-zinc-400 mt-1">支持多张照片或整个文件夹</p>
          </div>
        </div>
      )}
    </div>
  );
}

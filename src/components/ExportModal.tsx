import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useStore } from '../store/useStore';

interface ExportModalProps {
  onCancel: () => void;
}

export function ExportModal({ onCancel }: ExportModalProps) {
  const progress = useStore((s) => s.exportProgress);
  const resetExportProgress = useStore((s) => s.resetExportProgress);

  if (!progress.active && !progress.done) return null;

  const pct =
    progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100">
            {progress.done
              ? progress.cancelled
                ? '批量导出已取消'
                : '批量导出完成'
              : `正在批量导出（${progress.mode === 'directory' ? '直写本地文件夹' : '打包 ZIP'}）`}
          </h3>
          {progress.done && (
            <button
              type="button"
              onClick={resetExportProgress}
              className="text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 进度条 */}
        <div className="mt-4">
          <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
            <span className="truncate max-w-[260px]">
              {progress.done
                ? `成功 ${progress.succeeded} 张 · 失败 ${progress.failed} 张`
                : `正在处理：${progress.currentName}`}
            </span>
            <span>
              {progress.completed} / {progress.total} ({pct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-zinc-100 transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 失败清单 */}
        {progress.failedItems.length > 0 && (
          <div className="mt-4 max-h-32 overflow-y-auto rounded-lg bg-red-950/30 border border-red-900/50 p-2.5 space-y-1">
            {progress.failedItems.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="text-[11px] text-red-300 flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {item.name}：{item.reason}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 完成提示 */}
        {progress.done && progress.failed === 0 && !progress.cancelled && (
          <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {progress.mode === 'directory'
                ? '所有成图已写入指定文件夹（原片未受影响）。'
                : '压缩包已生成并开始下载。'}
            </span>
          </div>
        )}

        {/* 底部操作 */}
        <div className="mt-5 flex justify-end">
          {progress.done ? (
            <button
              type="button"
              onClick={resetExportProgress}
              className="h-8 px-4 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold"
            >
              完成
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="h-8 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs"
            >
              取消导出
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import {
  AlertCircle,
  CheckSquare,
  Square,
  Trash2,
} from 'lucide-react';
import { useStore } from '../store/useStore';

export function PhotoQueue() {
  const photos = useStore((s) => s.photos);
  const activePhotoId = useStore((s) => s.activePhotoId);
  const setActivePhoto = useStore((s) => s.setActivePhoto);
  const toggleSelectPhoto = useStore((s) => s.toggleSelectPhoto);
  const selectAll = useStore((s) => s.selectAll);
  const deselectAll = useStore((s) => s.deselectAll);
  const invertSelection = useStore((s) => s.invertSelection);
  const removePhoto = useStore((s) => s.removePhoto);
  const removeSelected = useStore((s) => s.removeSelected);

  const selectedCount = photos.filter((p) => p.selected).length;

  return (
    <aside className="w-60 shrink-0 border-r border-zinc-800 bg-zinc-950 flex flex-col select-none">
      {/* 队列头部 */}
      <div className="px-3 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-300">
          照片队列 <span className="text-zinc-500">({photos.length})</span>
        </span>
        {photos.length > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <button
              type="button"
              onClick={selectedCount === photos.length ? deselectAll : selectAll}
              className="hover:text-zinc-100 transition-colors"
            >
              {selectedCount === photos.length ? '全不选' : '全选'}
            </button>
            <span className="text-zinc-700">·</span>
            <button
              type="button"
              onClick={invertSelection}
              className="hover:text-zinc-100 transition-colors"
            >
              反选
            </button>
            {selectedCount > 0 && (
              <>
                <span className="text-zinc-700">·</span>
                <button
                  type="button"
                  onClick={removeSelected}
                  title="仅从列表移除，不删除原片"
                  className="hover:text-red-400 transition-colors"
                >
                  移除已选
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* 缩略图列表 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {photos.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 text-zinc-600">
            <p className="text-xs">暂无照片</p>
            <p className="text-[11px] mt-1 leading-relaxed">
              拖拽多张照片或整个文件夹到页面任意位置即可导入
            </p>
          </div>
        ) : (
          photos.map((photo) => {
            const isActive = photo.id === activePhotoId;
            return (
              <div
                key={photo.id}
                onClick={() => setActivePhoto(photo.id)}
                className={`group relative rounded-lg p-1.5 flex items-center gap-2.5 cursor-pointer transition-colors border ${
                  isActive
                    ? 'bg-zinc-800/90 border-zinc-600'
                    : 'bg-zinc-900/40 border-transparent hover:bg-zinc-900 hover:border-zinc-800'
                }`}
              >
                {/* 勾选框 */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelectPhoto(photo.id);
                  }}
                  className="shrink-0 text-zinc-400 hover:text-zinc-100 transition-colors"
                  title={photo.selected ? '取消导出勾选' : '勾选参与批量导出'}
                >
                  {photo.selected ? (
                    <CheckSquare className="w-4 h-4 text-zinc-100" />
                  ) : (
                    <Square className="w-4 h-4 text-zinc-600" />
                  )}
                </button>

                {/* 缩略图 */}
                <div className="w-11 h-11 shrink-0 rounded bg-zinc-900 overflow-hidden flex items-center justify-center border border-zinc-800">
                  <img
                    src={photo.thumbUrl}
                    alt={photo.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>

                {/* 文件名与状态 */}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-zinc-200 truncate">
                    {photo.name}
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5 flex items-center gap-1.5">
                    <span>
                      {photo.width}×{photo.height}
                    </span>
                    {photo.isCustomized && (
                      <span className="px-1 py-0.2 rounded bg-amber-500/15 text-amber-400">
                        已微调
                      </span>
                    )}
                    {!photo.hasExif && !photo.isCustomized && (
                      <span className="px-1 py-0.2 rounded bg-zinc-800 text-zinc-400">
                        无EXIF
                      </span>
                    )}
                  </div>
                  {photo.exportError && (
                    <div className="text-[10px] text-red-400 mt-0.5 flex items-center gap-1 truncate">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span className="truncate">{photo.exportError}</span>
                    </div>
                  )}
                </div>

                {/* 悬停移除按钮 */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePhoto(photo.id);
                  }}
                  title="从列表移除（不删原片）"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-zinc-700/70 text-zinc-400 hover:text-red-400 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

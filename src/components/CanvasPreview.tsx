import { useEffect, useRef, useState } from 'react';
import { Maximize2, Sparkles, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { useStore } from '../store/useStore';
import { renderFramedCanvas } from '../utils/layoutEngine';

export function CanvasPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [rendering, setRendering] = useState(false);

  const photos = useStore((s) => s.photos);
  const activePhotoId = useStore((s) => s.activePhotoId);
  const style = useStore((s) => s.style);
  const globalDefaults = useStore((s) => s.globalDefaults);
  const addFiles = useStore((s) => s.addFiles);
  const loadSamplePhoto = useStore((s) => s.loadSamplePhoto);

  const activePhoto = photos.find((p) => p.id === activePhotoId) ?? null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePhoto) return;

    let cancelled = false;
    setRendering(true);

    const img = new Image();
    img.onload = async () => {
      if (cancelled) return;
      try {
        await renderFramedCanvas(canvas, img, activePhoto, style, globalDefaults, {
          maxLongEdge: 1600,
        });
      } finally {
        if (!cancelled) setRendering(false);
      }
    };
    img.onerror = () => {
      if (!cancelled) setRendering(false);
    };
    img.src = activePhoto.previewUrl;

    return () => {
      cancelled = true;
    };
  }, [activePhoto, style, globalDefaults]);

  if (!activePhoto) {
    return (
      <main className="flex-1 bg-zinc-900/60 flex items-center justify-center p-8">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif,.hif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="max-w-md w-full rounded-2xl border border-dashed border-zinc-700/80 bg-zinc-950/60 p-10 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 mb-4">
            <Upload className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-zinc-100">
            拖入照片，批量生成画廊 EXIF 边框
          </h2>
          <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
            所有图片均在本地浏览器内解析与渲染，不上传服务器。
            <br />
            支持 JPG、PNG、WebP、HEIC，自动读取相机品牌与拍摄参数。
          </p>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors"
            >
              选择本地照片
            </button>
            <button
              type="button"
              onClick={() => void loadSamplePhoto()}
              className="h-9 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>加载 Hasselblad 示例</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 relative bg-zinc-900/70 overflow-hidden flex flex-col">
      {/* 画布滚动区 */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-8">
        <div
          className="relative transition-transform duration-150 shadow-2xl shadow-black/60"
          style={
            zoom === 'fit'
              ? { maxWidth: '100%', maxHeight: '100%' }
              : { transform: `scale(${zoom})`, transformOrigin: 'center center' }
          }
        >
          <canvas
            ref={canvasRef}
            className="block rounded-[2px]"
            style={
              zoom === 'fit'
                ? { maxWidth: 'calc(100vw - 580px)', maxHeight: 'calc(100vh - 140px)', width: 'auto', height: 'auto' }
                : { maxWidth: 'none', maxHeight: 'none', height: '72vh', width: 'auto' }
            }
          />
          {rendering && (
            <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/70 text-[10px] text-zinc-200 backdrop-blur">
              渲染中…
            </div>
          )}
        </div>
      </div>

      {/* 底部悬浮缩放与尺寸提示栏 */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-zinc-950/90 border border-zinc-800 backdrop-blur flex items-center gap-3 text-xs text-zinc-300 shadow-lg select-none">
        <span className="text-[11px] text-zinc-400">
          {activePhoto.width} × {activePhoto.height}
          {activePhoto.height > activePhoto.width ? ' · 竖构图' : ' · 横构图'}
        </span>
        <span className="text-zinc-700">|</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => {
                const cur = z === 'fit' ? 1 : z;
                return Math.max(0.5, Math.round((cur - 0.25) * 100) / 100);
              })
            }
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
            title="缩小"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom('fit')}
            className={`px-1.5 py-0.5 rounded text-[11px] transition-colors ${
              zoom === 'fit'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
            title="适应窗口"
          >
            {zoom === 'fit' ? '适应' : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => {
                const cur = z === 'fit' ? 1 : z;
                return Math.min(2.5, Math.round((cur + 0.25) * 100) / 100);
              })
            }
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
            title="放大"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoom !== 'fit' && (
            <button
              type="button"
              onClick={() => setZoom('fit')}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
              title="重置视图"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

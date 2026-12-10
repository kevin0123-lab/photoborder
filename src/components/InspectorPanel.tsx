import { useRef, useState } from 'react';
import {
  Info,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { BRAND_LIST } from '../data/brands';
import { useStore } from '../store/useStore';
import type {
  BrandId,
  FontFamilyId,
  TemplateId,
  ThemeId,
} from '../types';
import { resolveEffectiveMeta } from '../utils/layoutEngine';
import { TemplateThumbnail } from './TemplateThumbnail';

export function InspectorPanel() {
  const [tab, setTab] = useState<'info' | 'style'>('info');
  const [presetName, setPresetName] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);

  const photos = useStore((s) => s.photos);
  const activePhotoId = useStore((s) => s.activePhotoId);
  const style = useStore((s) => s.style);
  const globalDefaults = useStore((s) => s.globalDefaults);
  const exportOptions = useStore((s) => s.exportOptions);
  const presets = useStore((s) => s.presets);

  const updatePhotoOverride = useStore((s) => s.updatePhotoOverride);
  const resetPhotoOverride = useStore((s) => s.resetPhotoOverride);
  const applyAuthorAndLocationToAll = useStore((s) => s.applyAuthorAndLocationToAll);
  const updateStyle = useStore((s) => s.updateStyle);
  const updateFieldVisibility = useStore((s) => s.updateFieldVisibility);
  const resetStyle = useStore((s) => s.resetStyle);
  const updateExportOptions = useStore((s) => s.updateExportOptions);
  const savePreset = useStore((s) => s.savePreset);
  const applyPreset = useStore((s) => s.applyPreset);
  const deletePreset = useStore((s) => s.deletePreset);

  const activePhoto = photos.find((p) => p.id === activePhotoId) ?? null;
  const meta = activePhoto ? resolveEffectiveMeta(activePhoto, globalDefaults) : null;
  const isPortrait = activePhoto ? activePhoto.height > activePhoto.width : true;

  const handleCustomLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateStyle({ customLogoDataUrl: reader.result });
        if (activePhoto) {
          updatePhotoOverride(activePhoto.id, { brand: 'custom' });
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const supportsThemeSwitch = ![
    'blur-frame',
    'overlay-minimal',
    'film-strip',
    'cinema-bar',
  ].includes(style.template);

  return (
    <aside className="w-80 shrink-0 border-l border-zinc-800 bg-zinc-950 flex flex-col select-none">
      {/* 双 Tab 切换 */}
      <div className="grid grid-cols-2 border-b border-zinc-800 p-1.5 gap-1">
        <button
          type="button"
          onClick={() => setTab('info')}
          className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'info'
              ? 'bg-zinc-800 text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>照片信息</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('style')}
          className={`h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
            tab === 'style'
              ? 'bg-zinc-800 text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>画框与导出</span>
        </button>
      </div>

      {/* 内容滚动区 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'info' ? (
          activePhoto && meta ? (
            <>
              {/* 品牌 Logo */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">
                    品牌 Logo
                  </label>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="text-[11px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>自定义 PNG/SVG</span>
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleCustomLogoUpload(f);
                      e.target.value = '';
                    }}
                  />
                </div>
                <select
                  value={meta.brand}
                  onChange={(e) =>
                    updatePhotoOverride(activePhoto.id, {
                      brand: e.target.value as BrandId,
                    })
                  }
                  className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-zinc-600"
                >
                  <option value="none">不显示 / 仅回退文字</option>
                  {BRAND_LIST.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                  {style.customLogoDataUrl && (
                    <option value="custom">已上传的自定义 Logo</option>
                  )}
                </select>
              </section>

              {/* 机型与拍摄四要素 */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    拍摄参数（当前照片）
                  </span>
                  {activePhoto.isCustomized && (
                    <button
                      type="button"
                      onClick={() => resetPhotoOverride(activePhoto.id)}
                      className="text-[11px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>还原 EXIF</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">相机机型</label>
                  <input
                    type="text"
                    value={meta.model}
                    placeholder="如 Hasselblad X2D 100C"
                    onChange={(e) =>
                      updatePhotoOverride(activePhoto.id, { model: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">镜头型号</label>
                  <input
                    type="text"
                    value={meta.lens}
                    placeholder="如 XCD 55mm f/2.5V"
                    onChange={(e) =>
                      updatePhotoOverride(activePhoto.id, { lens: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">焦距</label>
                    <input
                      type="text"
                      value={
                        style.use35mmEquivalent && meta.focalLength35mm
                          ? meta.focalLength35mm
                          : meta.focalLength
                      }
                      placeholder="75mm"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, {
                          focalLength: e.target.value,
                          focalLength35mm: e.target.value,
                        })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">光圈</label>
                    <input
                      type="text"
                      value={meta.aperture}
                      placeholder="f/5.6"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, { aperture: e.target.value })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">快门</label>
                    <input
                      type="text"
                      value={meta.shutter}
                      placeholder="1/8s"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, { shutter: e.target.value })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">ISO</label>
                    <input
                      type="text"
                      value={meta.iso}
                      placeholder="ISO100"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, { iso: e.target.value })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                </div>
              </section>

              {/* 地点、时间、GPS 与摄影师署名 */}
              <section className="space-y-2.5 pt-2 border-t border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    时空信息与落款
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">拍摄日期</label>
                    <input
                      type="text"
                      value={meta.date}
                      placeholder="2026.12.06"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, { date: e.target.value })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">拍摄时间</label>
                    <input
                      type="text"
                      value={meta.time}
                      placeholder="16:39"
                      onChange={(e) =>
                        updatePhotoOverride(activePhoto.id, { time: e.target.value })
                      }
                      className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">
                    GPS 经纬度
                  </label>
                  <input
                    type="text"
                    value={meta.gps}
                    placeholder={`如 34°03'08"N 118°14'37"W`}
                    onChange={(e) =>
                      updatePhotoOverride(activePhoto.id, { gps: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">拍摄地点</label>
                  <input
                    type="text"
                    value={meta.location}
                    placeholder="如 Los Angeles"
                    onChange={(e) =>
                      updatePhotoOverride(activePhoto.id, { location: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">摄影师署名</label>
                  <input
                    type="text"
                    value={meta.author}
                    placeholder="如 Art Lasovsky"
                    onChange={(e) =>
                      updatePhotoOverride(activePhoto.id, { author: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => applyAuthorAndLocationToAll(meta.author, meta.location)}
                  className="w-full h-8 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-xs text-zinc-200 transition-colors"
                >
                  将当前「署名 + 地点」应用到全部照片
                </button>
              </section>

              {/* 字段显示开关 */}
              <section className="space-y-2 pt-2 border-t border-zinc-800/80">
                <span className="text-xs font-medium text-zinc-300">
                  字段显隐
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-zinc-300">
                  {(
                    [
                      ['logo', '品牌 Logo'],
                      ['model', '相机机型'],
                      ['focalLength', '焦距'],
                      ['aperture', '光圈'],
                      ['shutter', '快门'],
                      ['iso', 'ISO'],
                      ['location', '拍摄地点'],
                      ['date', '日期 / 时间'],
                      ['gps', 'GPS 经纬度'],
                      ['author', '摄影师署名'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-zinc-900/60 hover:bg-zinc-900 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={style.fields[key] !== false}
                        onChange={(e) =>
                          updateFieldVisibility({ [key]: e.target.checked })
                        }
                        className="rounded border-zinc-700 bg-zinc-950"
                      />
                      <span className="text-[11px]">{label}</span>
                    </label>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <div className="text-xs text-zinc-500 py-10 text-center">
              请先导入照片或加载示例样片
            </div>
          )
        ) : (
          <>
            {/* 模板选择（14 款） */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300">
                  大师画框模板
                </span>
                <button
                  type="button"
                  onClick={resetStyle}
                  className="text-[11px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>恢复默认</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['gallery-centered', '博物馆装裱', '白边卡纸压痕'],
                    ['xiaomi-leica', '徕卡大师', '红标双行与坐标'],
                    ['classic-split', '哈苏大师', '橘柱分栏与镜头'],
                    ['checkin-clock', '旅拍大时钟', '城市时刻大数字'],
                    ['overlay-minimal', '全画幅浮光', '无边取景器叠字'],
                    ['blur-frame', '氛围柔光', '同源虚化玻璃框'],
                    ['color-palette', '色彩标本', '五色矩形色卡'],
                    ['color-wheel', '五色圆标', '五枚圆形色彩标本'],
                    ['exhibition-plaque', '策展展签', '美术馆非对称铭牌'],
                    ['postcard-stamp', '旅行邮戳', '明信片双环邮戳'],
                    ['viewfinder-hud', '取景器肩屏', '曝光标尺与卡口线'],
                    ['polaroid', '典藏拍立得', '内凹相纸手写体'],
                    ['film-strip', '暗房胶片', '135 齿孔琥珀码'],
                    ['cinema-bar', '宽银幕帧', '65mm 银幕字幕'],
                  ] as [TemplateId, string, string][]
                ).map(([id, label, desc]) => {
                  const active =
                    style.template === id ||
                    (id === 'gallery-centered' && style.template === 'dark-gallery');
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateStyle({ template: id })}
                      className={`p-2 rounded-lg text-left border transition-colors flex items-center gap-2 ${
                        active
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-zinc-900/80 text-zinc-200 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900'
                      }`}
                    >
                      <TemplateThumbnail id={id} active={active} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold leading-tight truncate">
                          {label}
                        </div>
                        <div
                          className={`text-[10px] leading-tight mt-0.5 truncate ${
                            active ? 'text-zinc-600' : 'text-zinc-500'
                          }`}
                        >
                          {desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 配色主题（与模板解耦：纯白 / 曜黑 / 暖纸 / 节日红金） */}
            {supportsThemeSwitch && (
              <section className="space-y-2">
                <span className="text-xs font-medium text-zinc-300">
                  配色主题
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['light', '纯白', '#FFFFFF'],
                      ['dark', '曜黑', '#111111'],
                      ['warm', '暖纸', '#FAF7F2'],
                      ['festive', '红金', '#9E1B1B'],
                    ] as [ThemeId, string, string][]
                  ).map(([id, label, color]) => {
                    const active = (style.theme || 'light') === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          updateStyle({ theme: id, backgroundColor: color })
                        }
                        className={`h-8 rounded-md border text-[11px] flex items-center justify-center gap-1 transition-colors ${
                          active
                            ? 'border-zinc-200 bg-zinc-800 text-zinc-100 font-medium'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-zinc-500/60"
                          style={{ backgroundColor: color }}
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 留白与比例滑块 */}
            <section className="space-y-3 pt-2 border-t border-zinc-800/80">
              <span className="text-xs font-medium text-zinc-300">
                比例与排版
              </span>

              {!['xiaomi-leica', 'checkin-clock', 'overlay-minimal', 'cinema-bar'].includes(
                style.template
              ) && (
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>{isPortrait ? '竖图外边距' : '横图外边距'}</span>
                    <span className="tabular-nums">
                      {(isPortrait ? style.marginPortrait : style.marginLandscape).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={0.2}
                    value={isPortrait ? style.marginPortrait : style.marginLandscape}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateStyle(
                        isPortrait ? { marginPortrait: val } : { marginLandscape: val }
                      );
                    }}
                    className="w-full"
                  />
                </div>
              )}

              {style.template !== 'overlay-minimal' && (
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>底部信息栏高度</span>
                    <span className="tabular-nums">{style.bottomRatio.toFixed(1)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={26}
                    step={0.5}
                    value={style.bottomRatio}
                    onChange={(e) =>
                      updateStyle({ bottomRatio: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>文字与 Logo 缩放</span>
                  <span className="tabular-nums">{Math.round(style.fontScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  value={style.fontScale}
                  onChange={(e) =>
                    updateStyle({ fontScale: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">字体风格</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['sans', '现代无衬线'],
                      ['serif', '画廊衬线'],
                      ['mono', '胶片等宽'],
                    ] as [FontFamilyId, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateStyle({ fontFamily: id })}
                      className={`h-7 rounded text-[11px] border transition-colors ${
                        style.fontFamily === id
                          ? 'bg-zinc-800 border-zinc-500 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="text-[11px] text-zinc-300">优先显示 35mm 等效焦距</span>
                <input
                  type="checkbox"
                  checked={style.use35mmEquivalent}
                  onChange={(e) =>
                    updateStyle({ use35mmEquivalent: e.target.checked })
                  }
                  className="rounded border-zinc-700 bg-zinc-950"
                />
              </label>
            </section>

            {/* 导出参数 */}
            <section className="space-y-2.5 pt-2 border-t border-zinc-800/80">
              <span className="text-xs font-medium text-zinc-300">
                导出设置
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">格式</label>
                  <select
                    value={exportOptions.format}
                    onChange={(e) =>
                      updateExportOptions({
                        format: e.target.value as 'image/jpeg' | 'image/png' | 'image/webp',
                      })
                    }
                    className="w-full h-8 px-2 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                  >
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/png">PNG（无损）</option>
                    <option value="image/webp">WebP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">输出尺寸</label>
                  <select
                    value={exportOptions.maxLongEdge}
                    onChange={(e) =>
                      updateExportOptions({
                        maxLongEdge: Number(e.target.value) as 0 | 2048 | 3840,
                      })
                    }
                    className="w-full h-8 px-2 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
                  >
                    <option value={0}>原图分辨率</option>
                    <option value={3840}>长边 3840px (4K)</option>
                    <option value={2048}>长边 2048px (社媒)</option>
                  </select>
                </div>
              </div>

              {exportOptions.format !== 'image/png' && (
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>导出画质</span>
                    <span>{Math.round(exportOptions.quality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1}
                    step={0.01}
                    value={exportOptions.quality}
                    onChange={(e) =>
                      updateExportOptions({ quality: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  命名模板（支持 {'{name}'} {'{model}'} {'{date}'} {'{index}'}）
                </label>
                <input
                  type="text"
                  value={exportOptions.filenameTemplate}
                  onChange={(e) =>
                    updateExportOptions({ filenameTemplate: e.target.value })
                  }
                  className="w-full h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-zinc-600"
                />
              </div>
            </section>

            {/* 我的预设 */}
            <section className="space-y-2 pt-2 border-t border-zinc-800/80">
              <span className="text-xs font-medium text-zinc-300">
                样式预设
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={presetName}
                  placeholder="输入预设名称…"
                  onChange={(e) => setPresetName(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-md bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!presetName.trim()) return;
                    savePreset(presetName);
                    setPresetName('');
                  }}
                  className="h-8 px-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-100 flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>保存</span>
                </button>
              </div>
              {presets.length > 0 && (
                <div className="space-y-1">
                  {presets.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-800 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className="text-left flex-1 truncate text-zinc-200 hover:text-white"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePreset(p.id)}
                        className="text-zinc-500 hover:text-red-400 ml-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}

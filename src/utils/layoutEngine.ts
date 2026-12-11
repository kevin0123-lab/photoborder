import { getBrandLogoImage, isBrandBadge } from '../data/brands';
import type {
  BrandId,
  ExifMeta,
  FontFamilyId,
  FrameStyle,
  GlobalDefaults,
  PhotoItem,
  ThemeId,
} from '../types';
import { extractPaletteSwatches, type PaletteSwatch } from './colorExtractor';

export function resolveEffectiveMeta(
  photo: PhotoItem,
  globalDefaults: GlobalDefaults
): ExifMeta {
  const base = photo.exif;
  const ov = photo.overrides;
  return {
    brand: ov.brand !== undefined ? ov.brand : base.brand,
    make: ov.make !== undefined ? ov.make : base.make,
    model: ov.model !== undefined ? ov.model : base.model,
    lens: ov.lens !== undefined ? ov.lens : base.lens,
    focalLength: ov.focalLength !== undefined ? ov.focalLength : base.focalLength,
    focalLength35mm:
      ov.focalLength35mm !== undefined ? ov.focalLength35mm : base.focalLength35mm,
    aperture: ov.aperture !== undefined ? ov.aperture : base.aperture,
    shutter: ov.shutter !== undefined ? ov.shutter : base.shutter,
    iso: ov.iso !== undefined ? ov.iso : base.iso,
    date: ov.date !== undefined ? ov.date : base.date,
    time: ov.time !== undefined ? ov.time : base.time,
    gps: ov.gps !== undefined ? ov.gps : base.gps,
    location:
      ov.location !== undefined
        ? ov.location
        : base.location || globalDefaults.location,
    author:
      ov.author !== undefined ? ov.author : base.author || globalDefaults.author,
  };
}

export interface ThemePalette {
  bg: string;
  text: string;
  subText: string;
  divider: string;
  isDark: boolean;
}

export function resolveThemePalette(theme: ThemeId, customBg?: string): ThemePalette {
  switch (theme) {
    case 'dark':
      return {
        bg: '#0E0E10',
        text: '#F4F4F5',
        subText: '#A4A4AC',
        divider: 'rgba(244, 244, 245, 0.28)',
        isDark: true,
      };
    case 'warm':
      return {
        bg: '#F6F2EA',
        text: '#231E18',
        subText: '#686056',
        divider: 'rgba(35, 30, 24, 0.20)',
        isDark: false,
      };
    case 'festive':
      return {
        bg: '#7A1619',
        text: '#F2D388',
        subText: 'rgba(242, 211, 136, 0.74)',
        divider: 'rgba(242, 211, 136, 0.36)',
        isDark: true,
      };
    case 'light':
    default:
      return {
        bg: customBg && customBg.toUpperCase() !== '#FFFFFF' ? customBg : '#FAF9F6',
        text: '#161618',
        subText: '#5E5E64',
        divider: '#CCCCCC',
        isDark: false,
      };
  }
}

function getFontStack(family: FontFamilyId): string {
  switch (family) {
    case 'serif':
      return '"Cormorant Garamond", Georgia, "Songti SC", "Noto Serif SC", "SimSun", serif';
    case 'mono':
      return '"SF Mono", ui-monospace, Menlo, Monaco, Consolas, "Microsoft YaHei", monospace';
    case 'sans':
    default:
      return '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif';
  }
}

const EDITORIAL_SERIF_STACK =
  '"Cormorant Garamond", Georgia, "Songti SC", "Noto Serif SC", "SimSun", serif';
const MONO_STACK = '"SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace';

let fontsReadyPromise: Promise<void> | null = null;

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  if (!fontsReadyPromise) {
    fontsReadyPromise = Promise.race([
      document.fonts.ready.then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 1200)),
    ]);
  }
  await fontsReadyPromise;
}

/* ===========================
 * 光学文本与单元规范化工具
 * =========================== */
function formatOpticalIso(iso: string): string {
  if (!iso) return '';
  return iso.replace(/^ISO\s*(\d+)/i, 'ISO $1').trim();
}

function formatDmsPrimes(gps: string): string {
  if (!gps) return '';
  return gps.replace(/'/g, '′').replace(/"/g, '″');
}

/**
 * 保留光学标准小写单位（mm、f/、s），避免粗暴 toUpperCase 产生 55MM / 1/125S / F/2.5。
 */
function uppercaseKeepingOpticalUnits(text: string): string {
  if (!text) return '';
  const tokens = text.split(/(\s+)/);
  return tokens
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok)) return tok;
      if (/^f\/[\d.]+v?$/i.test(tok)) {
        return tok.replace(/^F\//, 'f/').replace(/V$/, 'V');
      }
      if (/^\d+(\.\d+)?mm$/i.test(tok)) {
        return tok.toLowerCase();
      }
      if (/^(\d+\/)?\d+(\.\d+)?s$/i.test(tok)) {
        return tok.toLowerCase();
      }
      return tok.toUpperCase();
    })
    .join('');
}

function makeFontString(
  weight: string | number,
  sizePx: number,
  stack: string,
  italic = false
): string {
  return `${italic ? 'italic ' : ''}${weight} ${sizePx.toFixed(2)}px ${stack}`;
}

function measureTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  if (!text) return 0;
  const chars = Array.from(text);
  if (chars.length <= 1 || Math.abs(letterSpacingPx) < 0.01) {
    return ctx.measureText(text).width;
  }
  let total = 0;
  for (let i = 0; i < chars.length; i += 1) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += letterSpacingPx;
  }
  return total;
}

interface DrawTrackedOpts {
  weight?: string | number;
  size: number;
  stack: string;
  italic?: boolean;
  color: string;
  align?: 'left' | 'center' | 'right';
  baseline?: CanvasTextBaseline;
  trackingEm?: number;
  maxWidth?: number;
  minSize?: number;
}

function fitTrackedFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: DrawTrackedOpts
): { finalSize: number; letterSpacing: number; totalWidth: number } {
  const trackingEm = opts.trackingEm ?? 0;
  let size = opts.size;
  const minSize = opts.minSize ?? Math.max(7.5, size * 0.55);

  ctx.font = makeFontString(opts.weight ?? 400, size, opts.stack, opts.italic);
  let spacing = size * trackingEm;
  let width = measureTrackedText(ctx, text, spacing);

  if (opts.maxWidth && opts.maxWidth > 0 && width > opts.maxWidth) {
    const ratio = opts.maxWidth / width;
    size = Math.max(minSize, size * ratio);
    ctx.font = makeFontString(opts.weight ?? 400, size, opts.stack, opts.italic);
    spacing = size * trackingEm;
    width = measureTrackedText(ctx, text, spacing);
  }

  return { finalSize: size, letterSpacing: spacing, totalWidth: width };
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: DrawTrackedOpts
): number {
  if (!text) return 0;
  const { letterSpacing, totalWidth } = fitTrackedFontSize(ctx, text, opts);
  const align = opts.align ?? 'left';

  ctx.fillStyle = opts.color;
  ctx.textBaseline = opts.baseline ?? 'middle';
  ctx.textAlign = 'left';

  let startX = x;
  if (align === 'center') {
    startX = x - totalWidth / 2;
  } else if (align === 'right') {
    startX = x - totalWidth;
  }

  const chars = Array.from(text);
  if (chars.length <= 1 || Math.abs(letterSpacing) < 0.01) {
    ctx.fillText(text, startX, y);
    return totalWidth;
  }

  let cursor = startX;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + letterSpacing;
  }
  return totalWidth;
}

/* ===========================
 * 材质纹理与画面亮度分析工具
 * =========================== */
const paperGrainCache = new Map<string, HTMLCanvasElement>();

function getPaperGrainTile(isDark: boolean, alpha: number): HTMLCanvasElement {
  const key = `${isDark ? 'd' : 'l'}:${alpha.toFixed(3)}`;
  const cached = paperGrainCache.get(key);
  if (cached) return cached;

  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tCtx = tile.getContext('2d');
  if (tCtx) {
    const img = tCtx.createImageData(size, size);
    const data = img.data;
    let seed = isDark ? 918273 : 135791;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const alphaByte = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
    for (let i = 0; i < data.length; i += 4) {
      const n = nextRand();
      const tone = isDark ? Math.round(205 + n * 50) : Math.round(20 + n * 55);
      data[i] = tone;
      data[i + 1] = tone - 2;
      data[i + 2] = tone - 4;
      data[i + 3] = Math.round(alphaByte * (0.35 + n * 0.65));
    }
    tCtx.putImageData(img, 0, 0);
  }
  paperGrainCache.set(key, tile);
  return tile;
}

function applyPaperGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isDark: boolean,
  alpha: number
) {
  const tile = getPaperGrainTile(isDark, alpha);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function analyzeRegionLuminance(
  source: HTMLImageElement | ImageBitmap,
  region: { rx: number; ry: number; rw: number; rh: number }
): number {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!srcW || !srcH) return 110;

  const sample = 24;
  const canvas = document.createElement('canvas');
  canvas.width = sample;
  canvas.height = sample;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 110;

  const sx = Math.max(0, Math.round(srcW * region.rx));
  const sy = Math.max(0, Math.round(srcH * region.ry));
  const sw = Math.max(1, Math.round(srcW * region.rw));
  const sh = Math.max(1, Math.round(srcH * region.rh));
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sample, sample);
  const { data } = ctx.getImageData(0, 0, sample, sample);
  canvas.width = 0;
  canvas.height = 0;

  let lumSum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    count += 1;
  }
  return count > 0 ? lumSum / count : 110;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function computeFittedLogoSize(
  logoImg: HTMLImageElement,
  targetH: number,
  maxW: number
): { w: number; h: number } {
  const aspect = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
  let w = targetH * aspect;
  let h = targetH;
  if (w > maxW && maxW > 0) {
    w = maxW;
    h = w / aspect;
  }
  return { w, h };
}

export interface RenderOptions {
  /** 导出时限制照片+边框长边像素上限；0 表示保持原图像素 */
  maxLongEdge?: number;
}

/**
 * 统一布局与 Canvas 2D 渲染引擎（预览与高清导出共用同一套坐标比例）。
 */
export async function renderFramedCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | ImageBitmap,
  photo: PhotoItem,
  style: FrameStyle,
  globalDefaults: GlobalDefaults,
  options: RenderOptions = {}
): Promise<void> {
  await ensureFontsLoaded();

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!srcW || !srcH) return;

  const isPortrait = srcH > srcW;
  const isLandscape = srcW > srcH * 1.12;
  const marginPct = isPortrait ? style.marginPortrait : style.marginLandscape;
  const shortSide = Math.min(srcW, srcH);

  // 兼容旧版 localStorage 中保存的 dark-gallery
  const effectiveTemplate =
    style.template === 'dark-gallery' ? 'gallery-centered' : style.template;
  const effectiveTheme: ThemeId =
    style.template === 'dark-gallery' ? 'dark' : style.theme || 'light';

  // 根据不同模板计算外框几何比例
  let marginX = Math.round(shortSide * (marginPct / 100));
  let marginTop = marginX;
  let bottomBar = Math.round(shortSide * (style.bottomRatio / 100));

  if (effectiveTemplate === 'gallery-centered') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.042));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.165));
  } else if (effectiveTemplate === 'xiaomi-leica') {
    marginX = 0;
    marginTop = 0;
    bottomBar = Math.max(Math.round(shortSide * 0.135), Math.round(bottomBar * 0.88));
  } else if (effectiveTemplate === 'classic-split') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.038));
    marginTop = marginX;
    bottomBar = Math.max(Math.round(shortSide * 0.155), Math.round(bottomBar * 0.94));
  } else if (effectiveTemplate === 'checkin-clock') {
    marginX = 0;
    marginTop = 0;
    bottomBar = Math.max(Math.round(shortSide * 0.148), Math.round(bottomBar * 0.94));
  } else if (effectiveTemplate === 'overlay-minimal') {
    marginX = 0;
    marginTop = 0;
    bottomBar = 0;
  } else if (effectiveTemplate === 'blur-frame') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.068));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.18));
  } else if (effectiveTemplate === 'color-palette') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.038));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.215));
  } else if (effectiveTemplate === 'color-wheel') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.046));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.232));
  } else if (effectiveTemplate === 'exhibition-plaque') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.052));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.215));
  } else if (effectiveTemplate === 'postcard-stamp') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.044));
    marginTop = marginX;
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.205));
  } else if (effectiveTemplate === 'viewfinder-hud') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.044));
    marginTop = Math.max(marginX, Math.round(shortSide * 0.052));
    bottomBar = Math.max(bottomBar, Math.round(shortSide * 0.185));
  } else if (effectiveTemplate === 'polaroid') {
    marginX = Math.max(marginX, Math.round(shortSide * 0.062));
    marginTop = marginX;
    // 严格确保 SX-70 拍立得下巴宽度 >= 2.95× 侧边框（横图与竖图皆保持真实比例）
    bottomBar = Math.max(
      bottomBar,
      Math.round(shortSide * 0.23),
      Math.round(marginX * 2.95)
    );
  } else if (effectiveTemplate === 'film-strip') {
    marginX = Math.round(shortSide * 0.028);
    marginTop = Math.round(shortSide * 0.118);
    bottomBar = Math.round(shortSide * 0.128);
  } else if (effectiveTemplate === 'cinema-bar') {
    marginX = 0;
    marginTop = Math.round(shortSide * 0.105);
    bottomBar = Math.max(Math.round(shortSide * 0.145), Math.round(bottomBar * 0.88));
  }

  let drawW = srcW;
  let drawH = srcH;
  const totalW = drawW + marginX * 2;
  const totalH = drawH + marginTop + bottomBar;

  let scale = 1;
  if (options.maxLongEdge && options.maxLongEdge > 0) {
    const longest = Math.max(totalW, totalH);
    if (longest > options.maxLongEdge) {
      scale = options.maxLongEdge / longest;
    }
  }

  drawW = Math.max(1, Math.round(drawW * scale));
  drawH = Math.max(1, Math.round(drawH * scale));
  marginX = Math.round(marginX * scale);
  marginTop = Math.round(marginTop * scale);
  bottomBar =
    effectiveTemplate === 'overlay-minimal'
      ? 0
      : Math.max(24, Math.round(bottomBar * scale));

  const finalW = drawW + marginX * 2;
  const finalH = drawH + marginTop + bottomBar;

  canvas.width = finalW;
  canvas.height = finalH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 解析有效元数据与光学参数拼接
  const meta = resolveEffectiveMeta(photo, globalDefaults);
  const focalText =
    style.use35mmEquivalent && meta.focalLength35mm
      ? meta.focalLength35mm
      : meta.focalLength;

  const formattedIso = formatOpticalIso(meta.iso);
  const specParts: string[] = [];
  if (style.fields.focalLength && focalText) specParts.push(focalText);
  if (style.fields.aperture && meta.aperture) specParts.push(meta.aperture);
  if (style.fields.shutter && meta.shutter) specParts.push(meta.shutter);
  if (style.fields.iso && formattedIso) specParts.push(formattedIso);

  const specDotted = specParts.join(' · ');
  const specSpaced = specParts.join('  ');

  const rawSpecParts: string[] = [];
  if (style.fields.focalLength && focalText) rawSpecParts.push(focalText);
  if (style.fields.aperture && meta.aperture) rawSpecParts.push(meta.aperture);
  if (style.fields.shutter && meta.shutter) rawSpecParts.push(meta.shutter);
  if (style.fields.iso && meta.iso) rawSpecParts.push(meta.iso);
  const xiaomiSpecDotted = rawSpecParts.join(' · ');

  const showLocation = style.fields.location ?? style.fields.rightSlot ?? true;
  const showDate = style.fields.date ?? style.fields.rightSlot ?? true;
  const showGps = style.fields.gps !== false;

  const dateText = showDate ? meta.date : '';
  const timeText = showDate ? meta.time : '';
  const dateTimeText = [dateText, timeText].filter(Boolean).join(' ');
  const locationText = showLocation ? meta.location : '';
  const gpsText = showGps ? formatDmsPrimes(meta.gps) : '';

  // 由独立的「拍摄地点」与「日期 / 时间」开关直接驱动，不再受旧版 rightSlotMode 互斥限制
  const rightSlotText = [locationText, dateText].filter(Boolean).join(' · ');

  const modelText = style.fields.model ? meta.model : '';
  const lensText = style.fields.model ? meta.lens : '';
  const authorText = style.fields.author ? meta.author : '';

  const themePalette = resolveThemePalette(effectiveTheme, style.backgroundColor);
  const forceDarkCanvas =
    effectiveTemplate === 'blur-frame' ||
    effectiveTemplate === 'overlay-minimal' ||
    effectiveTemplate === 'film-strip' ||
    effectiveTemplate === 'cinema-bar';

  const textColor = forceDarkCanvas ? '#F8F8FA' : themePalette.text;
  const subTextColor = forceDarkCanvas
    ? 'rgba(248, 248, 250, 0.78)'
    : themePalette.subText;
  const dividerColor = forceDarkCanvas
    ? 'rgba(255, 255, 255, 0.34)'
    : themePalette.divider;
  const isFestive = !forceDarkCanvas && effectiveTheme === 'festive';

  const resolvedBrand: BrandId =
    style.customLogoDataUrl && meta.brand === 'custom'
      ? 'custom'
      : meta.brand === 'auto'
        ? 'none'
        : meta.brand;

  const badgeBrand = isBrandBadge(resolvedBrand);
  const landscapeBoost = isLandscape ? 1.12 : 1.0;

  // 在窄竖屏或有文字重叠风险的模板中启用紧凑图标版（如 Hasselblad 独立 H 标）
  const useCompactLogo =
    resolvedBrand === 'hasselblad' &&
    ((effectiveTemplate === 'xiaomi-leica' && isPortrait) ||
      (effectiveTemplate === 'checkin-clock' && isPortrait) ||
      (effectiveTemplate === 'viewfinder-hud' && isPortrait) ||
      (effectiveTemplate === 'overlay-minimal' &&
        modelText.toLowerCase().includes('hasselblad')));

  const logoImg = style.fields.logo
    ? await getBrandLogoImage(
        resolvedBrand,
        textColor,
        style.customLogoDataUrl,
        meta.make,
        isFestive,
        useCompactLogo
      )
    : null;

  const fontStack = getFontStack(style.fontFamily);
  const barTop = marginTop + drawH;

  // 5. 全画幅浮光（无边框悬浮）
  if (effectiveTemplate === 'overlay-minimal') {
    drawOverlayMinimalTemplate(ctx, source, {
      drawW,
      drawH,
      fontStack,
      fontScale: style.fontScale,
      logoImg,
      isBadge: badgeBrand || useCompactLogo,
      modelText,
      specString: specDotted,
      dateTimeText,
      locationText,
      gpsText,
      authorText,
    });
    return;
  }

  // 6. 氛围柔光（同源模糊玻璃框）
  if (effectiveTemplate === 'blur-frame') {
    drawBlurFrameTemplate(ctx, source, {
      finalW,
      finalH,
      marginX,
      marginTop,
      drawW,
      drawH,
      barTop,
      bottomBar,
      textColor,
      subTextColor,
      dividerColor,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand,
      logoImg,
      modelText,
      specString: specDotted,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 9. 暗房胶片（135 齿孔底片）
  if (effectiveTemplate === 'film-strip') {
    drawFilmStripTemplate(ctx, source, {
      finalW,
      finalH,
      marginX,
      marginTop,
      drawW,
      drawH,
      barTop,
      bottomBar,
      isLandscape,
      fontScale: style.fontScale,
      modelText,
      specString: specSpaced,
      rightSlotText,
      dateText,
      gpsText,
      authorText,
    });
    return;
  }

  // 10. 宽银幕帧（65mm 电影遮幅）
  if (effectiveTemplate === 'cinema-bar') {
    drawCinemaBarTemplate(ctx, source, {
      finalW,
      finalH,
      marginTop,
      drawW,
      drawH,
      barTop,
      bottomBar,
      fontStack,
      fontScale: style.fontScale,
      modelText,
      lensText,
      specString: specDotted,
      dateText,
      rightSlotText,
      gpsText,
      authorText,
      locationText,
    });
    return;
  }

  // 常规相纸/画框背景填充 + 细腻纸纹
  let bgColor = themePalette.bg;
  if (
    (effectiveTemplate === 'polaroid' || effectiveTemplate === 'postcard-stamp') &&
    effectiveTheme === 'light' &&
    bgColor === '#FAF9F6'
  ) {
    bgColor = effectiveTemplate === 'postcard-stamp' ? '#F7F4EE' : '#F5F2EB';
  }

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, finalW, finalH);

  if (effectiveTemplate === 'polaroid' || effectiveTemplate === 'postcard-stamp') {
    applyPaperGrain(ctx, finalW, finalH, themePalette.isDark, 0.024);
  } else if (
    effectiveTemplate === 'gallery-centered' ||
    effectiveTemplate === 'color-palette' ||
    effectiveTemplate === 'color-wheel' ||
    effectiveTemplate === 'exhibition-plaque' ||
    effectiveTemplate === 'classic-split'
  ) {
    applyPaperGrain(
      ctx,
      finalW,
      finalH,
      themePalette.isDark,
      themePalette.isDark ? 0.022 : 0.018
    );
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, marginX, marginTop, drawW, drawH);

  // 2. 徕卡大师（小米徕卡双行）
  if (effectiveTemplate === 'xiaomi-leica') {
    ctx.strokeStyle = isFestive
      ? 'rgba(242, 211, 136, 0.28)'
      : themePalette.isDark
        ? 'rgba(255, 255, 255, 0.09)'
        : 'rgba(0, 0, 0, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barTop + 0.5);
    ctx.lineTo(finalW, barTop + 0.5);
    ctx.stroke();

    drawXiaomiLeicaBar(ctx, {
      barTop,
      bottomBar,
      drawW,
      textColor,
      subTextColor,
      dividerColor,
      fontStack,
      fontScale: style.fontScale,
      isBadge: badgeBrand || useCompactLogo,
      logoImg,
      modelText,
      subLeftText: dateTimeText || lensText,
      specString: xiaomiSpecDotted,
      gpsOrFallback: [locationText, gpsText].filter(Boolean).join(' · ') || authorText,
    });
    return;
  }

  // 4. 旅拍大时钟（Citywalk Timepiece）
  if (effectiveTemplate === 'checkin-clock') {
    ctx.strokeStyle = themePalette.isDark
      ? 'rgba(255, 255, 255, 0.09)'
      : 'rgba(0, 0, 0, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barTop + 0.5);
    ctx.lineTo(finalW, barTop + 0.5);
    ctx.stroke();

    drawCheckinClockBar(ctx, {
      barTop,
      bottomBar,
      drawW,
      isPortrait,
      textColor,
      subTextColor,
      dividerColor,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand || useCompactLogo,
      logoImg,
      timeText: meta.time || '16:39',
      dateText,
      locationText,
      gpsText,
      authorText,
      modelText,
      specString: specDotted,
    });
    return;
  }

  // 8. 典藏拍立得（SX-70 Recessed Photo Well）
  if (effectiveTemplate === 'polaroid') {
    drawPolaroidPhotoWell(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
    drawPolaroidBar(ctx, {
      barTop,
      bottomBar,
      finalW,
      drawW,
      textColor,
      subTextColor,
      fontScale: style.fontScale,
      landscapeBoost,
      modelText,
      specString: specDotted,
      dateText,
      locationText,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 7. 色彩标本（Chromatic Specimen）
  if (effectiveTemplate === 'color-palette') {
    const swatches = extractPaletteSwatches(source, 5);
    drawColorPaletteBar(ctx, {
      barTop,
      bottomBar,
      marginX,
      finalW,
      drawW,
      textColor,
      subTextColor,
      dividerColor,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand,
      swatches,
      logoImg,
      modelText,
      specString: specDotted,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 11. 五色圆标（Pigment Dots Specimen）
  if (effectiveTemplate === 'color-wheel') {
    drawMuseumMatBevel(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
    const swatches = extractPaletteSwatches(source, 5);
    drawColorWheelBar(ctx, {
      barTop,
      bottomBar,
      marginX,
      drawW,
      bgColor,
      textColor,
      subTextColor,
      dividerColor,
      isDark: themePalette.isDark,
      isFestive,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand || useCompactLogo,
      swatches,
      logoImg,
      modelText,
      specString: specDotted,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 12. 策展展签（Archival Wall Plaque）
  if (effectiveTemplate === 'exhibition-plaque') {
    drawMuseumMatBevel(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
    drawExhibitionPlaqueBar(ctx, {
      barTop,
      bottomBar,
      marginX,
      drawW,
      textColor,
      subTextColor,
      dividerColor,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand || useCompactLogo,
      logoImg,
      modelText,
      lensText,
      specString: specDotted,
      dateText,
      locationText,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 13. 旅行邮戳（Postcard & Postmark）
  if (effectiveTemplate === 'postcard-stamp') {
    drawMuseumPrintHairline(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
    drawPostcardStampBar(ctx, {
      barTop,
      bottomBar,
      marginX,
      drawW,
      textColor,
      subTextColor,
      isDark: themePalette.isDark,
      isFestive,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      modelText,
      lensText,
      specString: specDotted,
      dateText,
      timeText,
      gpsText,
      locationText,
      rightSlotText,
      authorText,
    });
    return;
  }

  // 14. 取景器肩屏（Optical Viewfinder & Top LCD）
  if (effectiveTemplate === 'viewfinder-hud') {
    drawViewfinderHudTemplate(ctx, {
      marginX,
      marginTop,
      drawW,
      drawH,
      barTop,
      bottomBar,
      textColor,
      subTextColor,
      dividerColor,
      isDark: themePalette.isDark,
      isFestive,
      brandId: resolvedBrand,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand || useCompactLogo,
      logoImg,
      modelText,
      lensText,
      specSpaced,
      dateTimeText,
      rightSlotText: locationText,
      gpsText,
      authorText,
    });
    return;
  }

  // 3. 哈苏大师（Hasselblad Master）
  if (effectiveTemplate === 'classic-split') {
    drawMuseumPrintHairline(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
    drawHasselbladMasterBar(ctx, {
      barTop,
      bottomBar,
      margin: marginX,
      drawW,
      drawH,
      isPortrait,
      textColor,
      subTextColor,
      fontStack,
      fontScale: style.fontScale,
      landscapeBoost,
      isBadge: badgeBrand,
      logoImg,
      brandId: resolvedBrand,
      isFestive,
      modelText,
      lensText,
      specString: specDotted,
      rightSlotText,
      gpsText,
      authorText,
    });
    return;
  }

  // 1. 博物馆装裱（Museum Mat）
  drawMuseumMatBevel(ctx, marginX, marginTop, drawW, drawH, themePalette.isDark);
  drawGalleryCenteredBar(ctx, {
    barTop,
    bottomBar,
    finalW,
    drawW,
    textColor,
    subTextColor,
    dividerColor,
    fontStack,
    fontScale: style.fontScale,
    landscapeBoost,
    isBadge: badgeBrand,
    logoImg,
    modelText,
    specString: specDotted,
    rightSlotText,
    gpsText,
    authorText,
  });
}

/* ===========================
 * 1. 博物馆装裱（Museum Mat）
 * =========================== */
function drawMuseumPrintHairline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isDark: boolean
) {
  const shortSide = Math.min(w, h);
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = Math.max(1, shortSide * 0.00085);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();
}

function drawMuseumMatBevel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isDark: boolean
) {
  const shortSide = Math.min(w, h);
  ctx.save();
  // 画面窗口内侧微弱上左凹影 + 下右微高光（卡纸厚度的极克制物理暗示）
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.09)';
  ctx.lineWidth = Math.max(1, shortSide * 0.0009);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  if (!isDark) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w + 0.5, y);
    ctx.lineTo(x + w + 0.5, y + h + 0.5);
    ctx.lineTo(x, y + h + 0.5);
    ctx.stroke();
  }

  // 极其克制的卡纸斜切压痕外框
  const bevelOffset = Math.max(4, Math.round(shortSide * 0.0075));
  if (x > bevelOffset + 5 && y > bevelOffset + 5) {
    ctx.strokeStyle = isDark
      ? 'rgba(255, 255, 255, 0.045)'
      : 'rgba(0, 0, 0, 0.036)';
    ctx.lineWidth = Math.max(0.75, shortSide * 0.00065);
    ctx.strokeRect(
      x - bevelOffset + 0.5,
      y - bevelOffset + 0.5,
      w + bevelOffset * 2 - 1,
      h + bevelOffset * 2 - 1
    );
  }
  ctx.restore();
}

interface GalleryBarParams {
  barTop: number;
  bottomBar: number;
  finalW: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  modelText: string;
  specString: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawGalleryCenteredBar(ctx: CanvasRenderingContext2D, p: GalleryBarParams) {
  const {
    barTop,
    bottomBar,
    finalW,
    drawW,
    textColor,
    subTextColor,
    dividerColor,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    logoImg,
    modelText,
    specString,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const centerX = finalW / 2;
  const maxTextWidth = drawW * 0.92;
  const segments = [modelText, specString, rightSlotText, gpsText ?? ''].filter((s) => s.trim().length > 0);
  const hasLogo = Boolean(logoImg);
  const hasMeta = segments.length > 0;
  const hasAuthor = authorText.trim().length > 0;

  if (!hasLogo && !hasMeta && !hasAuthor) return;

  const effScale = fontScale * landscapeBoost;
  let metaFontSize = Math.max(9.5, bottomBar * 0.086 * effScale);
  const authorFontSize = Math.max(9, metaFontSize * 0.98);
  const baseLogoH = Math.max(13, bottomBar * 0.165 * effScale);
  const logoHeight = isBadge ? baseLogoH * 1.24 : baseLogoH;

  const measureMetaRow = (size: number) => {
    const gapX = size * 1.16;
    const trackingEm = 0.04;
    const widths = segments.map((seg, idx) => {
      ctx.font = makeFontString(idx === 0 && modelText ? 500 : 400, size, fontStack);
      return measureTrackedText(ctx, seg, size * trackingEm);
    });
    const totalSegW = widths.reduce((sum, w) => sum + w, 0);
    const dividersW = Math.max(0, segments.length - 1) * (gapX * 2 + 1);
    return { widths, totalW: totalSegW + dividersW, gapX, trackingEm };
  };

  let rowMetrics = measureMetaRow(metaFontSize);
  if (hasMeta && rowMetrics.totalW > maxTextWidth) {
    const shrink = maxTextWidth / rowMetrics.totalW;
    metaFontSize = Math.max(7.5, metaFontSize * shrink);
    rowMetrics = measureMetaRow(metaFontSize);
  }

  const logoToMetaGap = hasLogo && (hasMeta || hasAuthor) ? bottomBar * 0.145 : 0;
  const metaToAuthorGap = hasMeta && hasAuthor ? bottomBar * 0.095 : 0;

  const totalContentH =
    (hasLogo ? logoHeight : 0) +
    logoToMetaGap +
    (hasMeta ? metaFontSize : 0) +
    metaToAuthorGap +
    (hasAuthor ? authorFontSize : 0);

  // 光学垂直居中（0.42 平衡比，确保底部呼吸感略大于顶部留白）
  let cursorY = barTop + (bottomBar - totalContentH) * 0.42;

  if (hasLogo && logoImg) {
    const fitted = computeFittedLogoSize(logoImg, logoHeight, drawW * 0.38);
    const drawY = cursorY + (logoHeight - fitted.h) / 2;
    ctx.drawImage(logoImg, centerX - fitted.w / 2, drawY, fitted.w, fitted.h);
    cursorY += logoHeight + logoToMetaGap;
  }

  if (hasMeta) {
    const rowY = cursorY + metaFontSize / 2;
    let x = centerX - rowMetrics.totalW / 2;

    segments.forEach((seg, idx) => {
      const weight = idx === 0 && modelText ? 500 : 400;
      const color = idx === 0 && modelText ? textColor : subTextColor;
      drawTrackedText(ctx, seg, x, rowY, {
        weight,
        size: metaFontSize,
        stack: fontStack,
        color: idx === 1 ? textColor : color,
        align: 'left',
        trackingEm: rowMetrics.trackingEm,
      });
      x += rowMetrics.widths[idx];

      if (idx < segments.length - 1) {
        const lineX = Math.round(x + rowMetrics.gapX) + 0.5;
        const lineH = metaFontSize * 1.12;
        ctx.strokeStyle = dividerColor;
        ctx.lineWidth = Math.max(0.85, metaFontSize * 0.06);
        ctx.beginPath();
        ctx.moveTo(lineX, rowY - lineH / 2);
        ctx.lineTo(lineX, rowY + lineH / 2);
        ctx.stroke();
        x += rowMetrics.gapX * 2 + 1;
      }
    });

    cursorY += metaFontSize + metaToAuthorGap;
  }

  if (hasAuthor) {
    drawTrackedText(ctx, authorText, centerX, cursorY + authorFontSize / 2, {
      weight: 500,
      italic: true,
      size: authorFontSize,
      stack: EDITORIAL_SERIF_STACK,
      color: subTextColor,
      align: 'center',
      trackingEm: 0.055,
      maxWidth: maxTextWidth,
    });
  }
}

/* ===========================
 * 2. 徕卡大师（Xiaomi × Leica 双行）
 * =========================== */
interface XiaomiLeicaParams {
  barTop: number;
  bottomBar: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  fontStack: string;
  fontScale: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  modelText: string;
  subLeftText: string;
  specString: string;
  gpsOrFallback: string;
}

function drawXiaomiLeicaBar(ctx: CanvasRenderingContext2D, p: XiaomiLeicaParams) {
  const {
    barTop,
    bottomBar,
    drawW,
    textColor,
    subTextColor,
    dividerColor,
    fontStack,
    fontScale,
    isBadge,
    logoImg,
    modelText,
    subLeftText,
    specString,
    gpsOrFallback,
  } = p;

  const padX = Math.round(drawW * 0.048);
  const availW = drawW - padX * 2;
  const centerY = barTop + bottomBar / 2;

  let primarySize = Math.max(10.5, bottomBar * 0.155 * fontScale);
  let specSize = primarySize * 0.94;
  let secondarySize = Math.max(8.5, primarySize * 0.72);
  let logoH = Math.max(16, bottomBar * (isBadge ? 0.36 : 0.28) * fontScale);

  const leftTop = modelText ? modelText.toUpperCase() : '';
  const leftBottom = subLeftText;
  const rightTop = specString;
  const rightBottom = gpsOrFallback;

  const measureBlockWidths = (
    pSize: number,
    spSize: number,
    sSize: number,
    lH: number
  ) => {
    ctx.font = makeFontString(700, pSize, fontStack);
    const lTopW = measureTrackedText(ctx, leftTop, pSize * 0.04);

    ctx.font = makeFontString(600, spSize, fontStack);
    const rTopW = measureTrackedText(ctx, rightTop, spSize * 0.02);

    ctx.font = makeFontString(400, sSize, fontStack);
    const lBotW = measureTrackedText(ctx, leftBottom, sSize * 0.03);
    const rBotW = measureTrackedText(ctx, rightBottom, sSize * 0.02);

    const leftW = Math.max(lTopW, lBotW);
    const rightW = Math.max(rTopW, rBotW);
    const fittedLogo = logoImg
      ? computeFittedLogoSize(logoImg, lH, drawW * 0.16)
      : { w: 0, h: 0 };
    const divGap = Math.max(10, pSize * 0.95);
    const minCenterGap = Math.max(20, pSize * 1.6);
    const totalNeeded =
      leftW +
      minCenterGap +
      (logoImg ? fittedLogo.w + (rightW > 0 ? divGap * 2 : 0) : 0) +
      rightW;

    return { leftW, rightW, fittedLogo, divGap, totalNeeded };
  };

  let metrics = measureBlockWidths(primarySize, specSize, secondarySize, logoH);
  if (metrics.totalNeeded > availW && metrics.totalNeeded > 0) {
    const shrink = Math.max(0.58, (availW / metrics.totalNeeded) * 0.95);
    primarySize *= shrink;
    specSize *= shrink;
    secondarySize *= shrink;
    logoH *= shrink;
    metrics = measureBlockWidths(primarySize, specSize, secondarySize, logoH);
  }

  const rowGap = primarySize * 0.68;

  if (leftTop && leftBottom) {
    drawTrackedText(ctx, leftTop, padX, centerY - rowGap * 0.72, {
      weight: 700,
      size: primarySize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.04,
      maxWidth: availW * 0.44,
    });
    drawTrackedText(ctx, leftBottom, padX, centerY + rowGap * 0.8, {
      weight: 400,
      size: secondarySize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.03,
      maxWidth: availW * 0.44,
    });
  } else if (leftTop || leftBottom) {
    drawTrackedText(ctx, leftTop || leftBottom, padX, centerY, {
      weight: 700,
      size: primarySize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.04,
      maxWidth: availW * 0.44,
    });
  }

  const rightBlockW = Math.min(availW * 0.48, metrics.rightW);
  const rightBlockX = drawW - padX - rightBlockW;

  if (rightTop && rightBottom) {
    drawTrackedText(ctx, rightTop, rightBlockX, centerY - rowGap * 0.72, {
      weight: 600,
      size: specSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.02,
      maxWidth: rightBlockW,
    });
    drawTrackedText(ctx, rightBottom, rightBlockX, centerY + rowGap * 0.8, {
      weight: 400,
      size: secondarySize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.02,
      maxWidth: rightBlockW,
    });
  } else if (rightTop || rightBottom) {
    drawTrackedText(ctx, rightTop || rightBottom, rightBlockX, centerY, {
      weight: 600,
      size: specSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.02,
      maxWidth: rightBlockW,
    });
  }

  if (logoImg) {
    const gap = metrics.divGap;
    let logoRightEdge = rightBlockX;

    if (rightBlockW > 0) {
      const lineX = Math.round(rightBlockX - gap) + 0.5;
      const lineH = rowGap * 1.52 + primarySize * 0.85;
      ctx.strokeStyle = dividerColor;
      ctx.lineWidth = Math.max(1, primarySize * 0.06);
      ctx.beginPath();
      ctx.moveTo(lineX, centerY - lineH / 2);
      ctx.lineTo(lineX, centerY + lineH / 2);
      ctx.stroke();
      logoRightEdge = lineX - gap;
    }

    ctx.drawImage(
      logoImg,
      logoRightEdge - metrics.fittedLogo.w,
      centerY - metrics.fittedLogo.h / 2,
      metrics.fittedLogo.w,
      metrics.fittedLogo.h
    );
  }
}

/* ===========================
 * 3. 哈苏大师（Hasselblad Master）
 * =========================== */
interface HasselbladMasterParams {
  barTop: number;
  bottomBar: number;
  margin: number;
  drawW: number;
  drawH: number;
  isPortrait: boolean;
  textColor: string;
  subTextColor: string;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  brandId: BrandId;
  isFestive: boolean;
  modelText: string;
  lensText: string;
  specString: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function resolveBrandAccentColor(brandId: BrandId, isFestive: boolean): string {
  if (isFestive) return '#F2D388';
  switch (brandId) {
    case 'leica':
    case 'canon':
      return '#D61F26';
    case 'zeiss':
      return '#0057B8';
    case 'fujifilm':
      return '#009E60';
    case 'hasselblad':
    default:
      return '#EB6A14';
  }
}

function drawHasselbladMasterBar(
  ctx: CanvasRenderingContext2D,
  p: HasselbladMasterParams
) {
  const {
    barTop,
    bottomBar,
    margin,
    drawW,
    drawH,
    isPortrait,
    textColor,
    subTextColor,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    logoImg,
    brandId,
    isFestive,
    modelText,
    lensText,
    specString,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const shortSide = Math.min(drawW, drawH);
  const leftEdge = margin;
  const rightEdge = margin + drawW;

  // 光学垂直居中于底栏，不放置多余横线分隔
  const centerY = barTop + bottomBar * 0.46;
  const effScale = fontScale * landscapeBoost;

  const titleSize = Math.max(10.5, bottomBar * 0.135 * effScale);
  const subSize = Math.max(8.5, titleSize * 0.78);
  const rowOffset = titleSize * 0.76;

  // 左侧特征色柱高度严格齐平上下两行文字的视觉边界
  const pillarW = Math.max(2.2, shortSide * 0.0024);
  const topCapY = centerY - rowOffset - titleSize * 0.38;
  const botBaseY = centerY + rowOffset + subSize * 0.36;
  const pillarH = Math.max(16, botBaseY - topCapY);

  const accentColor = resolveBrandAccentColor(brandId, isFestive);
  ctx.fillStyle = accentColor;
  traceRoundedRect(ctx, leftEdge, topCapY, pillarW, pillarH, pillarW / 2);
  ctx.fill();

  const leftTextX = leftEdge + pillarW + Math.max(10, shortSide * 0.013);
  const availSpan = drawW - (leftTextX - leftEdge);

  const leftTop = (modelText || 'CAMERA SYSTEM').toUpperCase();
  const leftSub = [lensText, rightSlotText, gpsText].filter(Boolean).join(' · ');
  const rightSub = [specString, authorText].filter(Boolean).join(' · ');

  const leftMaxW = isPortrait ? availSpan * 0.44 : availSpan * 0.48;
  const rightMaxW = isPortrait ? availSpan * 0.48 : availSpan * 0.48;

  if (leftTop && leftSub) {
    drawTrackedText(ctx, leftTop, leftTextX, centerY - rowOffset, {
      weight: 600,
      size: titleSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.085,
      maxWidth: leftMaxW,
    });
    drawTrackedText(ctx, leftSub, leftTextX, centerY + rowOffset, {
      weight: 400,
      size: subSize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.03,
      maxWidth: leftMaxW,
    });
  } else {
    drawTrackedText(ctx, leftTop || leftSub, leftTextX, centerY, {
      weight: 600,
      size: titleSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.085,
      maxWidth: leftMaxW,
    });
  }

  // 右侧：Line 1 Logo 对齐左列 Line 1 基线中心，Line 2 参数与署名齐平左列 Line 2
  const logoH = Math.max(
    13,
    bottomBar * (isBadge ? 0.21 : 0.165) * effScale
  );

  if (logoImg && rightSub) {
    const fitted = computeFittedLogoSize(logoImg, logoH, rightMaxW * 0.85);
    ctx.drawImage(
      logoImg,
      rightEdge - fitted.w,
      centerY - rowOffset - fitted.h / 2,
      fitted.w,
      fitted.h
    );
    drawTrackedText(ctx, rightSub, rightEdge, centerY + rowOffset, {
      weight: 400,
      size: subSize,
      stack: fontStack,
      color: subTextColor,
      align: 'right',
      trackingEm: 0.025,
      maxWidth: rightMaxW,
    });
  } else if (logoImg) {
    const fitted = computeFittedLogoSize(logoImg, logoH * 1.15, rightMaxW * 0.85);
    ctx.drawImage(logoImg, rightEdge - fitted.w, centerY - fitted.h / 2, fitted.w, fitted.h);
  } else if (rightSub) {
    drawTrackedText(
      ctx,
      specString || rightSub,
      rightEdge,
      centerY - (authorText && specString ? rowOffset : 0),
      {
        weight: 500,
        size: titleSize * 0.92,
        stack: fontStack,
        color: textColor,
        align: 'right',
        trackingEm: 0.035,
        maxWidth: rightMaxW,
      }
    );
    if (authorText && specString) {
      drawTrackedText(ctx, authorText, rightEdge, centerY + rowOffset, {
        weight: 400,
        size: subSize,
        stack: fontStack,
        color: subTextColor,
        align: 'right',
        trackingEm: 0.04,
        maxWidth: rightMaxW,
      });
    }
  }
}

/* ===========================
 * 4. 旅拍大时钟（Citywalk Timepiece）
 * =========================== */
interface CheckinClockParams {
  barTop: number;
  bottomBar: number;
  drawW: number;
  isPortrait: boolean;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  timeText: string;
  dateText: string;
  locationText: string;
  gpsText?: string;
  authorText: string;
  modelText: string;
  specString: string;
}

function drawOpticalClockText(
  ctx: CanvasRenderingContext2D,
  timeText: string,
  x: number,
  y: number,
  size: number,
  fontStack: string,
  color: string
): number {
  ctx.font = makeFontString(300, size, fontStack);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const colonIdx = timeText.indexOf(':');
  if (colonIdx === -1) {
    return drawTrackedText(ctx, timeText, x, y, {
      weight: 300,
      size,
      stack: fontStack,
      color,
      align: 'left',
      trackingEm: -0.03,
    });
  }

  const hh = timeText.slice(0, colonIdx);
  const mm = timeText.slice(colonIdx + 1);
  const tracking = size * -0.025;
  const w1 = drawTrackedText(ctx, hh, x, y, {
    weight: 300,
    size,
    stack: fontStack,
    color,
    align: 'left',
    trackingEm: -0.025,
  });

  ctx.font = makeFontString(300, size, fontStack);
  const colonW = ctx.measureText(':').width;
  const colonX = x + w1 + size * 0.02;
  ctx.fillText(':', colonX, y - size * 0.065);

  const mmX = colonX + colonW + size * 0.02 + tracking;
  const w2 = drawTrackedText(ctx, mm, mmX, y, {
    weight: 300,
    size,
    stack: fontStack,
    color,
    align: 'left',
    trackingEm: -0.025,
  });
  return mmX + w2 - x;
}

function drawCheckinClockBar(ctx: CanvasRenderingContext2D, p: CheckinClockParams) {
  const {
    barTop,
    bottomBar,
    drawW,
    isPortrait,
    textColor,
    subTextColor,
    dividerColor,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    logoImg,
    timeText,
    dateText,
    locationText,
    gpsText,
    authorText,
    modelText,
    specString,
  } = p;

  const padX = Math.round(drawW * 0.048);
  const availW = drawW - padX * 2;
  const centerY = barTop + bottomBar / 2;
  const effScale = fontScale * landscapeBoost;

  // 时钟高度适度克制，使其视觉重心与右侧双行元信息严丝合缝
  let clockSize = Math.max(18, bottomBar * 0.36 * effScale);
  let infoTopSize = Math.max(9.5, bottomBar * 0.132 * effScale);
  let infoSubSize = Math.max(8, infoTopSize * 0.85);
  let logoH = Math.max(
    14,
    bottomBar * (isBadge ? 0.28 : 0.21) * effScale
  );

  // 横竖屏保持完全对称的两行分工：上行日期/地点/GPS/署名，下行相机与光学参数
  const topLine = [dateText, locationText, gpsText, authorText]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();

  const bottomLine = [modelText, specString]
    .filter(Boolean)
    .join(' · ');

  const measureLayout = (cSize: number, tSize: number, sSize: number, lH: number) => {
    ctx.font = makeFontString(300, cSize, fontStack);
    const clockW = measureTrackedText(ctx, timeText, cSize * -0.02);
    const gap = Math.max(10, cSize * 0.32);

    ctx.font = makeFontString(600, tSize, fontStack);
    const topW = measureTrackedText(ctx, topLine, tSize * 0.075);
    ctx.font = makeFontString(400, sSize, fontStack);
    const botW = measureTrackedText(ctx, bottomLine, sSize * 0.025);
    const infoW = Math.max(topW, botW);

    const fittedLogo = logoImg
      ? computeFittedLogoSize(logoImg, lH, drawW * 0.15)
      : { w: 0, h: 0 };
    const rightGap = logoImg ? Math.max(20, cSize * 0.55) : 0;
    const total = clockW + gap * 2 + 1 + infoW + rightGap + fittedLogo.w;
    return { clockW, gap, infoW, fittedLogo, rightGap, total };
  };

  let layout = measureLayout(clockSize, infoTopSize, infoSubSize, logoH);
  if (layout.total > availW && layout.total > 0) {
    const shrink = Math.max(0.55, (availW / layout.total) * 0.94);
    clockSize *= shrink;
    infoTopSize *= shrink;
    infoSubSize *= shrink;
    logoH *= shrink;
    layout = measureLayout(clockSize, infoTopSize, infoSubSize, logoH);
  }

  const drawnClockW = drawOpticalClockText(
    ctx,
    timeText,
    padX,
    centerY,
    clockSize,
    fontStack,
    textColor
  );

  const lineX = Math.round(padX + drawnClockW + layout.gap) + 0.5;
  const lineH = clockSize * 0.72;
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = Math.max(1, clockSize * 0.028);
  ctx.beginPath();
  ctx.moveTo(lineX, centerY - lineH / 2);
  ctx.lineTo(lineX, centerY + lineH / 2);
  ctx.stroke();

  const infoX = lineX + layout.gap;
  const maxInfoW = Math.max(
    40,
    availW - (infoX - padX) - layout.fittedLogo.w - layout.rightGap
  );

  const stackOffset = clockSize * 0.22;
  if (topLine && bottomLine) {
    drawTrackedText(ctx, topLine, infoX, centerY - stackOffset, {
      weight: 600,
      size: infoTopSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.075,
      maxWidth: maxInfoW,
    });
    drawTrackedText(ctx, bottomLine, infoX, centerY + stackOffset, {
      weight: 400,
      size: infoSubSize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.025,
      maxWidth: maxInfoW,
    });
  } else if (topLine || bottomLine) {
    drawTrackedText(ctx, topLine || bottomLine, infoX, centerY, {
      weight: 600,
      size: infoTopSize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.075,
      maxWidth: maxInfoW,
    });
  }

  if (logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(
      logoImg,
      drawW - padX - layout.fittedLogo.w,
      centerY - layout.fittedLogo.h / 2,
      layout.fittedLogo.w,
      layout.fittedLogo.h
    );
    ctx.restore();
  }
}

/* ===========================
 * 5. 全画幅浮光（Full-Bleed HUD）
 * =========================== */
interface OverlayMinimalParams {
  drawW: number;
  drawH: number;
  fontStack: string;
  fontScale: number;
  logoImg: HTMLImageElement | null;
  isBadge: boolean;
  modelText: string;
  specString: string;
  dateTimeText: string;
  locationText: string;
  gpsText?: string;
  authorText: string;
}

function drawOverlayMinimalTemplate(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  p: OverlayMinimalParams
) {
  const {
    drawW,
    drawH,
    fontStack,
    fontScale,
    logoImg,
    isBadge,
    modelText,
    specString,
    dateTimeText,
    locationText,
    gpsText,
    authorText,
  } = p;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, drawW, drawH);

  const shortSide = Math.min(drawW, drawH);
  // 分析底部区域亮度，校准丝滑多段底部暗角渐晕（移除多余角标，保持画面纯净）
  const bottomLum = analyzeRegionLuminance(source, { rx: 0, ry: 0.82, rw: 1, rh: 0.18 });
  const maxAlpha = Math.min(0.72, Math.max(0.48, 0.44 + (bottomLum / 255) * 0.28));

  const gradH = Math.round(shortSide * 0.25);
  const grad = ctx.createLinearGradient(0, drawH - gradH, 0, drawH);
  grad.addColorStop(0, 'rgba(8, 8, 10, 0)');
  grad.addColorStop(0.28, `rgba(8, 8, 10, ${(maxAlpha * 0.12).toFixed(3)})`);
  grad.addColorStop(0.56, `rgba(8, 8, 10, ${(maxAlpha * 0.42).toFixed(3)})`);
  grad.addColorStop(0.80, `rgba(8, 8, 10, ${(maxAlpha * 0.78).toFixed(3)})`);
  grad.addColorStop(1, `rgba(8, 8, 10, ${maxAlpha.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, drawH - gradH, drawW, gradH);

  const padX = Math.round(shortSide * 0.042);
  const padY = Math.round(shortSide * 0.036);
  const mainSize = Math.max(10.5, Math.round(shortSide * 0.022 * fontScale));
  const subSize = Math.max(8.5, Math.round(mainSize * 0.82));

  // 锁定左右两侧第 1 行与第 2 行共享基线 Y 坐标
  const row2Y = drawH - padY - subSize * 0.45;
  const row1Y = row2Y - subSize * 1.48;
  const blockMidY = (row1Y + row2Y) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = Math.max(3, mainSize * 0.28);
  ctx.shadowOffsetY = 1;

  let leftTextX = padX;
  const leftSub = [authorText, locationText].filter(Boolean).join(' · ');

  if (logoImg) {
    const logoH = Math.max(14, mainSize * (isBadge ? 1.55 : 1.3));
    const fitted = computeFittedLogoSize(logoImg, logoH, drawW * 0.14);
    const logoY = leftSub ? blockMidY - fitted.h / 2 : row2Y - fitted.h / 2;
    ctx.drawImage(logoImg, padX, logoY, fitted.w, fitted.h);

    const divGap = Math.max(8, mainSize * 0.62);
    const lineX = Math.round(padX + fitted.w + divGap) + 0.5;
    const lineH = leftSub ? row2Y - row1Y + mainSize * 0.75 : mainSize * 1.1;
    const divCenterY = leftSub ? blockMidY : row2Y;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = Math.max(0.85, mainSize * 0.055);
    ctx.beginPath();
    ctx.moveTo(lineX, divCenterY - lineH / 2);
    ctx.lineTo(lineX, divCenterY + lineH / 2);
    ctx.stroke();

    leftTextX = lineX + divGap;
  }

  const availLeftW = Math.max(60, drawW * 0.52 - (leftTextX - padX));
  if (modelText && leftSub) {
    drawTrackedText(ctx, modelText, leftTextX, row1Y, {
      weight: 600,
      size: mainSize,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.96)',
      align: 'left',
      baseline: 'middle',
      trackingEm: 0.025,
      maxWidth: availLeftW,
    });
    drawTrackedText(ctx, leftSub, leftTextX, row2Y, {
      weight: 400,
      size: subSize,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.84)',
      align: 'left',
      baseline: 'middle',
      trackingEm: 0.02,
      maxWidth: availLeftW,
    });
  } else if (modelText || leftSub) {
    drawTrackedText(ctx, modelText || leftSub, leftTextX, row2Y, {
      weight: 600,
      size: mainSize,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.96)',
      align: 'left',
      baseline: 'middle',
      trackingEm: 0.025,
      maxWidth: availLeftW,
    });
  }

  // 右下角统一无衬线 tabular-nums，与左下角严丝合缝对齐
  const availRightW = drawW * 0.44;
  const rightSubText = [dateTimeText, gpsText].filter(Boolean).join(' · ');
  if (specString && rightSubText) {
    drawTrackedText(ctx, specString, drawW - padX, row1Y, {
      weight: 500,
      size: mainSize * 0.94,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.96)',
      align: 'right',
      baseline: 'middle',
      trackingEm: 0.02,
      maxWidth: availRightW,
    });
    drawTrackedText(ctx, rightSubText, drawW - padX, row2Y, {
      weight: 400,
      size: subSize,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.82)',
      align: 'right',
      baseline: 'middle',
      trackingEm: 0.025,
      maxWidth: availRightW,
    });
  } else if (specString || rightSubText) {
    drawTrackedText(ctx, specString || rightSubText, drawW - padX, row2Y, {
      weight: 500,
      size: mainSize * 0.94,
      stack: fontStack,
      color: 'rgba(255, 255, 255, 0.96)',
      align: 'right',
      baseline: 'middle',
      trackingEm: 0.02,
      maxWidth: availRightW,
    });
  }
  ctx.restore();
}

/* ===========================
 * 6. 氛围柔光（Ambient Glass）
 * =========================== */
interface BlurFrameParams extends GalleryBarParams {
  finalH: number;
  marginX: number;
  marginTop: number;
  drawH: number;
}

function drawBlurFrameTemplate(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  p: BlurFrameParams
) {
  const { finalW, finalH, marginX, marginTop, drawW, drawH } = p;
  const shortSide = Math.min(drawW, drawH);

  // 两级平滑采样柔焦背景
  const blurCanvas = document.createElement('canvas');
  const blurScale = Math.min(1, 240 / Math.max(finalW, finalH));
  blurCanvas.width = Math.max(32, Math.round(finalW * blurScale));
  blurCanvas.height = Math.max(32, Math.round(finalH * blurScale));
  const bCtx = blurCanvas.getContext('2d');
  if (bCtx) {
    bCtx.filter = 'blur(24px) saturate(1.32)';
    const pad = 36;
    bCtx.drawImage(
      source,
      -pad,
      -pad,
      blurCanvas.width + pad * 2,
      blurCanvas.height + pad * 2
    );
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(blurCanvas, 0, 0, finalW, finalH);
  blurCanvas.width = 0;
  blurCanvas.height = 0;

  // 确定性亮度钳制面纱，保证高光画面也有干净对比度
  const avgLum = analyzeRegionLuminance(source, { rx: 0, ry: 0, rw: 1, rh: 1 });
  const veilAlpha = Math.min(0.54, Math.max(0.36, 0.34 + (avgLum / 255) * 0.22));
  ctx.fillStyle = `rgba(10, 11, 15, ${veilAlpha.toFixed(3)})`;
  ctx.fillRect(0, 0, finalW, finalH);

  const radial = ctx.createRadialGradient(
    finalW * 0.5,
    finalH * 0.44,
    shortSide * 0.24,
    finalW * 0.5,
    finalH * 0.5,
    Math.max(finalW, finalH) * 0.85
  );
  radial.addColorStop(0, 'rgba(0, 0, 0, 0)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, finalW, finalH);
  ctx.restore();

  // 磨砂玻璃微颗粒消除天空色带
  applyPaperGrain(ctx, finalW, finalH, true, 0.024);

  // 克制极微倒角（2px），去掉廉价 UI 亮白框，改用双层立体投影 + 极细暗界线
  const radius = Math.max(1, Math.round(shortSide * 0.002));

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = Math.round(shortSide * 0.055);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(shortSide * 0.018);
  ctx.fillStyle = '#000000';
  traceRoundedRect(ctx, marginX, marginTop, drawW, drawH, radius);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = Math.round(shortSide * 0.014);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(shortSide * 0.004);
  ctx.fillStyle = '#000000';
  traceRoundedRect(ctx, marginX, marginTop, drawW, drawH, radius);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundedRect(ctx, marginX, marginTop, drawW, drawH, radius);
  ctx.clip();
  ctx.drawImage(source, marginX, marginTop, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.lineWidth = 1;
  traceRoundedRect(ctx, marginX + 0.5, marginTop + 0.5, drawW - 1, drawH - 1, radius);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = Math.max(2, shortSide * 0.0045);
  ctx.shadowOffsetY = Math.max(1, shortSide * 0.0012);
  drawGalleryCenteredBar(ctx, p);
  ctx.restore();
}

/* ===========================
 * 7. 色彩标本（Chromatic Specimen）
 * =========================== */
interface ColorPaletteParams {
  barTop: number;
  bottomBar: number;
  marginX: number;
  finalW: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  swatches: PaletteSwatch[];
  logoImg: HTMLImageElement | null;
  modelText: string;
  specString: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawColorPaletteBar(ctx: CanvasRenderingContext2D, p: ColorPaletteParams) {
  const {
    barTop,
    bottomBar,
    marginX,
    drawW,
    textColor,
    subTextColor,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    swatches,
    logoImg,
    modelText,
    specString,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const effScale = fontScale * landscapeBoost;
  const count = swatches.length;
  const swatchGap = Math.max(6, Math.round(drawW * 0.015));
  const chipW = (drawW - swatchGap * (count - 1)) / count;
  const chipH = Math.max(16, Math.min(bottomBar * 0.23, chipW * 0.38));
  const chipRadius = Math.max(1, Math.round(chipH * 0.04));

  const hexFontSize = Math.max(8.5, bottomBar * 0.068 * effScale);
  const chipTopY = barTop + bottomBar * 0.16;
  const hexY = chipTopY + chipH + hexFontSize * 1.25;

  swatches.forEach((swatch, idx) => {
    const x = marginX + idx * (chipW + swatchGap);
    ctx.save();
    ctx.fillStyle = swatch.hex;
    traceRoundedRect(ctx, x, chipTopY, chipW, chipH, chipRadius);
    ctx.fill();

    // 极细 1px 描边防止高光色块与画框背景融合
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    traceRoundedRect(ctx, x + 0.5, chipTopY + 0.5, chipW - 1, chipH - 1, chipRadius);
    ctx.stroke();
    ctx.restore();

    drawTrackedText(ctx, swatch.hex, x + chipW / 2, hexY, {
      weight: 500,
      size: hexFontSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'center',
      trackingEm: 0.06,
      maxWidth: chipW,
    });
  });

  // 移除中间多余横线，用纯净的呼吸留白过渡到底部参数行
  const metaY = barTop + bottomBar * 0.78;
  const titleSize = Math.max(9.5, bottomBar * 0.088 * effScale);
  const subSize = Math.max(8.5, titleSize * 0.92);

  const leftStr = [modelText, specString].filter(Boolean).join(' · ');
  const rightStr = [rightSlotText, gpsText, authorText].filter(Boolean).join(' · ');

  if (logoImg) {
    const logoH = Math.max(14, bottomBar * (isBadge ? 0.185 : 0.15) * effScale);
    const fitted = computeFittedLogoSize(logoImg, logoH, drawW * 0.22);
    ctx.drawImage(
      logoImg,
      marginX + drawW - fitted.w,
      metaY - fitted.h / 2,
      fitted.w,
      fitted.h
    );

    const leftWithExtras = [modelText, specString, rightSlotText, gpsText, authorText]
      .filter(Boolean)
      .join(' · ');
    if (leftWithExtras) {
      drawTrackedText(ctx, leftWithExtras, marginX, metaY, {
        weight: 500,
        size: titleSize,
        stack: fontStack,
        color: textColor,
        align: 'left',
        trackingEm: 0.025,
        maxWidth: drawW - fitted.w - 18,
      });
    }
  } else {
    if (leftStr) {
      drawTrackedText(ctx, leftStr, marginX, metaY, {
        weight: 500,
        size: titleSize,
        stack: fontStack,
        color: textColor,
        align: 'left',
        trackingEm: 0.025,
        maxWidth: rightStr ? drawW * 0.62 : drawW,
      });
    }
    if (rightStr) {
      drawTrackedText(ctx, rightStr, marginX + drawW, metaY, {
        weight: 400,
        size: subSize,
        stack: fontStack,
        color: subTextColor,
        align: 'right',
        trackingEm: 0.035,
        maxWidth: drawW * 0.34,
      });
    }
  }
}

/* ===========================
 * 8. 典藏拍立得（SX-70 Analog Instant）
 * =========================== */
function drawPolaroidPhotoWell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isDark: boolean
) {
  const shortSide = Math.min(w, h);
  const depthTop = Math.max(4, Math.round(shortSide * 0.0085));
  const depthLeft = Math.max(3, Math.round(shortSide * 0.0065));

  ctx.save();
  // 真实卡纸口袋内凹渐变阴影（上与左最深）
  const topGrad = ctx.createLinearGradient(0, y, 0, y + depthTop);
  topGrad.addColorStop(0, isDark ? 'rgba(0,0,0,0.48)' : 'rgba(20,16,12,0.28)');
  topGrad.addColorStop(0.45, isDark ? 'rgba(0,0,0,0.20)' : 'rgba(20,16,12,0.10)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(x, y, w, depthTop);

  const leftGrad = ctx.createLinearGradient(x, 0, x + depthLeft, 0);
  leftGrad.addColorStop(0, isDark ? 'rgba(0,0,0,0.38)' : 'rgba(20,16,12,0.20)');
  leftGrad.addColorStop(0.45, isDark ? 'rgba(0,0,0,0.14)' : 'rgba(20,16,12,0.07)');
  leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(x, y, depthLeft, h);

  // 聚酯薄膜片门细框
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(20,16,12,0.12)';
  ctx.lineWidth = Math.max(1, shortSide * 0.0009);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  // 右侧与底边卡纸切面受光高光
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,252,245,0.82)';
  ctx.lineWidth = Math.max(1, shortSide * 0.0012);
  ctx.beginPath();
  ctx.moveTo(x + w + 0.5, y);
  ctx.lineTo(x + w + 0.5, y + h + 0.5);
  ctx.lineTo(x, y + h + 0.5);
  ctx.stroke();
  ctx.restore();
}

interface PolaroidParams {
  barTop: number;
  bottomBar: number;
  finalW: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  fontScale: number;
  landscapeBoost: number;
  modelText: string;
  specString: string;
  dateText: string;
  locationText: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawPolaroidBar(ctx: CanvasRenderingContext2D, p: PolaroidParams) {
  const {
    barTop,
    bottomBar,
    finalW,
    drawW,
    textColor,
    subTextColor,
    fontScale,
    landscapeBoost,
    modelText,
    specString,
    dateText,
    locationText,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const centerX = finalW / 2;
  const effScale = fontScale * landscapeBoost;
  const primaryText =
    [locationText, authorText].filter(Boolean).join(' — ') ||
    modelText;
  const secondaryParts = [
    primaryText === modelText ? '' : modelText.toUpperCase(),
    specString,
    dateText && !primaryText.includes(dateText) ? dateText : '',
    gpsText ?? '',
  ].filter((s) => s.trim().length > 0);
  const secondaryText = secondaryParts.join(' · ');

  const titleSize = Math.max(13.5, bottomBar * 0.165 * effScale);
  const subSize = Math.max(8.5, bottomBar * 0.062 * effScale);

  if (primaryText && secondaryText) {
    drawTrackedText(ctx, primaryText, centerX, barTop + bottomBar * 0.41, {
      weight: 500,
      italic: true,
      size: titleSize,
      stack: EDITORIAL_SERIF_STACK,
      color: textColor,
      align: 'center',
      trackingEm: 0.025,
      maxWidth: drawW * 0.88,
    });
    drawTrackedText(ctx, secondaryText, centerX, barTop + bottomBar * 0.68, {
      weight: 400,
      size: subSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'center',
      trackingEm: 0.09,
      maxWidth: drawW * 0.90,
    });
  } else if (primaryText || secondaryText) {
    drawTrackedText(ctx, primaryText || secondaryText, centerX, barTop + bottomBar * 0.48, {
      weight: 500,
      italic: true,
      size: titleSize,
      stack: EDITORIAL_SERIF_STACK,
      color: textColor,
      align: 'center',
      trackingEm: 0.025,
      maxWidth: drawW * 0.88,
    });
  }
}

/* ===========================
 * 9. 暗房胶片（135 Film Rebate）
 * =========================== */
interface FilmStripParams {
  finalW: number;
  finalH: number;
  marginX: number;
  marginTop: number;
  drawW: number;
  drawH: number;
  barTop: number;
  bottomBar: number;
  isLandscape: boolean;
  fontScale: number;
  modelText: string;
  specString: string;
  rightSlotText: string;
  dateText: string;
  gpsText?: string;
  authorText: string;
}

function drawFilmStripTemplate(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  p: FilmStripParams
) {
  const {
    finalW,
    finalH,
    marginX,
    marginTop,
    drawW,
    drawH,
    barTop,
    bottomBar,
    isLandscape,
    fontScale,
    modelText,
    specString,
    rightSlotText,
    dateText,
    gpsText,
    authorText,
  } = p;

  const shortSide = Math.min(drawW, drawH);

  // 暖调暗房赛璐珞底色 + 物理银盐微颗粒
  ctx.fillStyle = '#0E0C0A';
  ctx.fillRect(0, 0, finalW, finalH);
  applyPaperGrain(ctx, finalW, finalH, true, 0.025);

  const gateRadius = Math.max(2, Math.round(shortSide * 0.0035));
  ctx.save();
  traceRoundedRect(ctx, marginX, marginTop, drawW, drawH, gateRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, marginX, marginTop, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 245, 230, 0.08)';
  ctx.lineWidth = 1;
  traceRoundedRect(ctx, marginX + 0.5, marginTop + 0.5, drawW - 1, drawH - 1, gateRadius);
  ctx.stroke();
  ctx.restore();

  // Kodak KS 规范竖矩形齿孔：横图严格 8 孔，竖图 6 孔，温润观片台灰白不刺眼
  const count = isLandscape ? 8 : 6;
  const holeH = Math.max(10, Math.round(marginTop * 0.42));
  const holeW = Math.round(holeH * 0.72);
  const holeRadius = Math.max(2, Math.round(holeW * 0.2));
  const spanW = drawW * 0.88;
  const step = count > 1 ? (spanW - holeW) / (count - 1) : 0;
  const startX = marginX + (drawW - spanW) / 2;

  const topHoleY = Math.round(marginTop * 0.16);
  const bottomHoleY = Math.round(barTop + bottomBar - holeH - bottomBar * 0.15);

  for (let i = 0; i < count; i += 1) {
    const x = Math.round(startX + i * step);
    for (const y of [topHoleY, bottomHoleY]) {
      ctx.save();
      ctx.fillStyle = '#D5D0C6';
      traceRoundedRect(ctx, x, y, holeW, holeH, holeRadius);
      ctx.fill();

      // 齿孔内壁暗房片孔倒角
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.lineWidth = Math.max(1, holeW * 0.07);
      traceRoundedRect(ctx, x + 0.5, y + 0.5, holeW - 1, holeH - 1, holeRadius);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 曝光钨丝琥珀喷码 + 柔润乳剂光晕（无重复 ISO）
  const amber = '#E89B38';
  const codeSize = Math.max(8.5, Math.round(marginTop * 0.185 * fontScale));
  const sidePad = marginX + drawW * 0.018;

  ctx.save();
  ctx.shadowColor = 'rgba(242, 138, 28, 0.38)';
  ctx.shadowBlur = Math.max(2, shortSide * 0.0065);

  const topTextY = topHoleY + holeH + (marginTop - (topHoleY + holeH)) * 0.52;
  const topLeft = `▸ 36A   ${(modelText || 'KODAK PORTRA 400').toUpperCase()}`;
  const topRight = [
    rightSlotText,
    gpsText,
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();

  const leftDrawnW = drawTrackedText(ctx, topLeft, sidePad, topTextY, {
    weight: 600,
    size: codeSize,
    stack: MONO_STACK,
    color: amber,
    align: 'left',
    trackingEm: 0.08,
    maxWidth: drawW * 0.48,
  });

  const rightDrawnW = topRight
    ? drawTrackedText(ctx, topRight, finalW - sidePad, topTextY, {
        weight: 600,
        size: codeSize,
        stack: MONO_STACK,
        color: amber,
        align: 'right',
        trackingEm: 0.08,
        maxWidth: drawW * 0.34,
      })
    : 0;

  // 碰撞安全居中：仅当左右文字留白间距充足时才绘制 35MM FILM 标识，绝不拥挤窄竖屏
  const centerLabel = '35MM FILM';
  const centerSize = codeSize * 0.86;
  ctx.font = makeFontString(600, centerSize, MONO_STACK);
  const centerW = measureTrackedText(ctx, centerLabel, centerSize * 0.15);
  const leftEnd = sidePad + leftDrawnW;
  const rightStart = topRight ? finalW - sidePad - rightDrawnW : finalW - sidePad;
  const minClearance = codeSize * 2.5;
  if (
    rightStart - leftEnd >= centerW + minClearance * 2 &&
    finalW / 2 - centerW / 2 - leftEnd >= minClearance &&
    rightStart - (finalW / 2 + centerW / 2) >= minClearance
  ) {
    drawTrackedText(ctx, centerLabel, finalW / 2, topTextY, {
      weight: 600,
      size: centerSize,
      stack: MONO_STACK,
      color: 'rgba(232, 155, 56, 0.65)',
      align: 'center',
      trackingEm: 0.15,
    });
  } else if (rightStart - leftEnd >= centerW + minClearance * 2) {
    drawTrackedText(ctx, centerLabel, (leftEnd + rightStart) / 2, topTextY, {
      weight: 600,
      size: centerSize,
      stack: MONO_STACK,
      color: 'rgba(232, 155, 56, 0.65)',
      align: 'center',
      trackingEm: 0.15,
    });
  }

  const bottomTextY = barTop + (bottomHoleY - barTop) * 0.50;
  if (specString) {
    drawTrackedText(ctx, specString, sidePad, bottomTextY, {
      weight: 600,
      size: codeSize,
      stack: MONO_STACK,
      color: amber,
      align: 'left',
      trackingEm: 0.075,
      maxWidth: authorText ? drawW * 0.60 : drawW * 0.94,
    });
  }

  if (authorText) {
    drawTrackedText(ctx, authorText.toUpperCase(), finalW - sidePad, bottomTextY, {
      weight: 600,
      size: codeSize,
      stack: MONO_STACK,
      color: amber,
      align: 'right',
      trackingEm: 0.10,
      maxWidth: drawW * 0.34,
    });
  }
  ctx.restore();
}

/* ===========================
 * 10. 宽银幕帧（65mm Anamorphic Cinema）
 * =========================== */
interface CinemaBarParams {
  finalW: number;
  finalH: number;
  marginTop: number;
  drawW: number;
  drawH: number;
  barTop: number;
  bottomBar: number;
  fontStack: string;
  fontScale: number;
  modelText: string;
  lensText: string;
  specString: string;
  dateText: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
  locationText: string;
}

function drawCinemaBarTemplate(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  p: CinemaBarParams
) {
  const {
    finalW,
    finalH,
    marginTop,
    drawW,
    drawH,
    barTop,
    bottomBar,
    fontStack,
    fontScale,
    modelText,
    lensText,
    specString,
    dateText,
    rightSlotText,
    gpsText,
    authorText,
    locationText,
  } = p;

  ctx.fillStyle = '#060607';
  ctx.fillRect(0, 0, finalW, finalH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, marginTop, drawW, drawH);

  // 上下银幕片门极细光框线（防止暗部与黑边完全融为一体）
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, marginTop - 0.5);
  ctx.lineTo(finalW, marginTop - 0.5);
  ctx.moveTo(0, barTop + 0.5);
  ctx.lineTo(finalW, barTop + 0.5);
  ctx.stroke();
  ctx.restore();

  const centerX = finalW / 2;

  // 顶部遮幅专注器材与光学规格（绝不与底部地点重复）
  const topTitle = uppercaseKeepingOpticalUnits(
    [modelText, lensText].filter(Boolean).join(' · ')
  );
  if (topTitle) {
    const topSize = Math.max(8.5, marginTop * 0.165 * fontScale);
    drawTrackedText(ctx, topTitle, centerX, marginTop * 0.5, {
      weight: 500,
      size: topSize,
      stack: fontStack,
      color: 'rgba(242, 237, 226, 0.56)',
      align: 'center',
      trackingEm: 0.20,
      maxWidth: drawW * 0.90,
    });
  }

  // 底部遮幅：Criterion 标准暖米白衬线对白/题名 + 清晰银灰卷轴参数
  const mainSub =
    [authorText, locationText].filter(Boolean).join(' — ') ||
    modelText;
  const telemetry = [specString, dateText, gpsText].filter(Boolean).join(' · ');

  const subSize = Math.max(12.5, bottomBar * 0.17 * fontScale);
  const specSize = Math.max(8.5, bottomBar * 0.092 * fontScale);

  if (mainSub && telemetry) {
    drawTrackedText(ctx, mainSub, centerX, barTop + bottomBar * 0.39, {
      weight: 400,
      size: subSize,
      stack: EDITORIAL_SERIF_STACK,
      color: '#F2EDE2',
      align: 'center',
      trackingEm: 0.055,
      maxWidth: drawW * 0.88,
    });
    drawTrackedText(ctx, telemetry, centerX, barTop + bottomBar * 0.70, {
      weight: 400,
      size: specSize,
      stack: MONO_STACK,
      color: 'rgba(242, 237, 226, 0.68)',
      align: 'center',
      trackingEm: 0.11,
      maxWidth: drawW * 0.90,
    });
  } else if (mainSub || telemetry) {
    drawTrackedText(ctx, mainSub || telemetry, centerX, barTop + bottomBar * 0.5, {
      weight: 400,
      size: subSize,
      stack: EDITORIAL_SERIF_STACK,
      color: '#F2EDE2',
      align: 'center',
      trackingEm: 0.055,
      maxWidth: drawW * 0.88,
    });
  }
}

/* ===========================
 * 11. 五色圆标（Chromatic Dots Specimen）
 * =========================== */
interface ColorWheelParams {
  barTop: number;
  bottomBar: number;
  marginX: number;
  drawW: number;
  bgColor: string;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  isDark: boolean;
  isFestive: boolean;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  swatches: PaletteSwatch[];
  logoImg: HTMLImageElement | null;
  modelText: string;
  specString: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawColorWheelBar(ctx: CanvasRenderingContext2D, p: ColorWheelParams) {
  const {
    barTop,
    bottomBar,
    marginX,
    drawW,
    textColor,
    subTextColor,
    dividerColor,
    isDark,
    isFestive,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    swatches,
    logoImg,
    modelText,
    specString,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const count = swatches.length;
  if (count === 0) return;

  const centerX = marginX + drawW / 2;
  const effScale = fontScale * landscapeBoost;

  // 1. 居中聚拢的五枚颜料圆标集群（锁定 gap / D ≈ 0.95，杜绝横屏散落成孤岛）
  const dotD = Math.max(18, Math.min(bottomBar * 0.215, drawW * 0.072));
  const dotR = dotD / 2;
  const hexFontSize = Math.max(8, bottomBar * 0.052 * effScale);

  ctx.font = makeFontString(500, hexFontSize, MONO_STACK);
  const sampleHexW = measureTrackedText(ctx, '#FFFFFF', hexFontSize * 0.055);

  const idealPitch = Math.max(dotD * 1.95, sampleHexW * 1.36);
  const maxClusterW = drawW * 0.78;
  const pitch =
    count > 1
      ? Math.min(idealPitch, Math.max(dotD * 1.25, (maxClusterW - dotD) / (count - 1)))
      : 0;
  const clusterW = pitch * (count - 1) + dotD;
  const firstCx = centerX - (pitch * (count - 1)) / 2;

  const dotCy = barTop + bottomBar * 0.275;
  const hexY = dotCy + dotR + hexFontSize * 1.35;

  const rimColor = isFestive
    ? 'rgba(242, 211, 136, 0.38)'
    : isDark
      ? 'rgba(255, 255, 255, 0.16)'
      : 'rgba(0, 0, 0, 0.085)';

  swatches.forEach((swatch, idx) => {
    const cx = firstCx + idx * pitch;

    // 浅色/暖白相纸上赋予极克制的物理接触柔影，告别扁平 PPT 圆点感
    ctx.save();
    if (!isDark) {
      ctx.shadowColor = 'rgba(20, 16, 12, 0.10)';
      ctx.shadowBlur = Math.max(2, dotD * 0.09);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(1, dotD * 0.035);
    }
    ctx.fillStyle = swatch.hex;
    ctx.beginPath();
    ctx.arc(cx, dotCy, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 1px 内缩护边，确保极浅色不融白纸、极深色不融黑纸
    ctx.save();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, dotCy, Math.max(1, dotR - 0.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.86;
    drawTrackedText(ctx, swatch.hex, cx, hexY, {
      weight: 500,
      size: hexFontSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'center',
      trackingEm: 0.055,
      maxWidth: count > 1 ? Math.max(dotD, pitch * 0.92) : drawW * 0.5,
    });
    ctx.restore();
  });

  const segments = [modelText, specString, rightSlotText, gpsText ?? ''].filter((s) => s.trim().length > 0);
  const hasLogo = Boolean(logoImg);
  const hasMetaRow = hasLogo || segments.length > 0;
  const hasAuthor = authorText.trim().length > 0;

  // 2. 与圆标集群严格等宽的 0.75px 居中建筑感细线，建立上下视觉中轴锚定
  if (hasMetaRow || hasAuthor) {
    const ruleY = Math.round(barTop + bottomBar * 0.565) + 0.5;
    ctx.save();
    ctx.strokeStyle = dividerColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(0.75, bottomBar * 0.0028);
    ctx.beginPath();
    ctx.moveTo(centerX - clusterW / 2, ruleY);
    ctx.lineTo(centerX + clusterW / 2, ruleY);
    ctx.stroke();
    ctx.restore();
  }

  // 3. 居中光学对称参数行：[Brand Logo] | Model | Spec | Location/Date
  if (hasMetaRow) {
    const metaY = barTop + bottomBar * (hasAuthor ? 0.715 : 0.755);
    const maxRowW = drawW * 0.88;
    let metaSize = Math.max(9, bottomBar * 0.072 * effScale);
    let logoH = Math.max(11, bottomBar * (isBadge ? 0.132 : 0.105) * effScale);

    const measureRow = (mSize: number, lH: number) => {
      const gapX = Math.max(8, mSize * 1.05);
      const trackingEm = 0.035;
      const fittedLogo = logoImg
        ? computeFittedLogoSize(logoImg, lH, drawW * 0.18)
        : { w: 0, h: 0 };
      const segWidths = segments.map((seg, idx) => {
        const weight = idx === 0 && modelText ? 500 : 400;
        ctx.font = makeFontString(weight, mSize, fontStack);
        return measureTrackedText(ctx, seg, mSize * trackingEm);
      });
      const itemCount = (logoImg ? 1 : 0) + segments.length;
      const dividersW = Math.max(0, itemCount - 1) * (gapX * 2 + 1);
      const totalW =
        fittedLogo.w + segWidths.reduce((sum, w) => sum + w, 0) + dividersW;
      return { gapX, trackingEm, fittedLogo, segWidths, totalW };
    };

    let row = measureRow(metaSize, logoH);
    if (row.totalW > maxRowW && row.totalW > 0) {
      const shrink = Math.max(0.62, maxRowW / row.totalW);
      metaSize *= shrink;
      logoH *= shrink;
      row = measureRow(metaSize, logoH);
    }

    let cursorX = centerX - row.totalW / 2;
    const drawDivider = () => {
      const lineX = Math.round(cursorX + row.gapX) + 0.5;
      const lineH = metaSize * 1.08;
      ctx.save();
      ctx.strokeStyle = dividerColor;
      ctx.lineWidth = Math.max(0.8, metaSize * 0.055);
      ctx.beginPath();
      ctx.moveTo(lineX, metaY - lineH / 2);
      ctx.lineTo(lineX, metaY + lineH / 2);
      ctx.stroke();
      ctx.restore();
      cursorX += row.gapX * 2 + 1;
    };

    if (logoImg) {
      ctx.drawImage(
        logoImg,
        cursorX,
        metaY - row.fittedLogo.h / 2,
        row.fittedLogo.w,
        row.fittedLogo.h
      );
      cursorX += row.fittedLogo.w;
      if (segments.length > 0) {
        drawDivider();
      }
    }

    segments.forEach((seg, idx) => {
      const isModelSeg = idx === 0 && Boolean(modelText);
      const isSpecSeg = seg === specString;
      drawTrackedText(ctx, seg, cursorX, metaY, {
        weight: isModelSeg ? 500 : 400,
        size: metaSize,
        stack: fontStack,
        color: isModelSeg || isSpecSeg ? textColor : subTextColor,
        align: 'left',
        trackingEm: row.trackingEm,
      });
      cursorX += row.segWidths[idx];
      if (idx < segments.length - 1) {
        drawDivider();
      }
    });
  }

  // 4. 可选衬线斜体摄影师署名（与博物馆装裱一脉相承的典藏落款）
  if (hasAuthor) {
    const authorY = barTop + bottomBar * 0.86;
    const authorSize = Math.max(8.5, bottomBar * 0.068 * effScale);
    drawTrackedText(ctx, authorText, centerX, authorY, {
      weight: 500,
      italic: true,
      size: authorSize,
      stack: EDITORIAL_SERIF_STACK,
      color: subTextColor,
      align: 'center',
      trackingEm: 0.055,
      maxWidth: drawW * 0.84,
    });
  }
}

/* ===========================
 * 12. 策展展签（Archival Wall Plaque）
 * =========================== */
interface ExhibitionPlaqueParams {
  barTop: number;
  bottomBar: number;
  marginX: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  modelText: string;
  lensText: string;
  specString: string;
  dateText: string;
  locationText: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawExhibitionPlaqueBar(
  ctx: CanvasRenderingContext2D,
  p: ExhibitionPlaqueParams
) {
  const {
    barTop,
    bottomBar,
    marginX,
    drawW,
    textColor,
    subTextColor,
    dividerColor,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    logoImg,
    modelText,
    lensText,
    specString,
    dateText,
    locationText,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const effScale = fontScale * landscapeBoost;
  const leftEdge = marginX;
  const rightEdge = marginX + drawW;

  // 策展眉线（与画面宽度严丝合缝）
  const ruleY = Math.round(barTop + bottomBar * 0.175) + 0.5;
  ctx.save();
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = Math.max(0.75, bottomBar * 0.0045);
  ctx.beginPath();
  ctx.moveTo(leftEdge, ruleY);
  ctx.lineTo(rightEdge, ruleY);
  ctx.stroke();
  ctx.restore();

  const row1Y = barTop + bottomBar * 0.45;
  const row2Y = barTop + bottomBar * 0.72;

  const titleSize = Math.max(13, bottomBar * 0.165 * effScale);
  const subSize = Math.max(8.5, bottomBar * 0.076 * effScale);
  const catalogSize = Math.max(8.5, bottomBar * 0.074 * effScale);

  const leftMaxW = drawW * 0.56;
  const rightMaxW = drawW * 0.38;

  // 左栏：优雅大号衬线斜体作品/地点名 + 作品来源副行
  const primaryTitle =
    locationText || authorText || modelText || 'Untitled Study';
  const leftSubParts = [
    authorText && authorText !== primaryTitle ? authorText : '',
    modelText && modelText !== primaryTitle ? modelText : '',
    lensText,
    gpsText,
  ].filter(Boolean);
  const leftSub = leftSubParts.join(' · ');

  drawTrackedText(ctx, primaryTitle, leftEdge, row1Y, {
    weight: 500,
    italic: true,
    size: titleSize,
    stack: EDITORIAL_SERIF_STACK,
    color: textColor,
    align: 'left',
    trackingEm: 0.02,
    maxWidth: leftMaxW,
  });

  if (leftSub) {
    drawTrackedText(ctx, leftSub, leftEdge, row2Y, {
      weight: 400,
      size: subSize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.03,
      maxWidth: leftMaxW,
    });
  }

  // 右栏：档案编号或品牌标 + 等宽光学参数（严格共享 row1Y / row2Y 基线）
  const archiveStamp = dateText
    ? `ARCHIVE · ${dateText}`
    : 'ARCHIVAL PRINT';

  if (logoImg) {
    const logoH = Math.max(12, bottomBar * (isBadge ? 0.18 : 0.145) * effScale);
    const fitted = computeFittedLogoSize(logoImg, logoH, rightMaxW * 0.72);
    ctx.drawImage(logoImg, rightEdge - fitted.w, row1Y - fitted.h / 2, fitted.w, fitted.h);
  } else {
    drawTrackedText(ctx, archiveStamp, rightEdge, row1Y, {
      weight: 500,
      size: catalogSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'right',
      trackingEm: 0.12,
      maxWidth: rightMaxW,
    });
  }

  const rightBottom = [specString, logoImg && dateText ? dateText : '']
    .filter(Boolean)
    .join(' · ');
  if (rightBottom) {
    drawTrackedText(ctx, rightBottom, rightEdge, row2Y, {
      weight: 500,
      size: catalogSize,
      stack: MONO_STACK,
      color: textColor,
      align: 'right',
      trackingEm: 0.04,
      maxWidth: rightMaxW,
    });
  }
}

/* ===========================
 * 13. 旅行邮戳（Postcard & Postmark）
 * =========================== */
interface PostcardStampParams {
  barTop: number;
  bottomBar: number;
  marginX: number;
  drawW: number;
  textColor: string;
  subTextColor: string;
  isDark: boolean;
  isFestive: boolean;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  modelText: string;
  lensText: string;
  specString: string;
  dateText: string;
  timeText: string;
  gpsText: string;
  locationText: string;
  rightSlotText: string;
  authorText: string;
}

function drawPostcardStampBar(ctx: CanvasRenderingContext2D, p: PostcardStampParams) {
  const {
    barTop,
    bottomBar,
    marginX,
    drawW,
    textColor,
    subTextColor,
    isDark,
    isFestive,
    fontStack,
    fontScale,
    landscapeBoost,
    modelText,
    lensText,
    specString,
    dateText,
    timeText,
    gpsText,
    locationText,
    rightSlotText,
    authorText,
  } = p;

  const effScale = fontScale * landscapeBoost;
  const centerY = barTop + bottomBar * 0.5;

  // 右侧：经典航空邮戳双环 + 左侧三条波浪销票线
  const stampR = Math.max(18, Math.min(bottomBar * 0.32, drawW * 0.118));
  const cx = marginX + drawW - stampR * 1.05;
  const cy = centerY;
  const waveLen = stampR * 0.82;

  const inkColor = isFestive
    ? 'rgba(242, 211, 136, 0.82)'
    : isDark
      ? 'rgba(244, 244, 245, 0.72)'
      : 'rgba(38, 32, 26, 0.70)';

  // 3 条细腻波浪销票线（位于邮戳左侧）
  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.36;
  ctx.lineWidth = Math.max(0.8, stampR * 0.026);
  const waveStartX = cx - stampR * 1.12 - waveLen;
  const waveSpacing = stampR * 0.30;
  const amp = stampR * 0.085;
  for (let row = -1; row <= 1; row += 1) {
    const wy = cy + row * waveSpacing;
    ctx.beginPath();
    const segs = 3;
    const segW = waveLen / segs;
    ctx.moveTo(waveStartX, wy);
    for (let s = 0; s < segs; s += 1) {
      const sx = waveStartX + s * segW;
      ctx.quadraticCurveTo(sx + segW * 0.25, wy - amp, sx + segW * 0.5, wy);
      ctx.quadraticCurveTo(sx + segW * 0.75, wy + amp, sx + segW, wy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 倾斜 -7° 的双同心圆邮政印章
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-7 * Math.PI) / 180);

  ctx.strokeStyle = inkColor;
  ctx.lineWidth = Math.max(1.1, stampR * 0.036);
  ctx.beginPath();
  ctx.arc(0, 0, stampR, 0, Math.PI * 2);
  ctx.stroke();

  const innerR = stampR * 0.74;
  ctx.lineWidth = Math.max(0.75, stampR * 0.022);
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();

  // 中间日期桥双横线
  const bridgeHalfH = stampR * 0.245;
  const chordX = Math.sqrt(Math.max(0, innerR * innerR - bridgeHalfH * bridgeHalfH));
  ctx.lineWidth = Math.max(0.8, stampR * 0.024);
  ctx.beginPath();
  ctx.moveTo(-chordX, -bridgeHalfH);
  ctx.lineTo(chordX, -bridgeHalfH);
  ctx.moveTo(-chordX, bridgeHalfH);
  ctx.lineTo(chordX, bridgeHalfH);
  ctx.stroke();

  // 左右内外环之间的复古邮戳小圆点
  const dotR = Math.max(0.9, stampR * 0.032);
  ctx.fillStyle = inkColor;
  ctx.beginPath();
  ctx.arc(-stampR * 0.87, 0, dotR, 0, Math.PI * 2);
  ctx.arc(stampR * 0.87, 0, dotR, 0, Math.PI * 2);
  ctx.fill();

  // 桥内拍摄日期
  const bridgeLabel = dateText || 'POSTMARK';
  drawTrackedText(ctx, bridgeLabel, 0, 0, {
    weight: 600,
    size: Math.max(6.5, stampR * 0.23),
    stack: MONO_STACK,
    color: inkColor,
    align: 'center',
    trackingEm: 0.05,
    maxWidth: chordX * 1.76,
    minSize: 5.5,
  });

  // 上弧区城市 / 地点简标（留足内环安全弦距）
  const topStamp = (locationText || 'AIR MAIL').toUpperCase();
  drawTrackedText(ctx, topStamp, 0, -stampR * 0.49, {
    weight: 600,
    size: Math.max(6, stampR * 0.175),
    stack: fontStack,
    color: inkColor,
    align: 'center',
    trackingEm: 0.10,
    maxWidth: stampR * 0.92,
    minSize: 5,
  });

  // 下弧区拍摄时间或航空标识
  const botStamp = timeText || 'PHOTO POST';
  drawTrackedText(ctx, botStamp, 0, stampR * 0.49, {
    weight: 500,
    size: Math.max(5.8, stampR * 0.17),
    stack: MONO_STACK,
    color: inkColor,
    align: 'center',
    trackingEm: 0.08,
    maxWidth: stampR * 0.90,
    minSize: 5,
  });
  ctx.restore();

  // 左侧手札式信息区（严格避让波浪线与邮戳）
  const leftX = marginX;
  const maxLeftW = Math.max(80, waveStartX - leftX - Math.max(14, drawW * 0.032));

  const titleSize = Math.max(12.5, bottomBar * 0.155 * effScale);
  const specSize = Math.max(8.5, bottomBar * 0.082 * effScale);
  const gpsSize = Math.max(7.8, bottomBar * 0.066 * effScale);

  const primaryText =
    [locationText, authorText].filter(Boolean).join(' · ') ||
    modelText ||
    'Field Notes';
  const middleText = [
    primaryText === modelText ? '' : modelText,
    specString,
  ]
    .filter(Boolean)
    .join(' · ');
  const bottomNote = gpsText || lensText || (dateText && timeText ? `${dateText} ${timeText}` : '');

  const hasRow3 = Boolean(bottomNote);
  const row1Y = hasRow3 ? centerY - bottomBar * 0.21 : centerY - bottomBar * 0.12;
  const row2Y = hasRow3 ? centerY + bottomBar * 0.035 : centerY + bottomBar * 0.14;
  const row3Y = centerY + bottomBar * 0.24;

  drawTrackedText(ctx, primaryText, leftX, row1Y, {
    weight: 500,
    italic: true,
    size: titleSize,
    stack: EDITORIAL_SERIF_STACK,
    color: textColor,
    align: 'left',
    trackingEm: 0.025,
    maxWidth: maxLeftW,
  });

  if (middleText) {
    drawTrackedText(ctx, middleText, leftX, row2Y, {
      weight: 400,
      size: specSize,
      stack: fontStack,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.03,
      maxWidth: maxLeftW,
    });
  }

  if (hasRow3) {
    ctx.save();
    ctx.globalAlpha = 0.82;
    drawTrackedText(ctx, bottomNote, leftX, row3Y, {
      weight: 400,
      size: gpsSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.06,
      maxWidth: maxLeftW,
    });
    ctx.restore();
  }
}

/* ===========================
 * 14. 取景器肩屏（Optical Viewfinder & Top LCD）
 * =========================== */
interface ViewfinderHudParams {
  marginX: number;
  marginTop: number;
  drawW: number;
  drawH: number;
  barTop: number;
  bottomBar: number;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  isDark: boolean;
  isFestive: boolean;
  brandId: BrandId;
  fontStack: string;
  fontScale: number;
  landscapeBoost: number;
  isBadge: boolean;
  logoImg: HTMLImageElement | null;
  modelText: string;
  lensText: string;
  specSpaced: string;
  dateTimeText: string;
  rightSlotText: string;
  gpsText?: string;
  authorText: string;
}

function drawViewfinderHudTemplate(
  ctx: CanvasRenderingContext2D,
  p: ViewfinderHudParams
) {
  const {
    marginX,
    marginTop,
    drawW,
    drawH,
    barTop,
    bottomBar,
    textColor,
    subTextColor,
    dividerColor,
    isDark,
    isFestive,
    brandId,
    fontStack,
    fontScale,
    landscapeBoost,
    isBadge,
    logoImg,
    modelText,
    lensText,
    specSpaced,
    dateTimeText,
    rightSlotText,
    gpsText,
    authorText,
  } = p;

  const shortSide = Math.min(drawW, drawH);
  const effScale = fontScale * landscapeBoost;
  const accentColor = resolveBrandAccentColor(brandId, isFestive);

  // 0. 画面边缘极细片门界线，保证亮暗照片与机身底色边界清晰利落
  drawMuseumPrintHairline(ctx, marginX, marginTop, drawW, drawH, isDark);

  // 1. 画面外缘极细光学取景框四角 L 形标线（绝不遮挡照片内容）
  const bracketOffset = Math.max(4, Math.min(marginX * 0.42, Math.round(shortSide * 0.0085)));
  const armLen = Math.max(10, Math.round(shortSide * 0.022));
  const bx0 = marginX - bracketOffset;
  const by0 = marginTop - bracketOffset;
  const bx1 = marginX + drawW + bracketOffset;
  const by1 = marginTop + drawH + bracketOffset;

  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(244, 244, 245, 0.36)' : 'rgba(22, 22, 24, 0.30)';
  ctx.lineWidth = Math.max(1, shortSide * 0.001);
  ctx.beginPath();
  // 左上
  ctx.moveTo(bx0, by0 + armLen);
  ctx.lineTo(bx0, by0);
  ctx.lineTo(bx0 + armLen, by0);
  // 右上
  ctx.moveTo(bx1 - armLen, by0);
  ctx.lineTo(bx1, by0);
  ctx.lineTo(bx1, by0 + armLen);
  // 左下
  ctx.moveTo(bx0, by1 - armLen);
  ctx.lineTo(bx0, by1);
  ctx.lineTo(bx0 + armLen, by1);
  // 右下
  ctx.moveTo(bx1 - armLen, by1);
  ctx.lineTo(bx1, by1);
  ctx.lineTo(bx1, by1 - armLen);
  ctx.stroke();
  ctx.restore();

  // 2. 顶部极微光学状态眉行（留白充足时显示）
  if (marginTop >= 22) {
    const topY = marginTop * 0.46;
    const topSize = Math.max(7.5, Math.min(marginTop * 0.24, shortSide * 0.013) * fontScale);
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawTrackedText(ctx, 'AF-S · RAW', marginX, topY, {
      weight: 500,
      size: topSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'left',
      trackingEm: 0.14,
      maxWidth: drawW * 0.45,
    });
    const topRightHud = [gpsText, dateTimeText].filter(Boolean).join(' · ');
    if (topRightHud) {
      drawTrackedText(ctx, topRightHud, marginX + drawW, topY, {
        weight: 500,
        size: topSize,
        stack: MONO_STACK,
        color: subTextColor,
        align: 'right',
        trackingEm: 0.10,
        maxWidth: drawW * 0.62,
      });
    }
    ctx.restore();
  }

  // 3. 底部三段式机身肩屏面板（左：机身/Logo，中：13格曝光标尺，右：等宽光学参数）
  const centerX = marginX + drawW / 2;
  const centerY = barTop + bottomBar * 0.52;
  const leftEdge = marginX;
  const rightEdge = marginX + drawW;

  const showCenterMeter = drawW >= 260;
  const meterW = showCenterMeter ? Math.min(drawW * 0.27, bottomBar * 1.55) : 0;
  const sideGap = showCenterMeter ? Math.max(12, drawW * 0.03) : Math.max(14, drawW * 0.04);
  const sideMaxW = showCenterMeter
    ? Math.max(54, (drawW - meterW) / 2 - sideGap)
    : drawW * 0.46;

  const primarySize = Math.max(9.5, bottomBar * 0.115 * effScale);
  const subSize = Math.max(7.8, bottomBar * 0.075 * effScale);
  const rowGap = bottomBar * 0.165;
  const row1Y = centerY - rowGap * 0.65;
  const row2Y = centerY + rowGap * 0.78;

  // 左段：品牌 Logo 或机身型号 + 镜头/署名
  const leftSub = lensText || authorText;
  if (logoImg) {
    const logoH = Math.max(12, bottomBar * (isBadge ? 0.19 : 0.15) * effScale);
    const fitted = computeFittedLogoSize(logoImg, logoH, sideMaxW * 0.85);
    ctx.drawImage(logoImg, leftEdge, (leftSub ? row1Y : centerY) - fitted.h / 2, fitted.w, fitted.h);
    if (leftSub) {
      drawTrackedText(ctx, leftSub, leftEdge, row2Y, {
        weight: 400,
        size: subSize,
        stack: MONO_STACK,
        color: subTextColor,
        align: 'left',
        trackingEm: 0.04,
        maxWidth: sideMaxW,
      });
    }
  } else {
    const modelLabel = (modelText || 'OPTICAL SYSTEM').toUpperCase();
    drawTrackedText(ctx, modelLabel, leftEdge, leftSub ? row1Y : centerY, {
      weight: 600,
      size: primarySize,
      stack: fontStack,
      color: textColor,
      align: 'left',
      trackingEm: 0.07,
      maxWidth: sideMaxW,
    });
    if (leftSub) {
      drawTrackedText(ctx, leftSub, leftEdge, row2Y, {
        weight: 400,
        size: subSize,
        stack: MONO_STACK,
        color: subTextColor,
        align: 'left',
        trackingEm: 0.04,
        maxWidth: sideMaxW,
      });
    }
  }

  // 中段：精密 13 档曝光标尺（-2 · · -1 · · 0 · · +1 · · +2）+ 品牌色居中指针
  if (showCenterMeter) {
    const meterLeft = centerX - meterW / 2;
    const baselineY = centerY + bottomBar * 0.055;
    const majorH = Math.max(6, bottomBar * 0.088);
    const minorH = majorH * 0.52;
    const ticks = 12; // 13 条刻度线 (-6 .. +6)

    ctx.save();
    // 水平基准轨线
    ctx.strokeStyle = dividerColor;
    ctx.lineWidth = Math.max(0.8, bottomBar * 0.0055);
    ctx.beginPath();
    ctx.moveTo(meterLeft, baselineY);
    ctx.lineTo(meterLeft + meterW, baselineY);
    ctx.stroke();

    // 13 根精密垂直刻度
    for (let i = 0; i <= ticks; i += 1) {
      const tx = meterLeft + (meterW * i) / ticks;
      const isCenter = i === 6;
      const isMajor = i % 3 === 0;
      const h = isCenter ? majorH * 1.18 : isMajor ? majorH : minorH;
      ctx.strokeStyle = isCenter ? textColor : isMajor ? subTextColor : dividerColor;
      ctx.lineWidth = Math.max(0.85, bottomBar * (isCenter ? 0.009 : 0.006));
      ctx.beginPath();
      ctx.moveTo(tx, baselineY);
      ctx.lineTo(tx, baselineY - h);
      ctx.stroke();
    }

    // 正中 0 位上方品牌主题色倒三角指针
    const triSize = Math.max(3.5, bottomBar * 0.036);
    const triTipY = baselineY - majorH * 1.18 - Math.max(2.5, bottomBar * 0.022);
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(centerX, triTipY);
    ctx.lineTo(centerX - triSize * 0.85, triTipY - triSize * 1.1);
    ctx.lineTo(centerX + triSize * 0.85, triTipY - triSize * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 刻度数字 (-2, 0, +2)
    const numSize = Math.max(7, bottomBar * 0.058 * fontScale);
    const numY = baselineY + numSize * 1.15;
    drawTrackedText(ctx, '-2', meterLeft, numY, {
      weight: 500,
      size: numSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'center',
    });
    drawTrackedText(ctx, '0', centerX, numY, {
      weight: 600,
      size: numSize,
      stack: MONO_STACK,
      color: textColor,
      align: 'center',
    });
    drawTrackedText(ctx, '+2', meterLeft + meterW, numY, {
      weight: 500,
      size: numSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'center',
    });
  }

  // 右段：等宽数字四要素 + 地点/署名
  const rightSub = rightSlotText || (logoImg ? modelText : '') || authorText;
  if (specSpaced) {
    drawTrackedText(ctx, specSpaced, rightEdge, rightSub ? row1Y : centerY, {
      weight: 600,
      size: primarySize * 0.94,
      stack: MONO_STACK,
      color: textColor,
      align: 'right',
      trackingEm: 0.02,
      maxWidth: sideMaxW,
    });
  }
  if (rightSub) {
    drawTrackedText(ctx, rightSub, rightEdge, specSpaced ? row2Y : centerY, {
      weight: 400,
      size: subSize,
      stack: MONO_STACK,
      color: subTextColor,
      align: 'right',
      trackingEm: 0.04,
      maxWidth: sideMaxW,
    });
  }
}

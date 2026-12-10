import exifr from 'exifr';
import { detectBrand } from '../data/brands';
import type { ExifMeta, PhotoItem } from '../types';
import { decodeFileToBitmap } from './imageDecoder';

function formatShutter(exposureTime?: number): string {
  if (!exposureTime || exposureTime <= 0) return '';
  if (exposureTime >= 1) {
    const rounded = Math.round(exposureTime * 10) / 10;
    return `${rounded}s`;
  }
  const denom = Math.round(1 / exposureTime);
  if (denom <= 1) return '1s';
  return `1/${denom}s`;
}

function formatAperture(fNumber?: number): string {
  if (!fNumber || fNumber <= 0) return '';
  const rounded = Math.round(fNumber * 10) / 10;
  return `f/${rounded}`;
}

function formatFocalLength(fl?: number): string {
  if (!fl || fl <= 0) return '';
  return `${Math.round(fl)}mm`;
}

function formatIso(iso?: number | number[]): string {
  const val = Array.isArray(iso) ? iso[0] : iso;
  if (!val || val <= 0) return '';
  return `ISO${Math.round(val)}`;
}

function formatDate(dateVal?: Date | string): string {
  if (!dateVal) return '';
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd}`;
}

function formatTime(dateVal?: Date | string): string {
  if (!dateVal) return '';
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

function toDms(value: number, posHemisphere: string, negHemisphere: string): string {
  const hemi = value >= 0 ? posHemisphere : negHemisphere;
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Math.round((minFloat - min) * 60);
  const finalSec = sec === 60 ? 0 : sec;
  const finalMin = sec === 60 ? min + 1 : min;
  return `${deg}°${String(finalMin).padStart(2, '0')}′${String(finalSec).padStart(2, '0')}″${hemi}`;
}

function formatGps(lat?: number, lon?: number): string {
  if (
    typeof lat !== 'number' ||
    typeof lon !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lon)
  ) {
    return '';
  }
  return `${toDms(lat, 'N', 'S')} ${toDms(lon, 'E', 'W')}`;
}

function cleanModelName(make: string, model: string): string {
  const m = model.trim();
  const mk = make.trim();
  if (!m) return mk;
  if (!mk) return m;
  const firstWord = mk.split(/\s+/)[0].toLowerCase();
  if (m.toLowerCase().startsWith(firstWord)) {
    return m;
  }
  return `${mk.split(/\s+/)[0]} ${m}`;
}

export async function parsePhotoExif(file: File): Promise<{ exif: ExifMeta; hasExif: boolean }> {
  try {
    const raw = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
    });

    if (!raw) {
      return {
        exif: emptyExif(),
        hasExif: false,
      };
    }

    const make = typeof raw.Make === 'string' ? raw.Make.trim() : '';
    const modelRaw = typeof raw.Model === 'string' ? raw.Model.trim() : '';
    const model = cleanModelName(make, modelRaw);
    const lens = typeof raw.LensModel === 'string' ? raw.LensModel.trim() : '';
    const focalLength = formatFocalLength(raw.FocalLength);
    const focalLength35mm = formatFocalLength(raw.FocalLengthIn35mmFormat);
    const aperture = formatAperture(raw.FNumber);
    const shutter = formatShutter(raw.ExposureTime);
    const iso = formatIso(raw.ISO ?? raw.ISOSpeedRatings);
    const dateRaw = raw.DateTimeOriginal ?? raw.CreateDate ?? raw.ModifyDate;
    const date = formatDate(dateRaw);
    const time = formatTime(dateRaw);
    const gps = formatGps(raw.latitude, raw.longitude);

    const hasAny = Boolean(model || focalLength || aperture || shutter || iso);

    return {
      exif: {
        brand: detectBrand(make, modelRaw),
        make,
        model,
        lens,
        focalLength,
        focalLength35mm,
        aperture,
        shutter,
        iso,
        date,
        time,
        gps,
        location: '',
        author: '',
      },
      hasExif: hasAny,
    };
  } catch {
    return {
      exif: emptyExif(),
      hasExif: false,
    };
  }
}

export function emptyExif(): ExifMeta {
  return {
    brand: 'none',
    make: '',
    model: '',
    lens: '',
    focalLength: '',
    focalLength35mm: '',
    aperture: '',
    shutter: '',
    iso: '',
    date: '',
    time: '',
    gps: '',
    location: '',
    author: '',
  };
}

/**
 * 仅生成用于 UI 预览与左侧队列的低内存位图 URL，避免原图常驻内存。
 */
export async function generateImagePreviews(file: File): Promise<{
  width: number;
  height: number;
  previewUrl: string;
  thumbUrl: string;
}> {
  const bitmap = await decodeFileToBitmap(file);
  const { width, height } = bitmap;

  const renderScaled = async (maxEdge: number, quality: number): Promise<string> => {
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, w, h);
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) return URL.createObjectURL(file);
    return URL.createObjectURL(blob);
  };

  try {
    const [previewUrl, thumbUrl] = await Promise.all([
      renderScaled(1600, 0.9),
      renderScaled(240, 0.78),
    ]);
    return { width, height, previewUrl, thumbUrl };
  } finally {
    bitmap.close();
  }
}

/**
 * 生成一张内置示例样片（模拟中画幅冷暖层次色调与 Hasselblad X2D EXIF），方便打开页面立即预览调参。
 */
export async function createSamplePhotoItem(): Promise<PhotoItem> {
  const w = 1600;
  const h = 2133;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w * 0.25, h);
  bg.addColorStop(0, '#091119');
  bg.addColorStop(0.45, '#12222F');
  bg.addColorStop(0.78, '#171C24');
  bg.addColorStop(1, '#07090C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 远景冷青蓝弧光
  ctx.save();
  const cyanGrad = ctx.createLinearGradient(w * 0.28, h * 0.08, w * 0.88, h * 0.84);
  cyanGrad.addColorStop(0, 'rgba(180, 232, 245, 0.78)');
  cyanGrad.addColorStop(0.38, 'rgba(48, 138, 158, 0.56)');
  cyanGrad.addColorStop(1, 'rgba(8, 22, 30, 0.88)');
  ctx.fillStyle = cyanGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h * 0.06);
  ctx.quadraticCurveTo(w * 0.92, h * 0.32, w * 0.96, h * 0.84);
  ctx.lineTo(w * 0.54, h * 0.94);
  ctx.quadraticCurveTo(w * 0.28, h * 0.52, w * 0.36, h * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 主体暖琥珀雕塑高光
  ctx.save();
  const orangeGrad = ctx.createRadialGradient(
    w * 0.64,
    h * 0.44,
    60,
    w * 0.62,
    h * 0.48,
    w * 0.78
  );
  orangeGrad.addColorStop(0, '#FFAE52');
  orangeGrad.addColorStop(0.24, '#F56600');
  orangeGrad.addColorStop(0.56, '#A33308');
  orangeGrad.addColorStop(0.85, 'rgba(32, 12, 6, 0.45)');
  orangeGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orangeGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.66, h * 0.48, w * 0.44, h * 0.52, -0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 细锐边缘高光线
  ctx.strokeStyle = 'rgba(255, 238, 218, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.40, h * 0.09);
  ctx.quadraticCurveTo(w * 0.31, h * 0.48, w * 0.51, h * 0.89);
  ctx.stroke();

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.95)
  );
  canvas.width = 0;
  canvas.height = 0;

  const file = new File([blob], 'Hasselblad_X2D_Sample.jpg', { type: 'image/jpeg' });
  const { width, height, previewUrl, thumbUrl } = await generateImagePreviews(file);

  return {
    id: `sample-${Date.now()}`,
    file,
    name: file.name,
    size: file.size,
    width,
    height,
    previewUrl,
    thumbUrl,
    selected: true,
    hasExif: true,
    isCustomized: false,
    exif: {
      brand: 'hasselblad',
      make: 'Hasselblad',
      model: 'Hasselblad X2D 100C',
      lens: 'XCD 55mm f/2.5V',
      focalLength: '55mm',
      focalLength35mm: '43mm',
      aperture: 'f/5.6',
      shutter: '1/125s',
      iso: 'ISO100',
      date: '2026.12.06',
      time: '16:39',
      gps: `34°03′08″N 118°14′37″W`,
      location: 'Los Angeles',
      author: 'Art Lasovsky',
    },
    overrides: {},
  };
}

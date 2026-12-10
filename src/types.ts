export type BrandId =
  | 'auto'
  | 'hasselblad'
  | 'leica'
  | 'sony'
  | 'canon'
  | 'nikon'
  | 'fujifilm'
  | 'apple'
  | 'ricoh'
  | 'olympus'
  | 'lumix'
  | 'sigma'
  | 'dji'
  | 'xiaomi'
  | 'zeiss'
  | 'kodak'
  | 'custom'
  | 'none';

export type TemplateId =
  | 'gallery-centered'
  | 'xiaomi-leica'
  | 'checkin-clock'
  | 'overlay-minimal'
  | 'blur-frame'
  | 'color-palette'
  | 'color-wheel'
  | 'exhibition-plaque'
  | 'postcard-stamp'
  | 'viewfinder-hud'
  | 'polaroid'
  | 'film-strip'
  | 'cinema-bar'
  | 'classic-split'
  | 'dark-gallery';

export type ThemeId = 'light' | 'dark' | 'warm' | 'festive';

export type FontFamilyId = 'sans' | 'serif' | 'mono';

export type RightSlotMode = 'location' | 'date' | 'both' | 'hidden';

export interface ExifMeta {
  brand: BrandId;
  make: string;
  model: string;
  lens: string;
  focalLength: string;
  focalLength35mm: string;
  aperture: string;
  shutter: string;
  iso: string;
  date: string;
  /** 拍摄时间（HH:mm），供打卡大时钟与小米双行水印使用 */
  time: string;
  /** 度分秒格式 GPS 坐标，如 34°03'08"N 118°14'37"W */
  gps: string;
  location: string;
  author: string;
}

export interface PhotoItem {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  thumbUrl: string;
  selected: boolean;
  exif: ExifMeta;
  overrides: Partial<ExifMeta>;
  isCustomized: boolean;
  hasExif: boolean;
  exportError?: string;
}

export interface FieldVisibility {
  logo: boolean;
  model: boolean;
  focalLength: boolean;
  aperture: boolean;
  shutter: boolean;
  iso: boolean;
  location: boolean;
  date: boolean;
  author: boolean;
  gps: boolean;
  /** 兼容旧版 localStorage 与预设 */
  rightSlot?: boolean;
}

export interface FrameStyle {
  template: TemplateId;
  /** 全局配色主题（纯白 / 曜黑 / 暖纸 / 节日红金），与模板解耦 */
  theme: ThemeId;
  backgroundColor: string;
  textColor: string;
  subTextColor: string;
  dividerColor: string;
  /** 横图外边距（占短边百分比） */
  marginLandscape: number;
  /** 竖图外边距（占短边百分比） */
  marginPortrait: number;
  /** 底部信息栏高度（占短边百分比） */
  bottomRatio: number;
  /** 字号倍率（0.7 - 1.5） */
  fontScale: number;
  fontFamily: FontFamilyId;
  rightSlotMode: RightSlotMode;
  use35mmEquivalent: boolean;
  customLogoDataUrl: string | null;
  fields: FieldVisibility;
}

export interface GlobalDefaults {
  author: string;
  location: string;
}

export interface ExportOptions {
  format: 'image/jpeg' | 'image/png' | 'image/webp';
  quality: number;
  /** 0 表示原图尺寸，其余为长边像素上限（不放大原图） */
  maxLongEdge: 0 | 2048 | 3840;
  filenameTemplate: string;
}

export interface StylePreset {
  id: string;
  name: string;
  style: FrameStyle;
}

export interface ExportProgress {
  active: boolean;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentName: string;
  cancelled: boolean;
  done: boolean;
  mode: 'directory' | 'zip' | 'single';
  failedItems: { name: string; reason: string }[];
}

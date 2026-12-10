import { create } from 'zustand';
import type {
  ExifMeta,
  ExportOptions,
  ExportProgress,
  FrameStyle,
  GlobalDefaults,
  PhotoItem,
  StylePreset,
} from '../types';
import {
  createSamplePhotoItem,
  generateImagePreviews,
  parsePhotoExif,
} from '../utils/exifParser';

const STORAGE_STYLE_KEY = 'photoborder_style_v1';
const STORAGE_DEFAULTS_KEY = 'photoborder_defaults_v1';
const STORAGE_PRESETS_KEY = 'photoborder_presets_v1';

export const DEFAULT_STYLE: FrameStyle = {
  template: 'gallery-centered',
  theme: 'light',
  backgroundColor: '#FFFFFF',
  textColor: '#1F1F1F',
  subTextColor: '#4A4A4A',
  dividerColor: '#D4D4D4',
  marginLandscape: 3.5,
  marginPortrait: 3.2,
  bottomRatio: 16.5,
  fontScale: 1.0,
  fontFamily: 'sans',
  rightSlotMode: 'location',
  use35mmEquivalent: false,
  customLogoDataUrl: null,
  fields: {
    logo: true,
    model: true,
    focalLength: true,
    aperture: true,
    shutter: true,
    iso: true,
    location: true,
    date: true,
    author: true,
    gps: true,
  },
};

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  format: 'image/jpeg',
  quality: 0.95,
  maxLongEdge: 0,
  filenameTemplate: '{name}_frame',
};

const INITIAL_EXPORT_PROGRESS: ExportProgress = {
  active: false,
  total: 0,
  completed: 0,
  succeeded: 0,
  failed: 0,
  currentName: '',
  cancelled: false,
  done: false,
  mode: 'zip',
  failedItems: [],
};

function normalizeStyleFields(rawFields: Partial<FrameStyle['fields']> | undefined): FrameStyle['fields'] {
  const legacyRightSlot = rawFields?.rightSlot;
  return {
    ...DEFAULT_STYLE.fields,
    ...rawFields,
    location: rawFields?.location ?? legacyRightSlot ?? true,
    date: rawFields?.date ?? legacyRightSlot ?? true,
    gps: rawFields?.gps ?? true,
  };
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (
      typeof fallback === 'object' &&
      fallback !== null &&
      'fields' in fallback &&
      typeof parsed?.fields === 'object'
    ) {
      return {
        ...fallback,
        ...parsed,
        fields: normalizeStyleFields(parsed.fields),
      };
    }
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function loadPresets(): StylePreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface ImportNotice {
  type: 'error' | 'warning';
  title: string;
  details: string[];
}

interface StoreState {
  photos: PhotoItem[];
  activePhotoId: string | null;
  importing: boolean;
  importNotice: ImportNotice | null;
  style: FrameStyle;
  globalDefaults: GlobalDefaults;
  exportOptions: ExportOptions;
  presets: StylePreset[];
  exportProgress: ExportProgress;

  addFiles: (files: FileList | File[]) => Promise<void>;
  dismissImportNotice: () => void;
  loadSamplePhoto: () => Promise<void>;
  setActivePhoto: (id: string) => void;
  toggleSelectPhoto: (id: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  invertSelection: () => void;
  removePhoto: (id: string) => void;
  removeSelected: () => void;

  updatePhotoOverride: (id: string, patch: Partial<ExifMeta>) => void;
  resetPhotoOverride: (id: string) => void;
  applyAuthorAndLocationToAll: (author: string, location: string) => void;

  updateStyle: (patch: Partial<FrameStyle>) => void;
  updateFieldVisibility: (patch: Partial<FrameStyle['fields']>) => void;
  resetStyle: () => void;
  updateGlobalDefaults: (patch: Partial<GlobalDefaults>) => void;
  updateExportOptions: (patch: Partial<ExportOptions>) => void;

  savePreset: (name: string) => void;
  applyPreset: (id: string) => void;
  deletePreset: (id: string) => void;

  setExportProgress: (patch: Partial<ExportProgress>) => void;
  resetExportProgress: () => void;
  markPhotoExportError: (id: string, error?: string) => void;
}

const ACCEPTED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/tiff',
]);

function isSupportedImage(file: File): boolean {
  if (ACCEPTED_MIME.has(file.type.toLowerCase())) return true;
  return /\.(jpe?g|png|webp|heic|heif|hif|tiff?)$/i.test(file.name);
}

export const useStore = create<StoreState>((set, get) => ({
  photos: [],
  activePhotoId: null,
  importing: false,
  importNotice: null,
  style: loadJson<FrameStyle>(STORAGE_STYLE_KEY, DEFAULT_STYLE),
  globalDefaults: loadJson<GlobalDefaults>(STORAGE_DEFAULTS_KEY, {
    author: '',
    location: '',
  }),
  exportOptions: DEFAULT_EXPORT_OPTIONS,
  presets: loadPresets(),
  exportProgress: INITIAL_EXPORT_PROGRESS,

  dismissImportNotice: () => set({ importNotice: null }),

  addFiles: async (input) => {
    const rawArr = Array.from(input);
    const fileArr = rawArr.filter(isSupportedImage);
    if (fileArr.length === 0) {
      if (rawArr.length > 0) {
        set({
          importNotice: {
            type: 'warning',
            title: '未检测到可支持的图片格式',
            details: ['目前支持 JPG、PNG、WebP、HEIC/HEIF/HIF 与 TIFF 格式。'],
          },
        });
      }
      return;
    }

    set({ importing: true, importNotice: null });
    const existingKeys = new Set(get().photos.map((p) => `${p.name}:${p.size}`));
    const added: PhotoItem[] = [];
    const failures: string[] = [];

    for (const file of fileArr) {
      const dedupeKey = `${file.name}:${file.size}`;
      if (existingKeys.has(dedupeKey)) continue;
      existingKeys.add(dedupeKey);

      try {
        const [{ exif, hasExif }, previews] = await Promise.all([
          parsePhotoExif(file),
          generateImagePreviews(file),
        ]);

        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          name: file.name,
          size: file.size,
          width: previews.width,
          height: previews.height,
          previewUrl: previews.previewUrl,
          thumbUrl: previews.thumbUrl,
          selected: true,
          exif,
          overrides: {},
          isCustomized: false,
          hasExif,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.error(`[PhotoBorder] 图片导入失败: ${file.name}`, err);
        failures.push(`${file.name}：${reason}`);
      }
    }

    set((state) => {
      const nextPhotos = [...state.photos, ...added];
      const nextActive = state.activePhotoId ?? added[0]?.id ?? null;
      const notice: ImportNotice | null =
        failures.length > 0
          ? {
              type: 'error',
              title:
                added.length > 0
                  ? `已导入 ${added.length} 张，${failures.length} 张解码失败`
                  : `${failures.length} 张图片解码失败`,
              details: failures.slice(0, 4),
            }
          : null;
      return {
        photos: nextPhotos,
        activePhotoId: nextActive,
        importing: false,
        importNotice: notice,
      };
    });
  },

  loadSamplePhoto: async () => {
    set({ importing: true });
    try {
      const sample = await createSamplePhotoItem();
      set((state) => ({
        photos: [sample, ...state.photos],
        activePhotoId: sample.id,
        importing: false,
      }));
    } catch {
      set({ importing: false });
    }
  },

  setActivePhoto: (id) => set({ activePhotoId: id }),

  toggleSelectPhoto: (id) =>
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === id ? { ...p, selected: !p.selected } : p
      ),
    })),

  selectAll: () =>
    set((state) => ({
      photos: state.photos.map((p) => ({ ...p, selected: true })),
    })),

  deselectAll: () =>
    set((state) => ({
      photos: state.photos.map((p) => ({ ...p, selected: false })),
    })),

  invertSelection: () =>
    set((state) => ({
      photos: state.photos.map((p) => ({ ...p, selected: !p.selected })),
    })),

  removePhoto: (id) =>
    set((state) => {
      const target = state.photos.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        URL.revokeObjectURL(target.thumbUrl);
      }
      const nextPhotos = state.photos.filter((p) => p.id !== id);
      let nextActive = state.activePhotoId;
      if (state.activePhotoId === id) {
        nextActive = nextPhotos[0]?.id ?? null;
      }
      return { photos: nextPhotos, activePhotoId: nextActive };
    }),

  removeSelected: () =>
    set((state) => {
      const remaining: PhotoItem[] = [];
      for (const p of state.photos) {
        if (p.selected) {
          URL.revokeObjectURL(p.previewUrl);
          URL.revokeObjectURL(p.thumbUrl);
        } else {
          remaining.push(p);
        }
      }
      const activeStillExists = remaining.some((p) => p.id === state.activePhotoId);
      return {
        photos: remaining,
        activePhotoId: activeStillExists ? state.activePhotoId : remaining[0]?.id ?? null,
      };
    }),

  updatePhotoOverride: (id, patch) =>
    set((state) => ({
      photos: state.photos.map((p) => {
        if (p.id !== id) return p;
        const nextOverrides = { ...p.overrides, ...patch };
        return { ...p, overrides: nextOverrides, isCustomized: true };
      }),
    })),

  resetPhotoOverride: (id) =>
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === id ? { ...p, overrides: {}, isCustomized: false } : p
      ),
    })),

  applyAuthorAndLocationToAll: (author, location) =>
    set((state) => {
      const nextDefaults = { author, location };
      localStorage.setItem(STORAGE_DEFAULTS_KEY, JSON.stringify(nextDefaults));
      return {
        globalDefaults: nextDefaults,
        photos: state.photos.map((p) => ({
          ...p,
          overrides: {
            ...p.overrides,
            author,
            location,
          },
        })),
      };
    }),

  updateStyle: (patch) =>
    set((state) => {
      const nextStyle = { ...state.style, ...patch };
      localStorage.setItem(STORAGE_STYLE_KEY, JSON.stringify(nextStyle));
      return { style: nextStyle };
    }),

  updateFieldVisibility: (patch) =>
    set((state) => {
      const nextStyle: FrameStyle = {
        ...state.style,
        fields: { ...state.style.fields, ...patch },
      };
      localStorage.setItem(STORAGE_STYLE_KEY, JSON.stringify(nextStyle));
      return { style: nextStyle };
    }),

  resetStyle: () => {
    localStorage.setItem(STORAGE_STYLE_KEY, JSON.stringify(DEFAULT_STYLE));
    set({ style: DEFAULT_STYLE });
  },

  updateGlobalDefaults: (patch) =>
    set((state) => {
      const next = { ...state.globalDefaults, ...patch };
      localStorage.setItem(STORAGE_DEFAULTS_KEY, JSON.stringify(next));
      return { globalDefaults: next };
    }),

  updateExportOptions: (patch) =>
    set((state) => ({
      exportOptions: { ...state.exportOptions, ...patch },
    })),

  savePreset: (name) =>
    set((state) => {
      const trimmed = name.trim();
      if (!trimmed) return state;
      const preset: StylePreset = {
        id: `preset-${Date.now()}`,
        name: trimmed,
        style: JSON.parse(JSON.stringify(state.style)),
      };
      const next = [preset, ...state.presets];
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(next));
      return { presets: next };
    }),

  applyPreset: (id) =>
    set((state) => {
      const found = state.presets.find((p) => p.id === id);
      if (!found) return state;
      const cloned = JSON.parse(JSON.stringify(found.style)) as FrameStyle;
      cloned.fields = normalizeStyleFields(cloned.fields);
      localStorage.setItem(STORAGE_STYLE_KEY, JSON.stringify(cloned));
      return { style: cloned };
    }),

  deletePreset: (id) =>
    set((state) => {
      const next = state.presets.filter((p) => p.id !== id);
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(next));
      return { presets: next };
    }),

  setExportProgress: (patch) =>
    set((state) => ({
      exportProgress: { ...state.exportProgress, ...patch },
    })),

  resetExportProgress: () => set({ exportProgress: INITIAL_EXPORT_PROGRESS }),

  markPhotoExportError: (id, error) =>
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === id ? { ...p, exportError: error } : p
      ),
    })),
}));

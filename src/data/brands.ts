import type { BrandId } from '../types';

export interface BrandDefinition {
  id: Exclude<BrandId, 'auto' | 'custom' | 'none'>;
  label: string;
  keywords: string[];
  /** 返回矢量 SVG 字符串，color 用于适配浅色/深色主题，isFestive 用于红金主题避色冲突 */
  getSvg: (color: string, isFestive?: boolean, compact?: boolean) => string;
  /** 是否属于圆形/方形徽章型标志（在横图上可略微放大以保持视觉分量） */
  isBadge?: boolean;
}

export const BRAND_LIST: BrandDefinition[] = [
  {
    id: 'hasselblad',
    label: 'Hasselblad',
    keywords: ['hasselblad', 'h4d', 'h5d', 'h6d', 'x1d', 'x2d', '907x'],
    getSvg: (color, isFestive, compact) => {
      const accent = isFestive ? '#F2D388' : '#F56600';
      if (compact) {
        return `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">
            <rect x="4" y="4" width="6.5" height="28" fill="${color}" />
            <rect x="25.5" y="4" width="6.5" height="28" fill="${accent}" />
            <rect x="10.5" y="14.5" width="15" height="6.5" fill="${color}" />
          </svg>`;
      }
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 310 38" width="310" height="38">
          <g transform="translate(8, 8)">
            <rect x="0" y="0" width="4.5" height="21" fill="${color}" />
            <rect x="14.5" y="0" width="4.5" height="21" fill="${accent}" />
            <rect x="4.5" y="8.2" width="10" height="4.4" fill="${color}" />
          </g>
          <text x="172" y="26.5" text-anchor="middle" fill="${color}"
            font-family="Georgia, 'Times New Roman', serif"
            font-weight="600" font-size="21.5" letter-spacing="7.2">HASSELBLAD</text>
        </svg>`;
    },
  },
  {
    id: 'leica',
    label: 'Leica',
    keywords: ['leica', 'q2', 'q3', 'm10', 'm11', 'sl2', 'sl3', 'd-lux', 'v-lux'],
    isBadge: true,
    getSvg: (_color, isFestive) => {
      if (isFestive) {
        // 小米新年红金版实心金章 + 红字镂空
        return `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
            <circle cx="32" cy="32" r="30" fill="#F2D388" />
            <text x="31.5" y="39" text-anchor="middle" fill="#8C181B"
              font-family="Georgia, 'Times New Roman', serif"
              font-style="italic" font-weight="700" font-size="21.5" letter-spacing="0.2">Leica</text>
          </svg>`;
      }
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
          <circle cx="32" cy="32" r="30" fill="#E20612" />
          <text x="31.5" y="39" text-anchor="middle" fill="#FFFFFF"
            font-family="Georgia, 'Times New Roman', serif"
            font-style="italic" font-weight="700" font-size="21.5" letter-spacing="0.2">Leica</text>
        </svg>`;
    },
  },
  {
    id: 'zeiss',
    label: 'ZEISS',
    keywords: ['zeiss', 'batis', 'otus', 'milvus', 'loxia', 'touit'],
    isBadge: true,
    getSvg: (_color, isFestive) => {
      const shieldFill = isFestive ? '#F2D388' : '#004EA2';
      const textColor = isFestive ? '#8C181B' : '#FFFFFF';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
          <path d="M8 8 H56 V36 C56 50 43 56 32 56 C21 56 8 50 8 36 Z" fill="${shieldFill}" />
          <text x="32" y="36" text-anchor="middle" fill="${textColor}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="800" font-size="14.5" letter-spacing="1.1">ZEISS</text>
        </svg>`;
    },
  },
  {
    id: 'sony',
    label: 'Sony',
    keywords: ['sony', 'ilce', 'dsc-', 'zv-'],
    getSvg: (color) => `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 38" width="180" height="38">
        <text x="90" y="28" text-anchor="middle" fill="${color}"
          font-family="Georgia, 'Times New Roman', serif"
          font-weight="700" font-size="26" letter-spacing="8.5">SONY</text>
      </svg>`,
  },
  {
    id: 'canon',
    label: 'Canon',
    keywords: ['canon', 'eos'],
    getSvg: (_color, isFestive) => {
      const fill = isFestive ? '#F2D388' : '#CC0000';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 40" width="176" height="40">
          <text x="88" y="30" text-anchor="middle" fill="${fill}"
            font-family="Georgia, 'Times New Roman', serif"
            font-weight="700" font-size="29" letter-spacing="2">Canon</text>
        </svg>`;
    },
  },
  {
    id: 'nikon',
    label: 'Nikon',
    keywords: ['nikon', 'nikkor', 'z 6', 'z 7', 'z 8', 'z 9', 'zf'],
    getSvg: (color, isFestive) => {
      const barFill = isFestive ? '#F2D388' : '#F4C300';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 40" width="168" height="40">
          <text x="78" y="29" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-style="italic" font-weight="800" font-size="28" letter-spacing="1.5">Nikon</text>
          <polygon points="134,8 143,8 136,31 127,31" fill="${barFill}" />
        </svg>`;
    },
  },
  {
    id: 'fujifilm',
    label: 'Fujifilm',
    keywords: ['fujifilm', 'fuji', 'x-t', 'x-pro', 'x100', 'gfx', 'x-h', 'x-s'],
    getSvg: (color, isFestive) => {
      const dot = isFestive ? color : '#009E60';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 40" width="240" height="40">
          <text x="114" y="29" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="800" font-size="24" letter-spacing="5.5">FUJIFILM</text>
          <circle cx="223" cy="24.5" r="3.2" fill="${dot}" />
        </svg>`;
    },
  },
  {
    id: 'apple',
    label: 'Apple / iPhone',
    keywords: ['apple', 'iphone', 'ipad'],
    isBadge: true,
    getSvg: (color) => `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 56" width="48" height="56">
        <path fill="${color}" d="M38.6 29.4c-.1-6.1 5-9.1 5.2-9.2-2.8-4.1-7.2-4.7-8.8-4.8-3.7-.4-7.3 2.2-9.2 2.2-1.9 0-4.8-2.2-7.9-2.1-4.1.1-7.8 2.4-9.9 6.1-4.3 7.4-1.1 18.4 3 24.4 2 2.9 4.4 6.2 7.6 6.1 3-.1 4.2-2 7.9-2 3.7 0 4.8 2 8 1.9 3.3-.1 5.4-3 7.4-5.9 2.3-3.4 3.3-6.7 3.4-6.9-.1-.1-6.6-2.5-6.7-9.8zM32.5 11.4c1.7-2.1 2.8-4.9 2.5-7.8-2.4.1-5.4 1.6-7.1 3.7-1.5 1.8-2.9 4.7-2.5 7.5 2.7.2 5.4-1.4 7.1-3.4z" />
      </svg>`,
  },
  {
    id: 'ricoh',
    label: 'Ricoh',
    keywords: ['ricoh', 'gr iii', 'gr ii', 'pentax'],
    getSvg: (color, isFestive) => {
      const grDot = isFestive ? color : '#DC2626';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40" width="200" height="40">
          <text x="92" y="29" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="800" font-size="25" letter-spacing="6.5">RICOH</text>
          <circle cx="177" cy="24.5" r="3.4" fill="${grDot}" />
        </svg>`;
    },
  },
  {
    id: 'olympus',
    label: 'Olympus / OM System',
    keywords: ['olympus', 'om digital', 'om system'],
    getSvg: (color, isFestive) => {
      const rule = isFestive ? color : '#D9A404';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 232 42" width="232" height="42">
          <text x="116" y="27" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="700" font-size="24" letter-spacing="6.5">OLYMPUS</text>
          <rect x="26" y="33" width="180" height="2.2" rx="1" fill="${rule}" />
        </svg>`;
    },
  },
  {
    id: 'lumix',
    label: 'Panasonic Lumix',
    keywords: ['panasonic', 'lumix'],
    getSvg: (color, isFestive) => {
      const dot = isFestive ? color : '#DC2626';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40" width="200" height="40">
          <text x="92" y="29" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="700" font-size="25" letter-spacing="6.5">LUMIX</text>
          <rect x="172" y="21" width="6.5" height="6.5" rx="1" fill="${dot}" />
        </svg>`;
    },
  },
  {
    id: 'sigma',
    label: 'Sigma',
    keywords: ['sigma', 'fp l', 'fp '],
    getSvg: (color) => `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 212 40" width="212" height="40">
        <path d="M14 10 H36 V14 H22 L31 20 L22 26 H36 V30 H14 V26 L24 20 L14 14 Z" fill="${color}" />
        <text x="122" y="28" text-anchor="middle" fill="${color}"
          font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
          font-weight="700" font-size="24" letter-spacing="7.5">SIGMA</text>
      </svg>`,
  },
  {
    id: 'dji',
    label: 'DJI',
    keywords: ['dji', 'mavic', 'osmo', 'hasselblad l2d', 'air 3', 'mini 4'],
    getSvg: (color) => `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 40" width="132" height="40">
        <text x="66" y="30" text-anchor="middle" fill="${color}"
          font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
          font-style="italic" font-weight="900" font-size="29" letter-spacing="4.5">DJI</text>
      </svg>`,
  },
  {
    id: 'xiaomi',
    label: 'Xiaomi',
    keywords: ['xiaomi', 'redmi', 'mi '],
    isBadge: true,
    getSvg: (_color, isFestive) => {
      const boxFill = isFestive ? '#F2D388' : '#FF6900';
      const fg = isFestive ? '#8C181B' : '#FFFFFF';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
          <rect x="4" y="4" width="56" height="56" rx="18" fill="${boxFill}" />
          <path fill="${fg}" d="M16 21 h15 c5.2 0 8 2.8 8 8 v14 h-5.5 V29.5 c0-2.2-1.1-3.3-3.3-3.3 H21.5 V43 H16 V21 Z M24.5 31 H30 v12 h-5.5 V31 Z M42.5 21 H48 v22 h-5.5 V21 Z" />
        </svg>`;
    },
  },
  {
    id: 'kodak',
    label: 'Kodak',
    keywords: ['kodak', 'portra', 'gold 200', 'ultramax', 'ektar', 'tri-x'],
    getSvg: (color, isFestive) => {
      const gold = isFestive ? '#F2D388' : '#FFB100';
      const red = isFestive ? '#8C181B' : '#E31B23';
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 212 42" width="212" height="42">
          <rect x="8" y="6" width="30" height="30" rx="4" fill="${gold}" />
          <polygon points="15,11 22,11 22,19 31,11 35,11 25,21 35,31 30,31 22,23 22,31 15,31" fill="${red}" />
          <text x="126" y="29" text-anchor="middle" fill="${color}"
            font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
            font-weight="800" font-size="24" letter-spacing="5">KODAK</text>
        </svg>`;
    },
  },
];

export function isBrandBadge(brandId: BrandId): boolean {
  const found = BRAND_LIST.find((b) => b.id === brandId);
  return Boolean(found?.isBadge);
}

export function detectBrand(make?: string, model?: string): BrandId {
  const combined = `${make ?? ''} ${model ?? ''}`.toLowerCase();
  if (!combined.trim()) return 'none';
  for (const brand of BRAND_LIST) {
    if (brand.keywords.some((kw) => combined.includes(kw))) {
      return brand.id;
    }
  }
  return 'none';
}

const logoImageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function getBrandLogoImage(
  brandId: BrandId,
  color: string,
  customLogoDataUrl: string | null,
  fallbackMake?: string,
  isFestive = false,
  compact = false
): Promise<HTMLImageElement | null> {
  if (brandId === 'none') return Promise.resolve(null);

  if (brandId === 'custom') {
    if (!customLogoDataUrl) return Promise.resolve(null);
    const cacheKey = `custom:${customLogoDataUrl.slice(0, 64)}:${customLogoDataUrl.length}`;
    if (!logoImageCache.has(cacheKey)) {
      logoImageCache.set(cacheKey, loadImage(customLogoDataUrl));
    }
    return logoImageCache.get(cacheKey)!;
  }

  const found = BRAND_LIST.find((b) => b.id === brandId);
  if (found) {
    const cacheKey = `${found.id}:${color}:${isFestive ? 'f' : 'n'}:${compact ? 'c' : 'w'}`;
    if (!logoImageCache.has(cacheKey)) {
      const svg = found.getSvg(color, isFestive, compact).trim();
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      logoImageCache.set(cacheKey, loadImage(dataUrl));
    }
    return logoImageCache.get(cacheKey)!;
  }

  const cleanMake = (fallbackMake ?? '').trim().toUpperCase().slice(0, 18);
  if (!cleanMake) return Promise.resolve(null);

  const cacheKey = `fallback:${cleanMake}:${color}`;
  if (!logoImageCache.has(cacheKey)) {
    const escaped = cleanMake
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 40" width="320" height="40">
        <text x="160" y="28" text-anchor="middle" fill="${color}"
          font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"
          font-weight="700" font-size="22" letter-spacing="6.5">${escaped}</text>
      </svg>`.trim();
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    logoImageCache.set(cacheKey, loadImage(dataUrl));
  }
  return logoImageCache.get(cacheKey)!;
}

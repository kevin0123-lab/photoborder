export interface PaletteSwatch {
  hex: string;
  r: number;
  g: number;
  b: number;
  lum: number;
}

function perceptualDistanceSq(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number }
): number {
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  const wr = 2 + rMean / 256;
  const wg = 4;
  const wb = 2 + (255 - rMean) / 256;
  return wr * dr * dr + wg * dg * dg + wb * db * db;
}

/**
 * 从照片中快速提取具有代表性的主色调标本（供「色彩标本」模板使用）。
 * 80×80 采样 + 显著性/色度加权 + 抑制近黑灰重复聚集 + 明度序列排序。
 */
export function extractPaletteSwatches(
  source: HTMLImageElement | ImageBitmap,
  count = 5
): PaletteSwatch[] {
  const sampleSize = 80;
  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const fallback: PaletteSwatch[] = [
    { hex: '#1F242D', r: 31, g: 36, b: 45, lum: 35.5 },
    { hex: '#4B5E6D', r: 75, g: 94, b: 109, lum: 90.0 },
    { hex: '#9D7B56', r: 157, g: 123, b: 86, lum: 129.0 },
    { hex: '#C7A97E', r: 199, g: 169, b: 126, lum: 173.1 },
    { hex: '#E6DFD3', r: 230, g: 223, b: 211, lum: 223.7 },
  ];
  if (!ctx) return fallback.slice(0, count);

  ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
  canvas.width = 0;
  canvas.height = 0;

  const buckets = new Map<
    number,
    { rSum: number; gSum: number; bSum: number; weight: number }
  >();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // 显著性加权：让小面积但高饱和的核心点睛色（如暮色京都的暖灯笼、日落金岩）脱颖而出
    const chromaBoost = Math.pow(sat, 1.25) * 4.2;
    const midBoost = (1 - Math.abs(lum - 135) / 255) * 0.45;
    const weight = 0.5 + chromaBoost + midBoost;

    const existing = buckets.get(key);
    if (existing) {
      existing.rSum += r * weight;
      existing.gSum += g * weight;
      existing.bSum += b * weight;
      existing.weight += weight;
    } else {
      buckets.set(key, {
        rSum: r * weight,
        gSum: g * weight,
        bSum: b * weight,
        weight,
      });
    }
  }

  const allCandidates = Array.from(buckets.values())
    .map((b) => {
      const r = Math.round(b.rSum / b.weight);
      const g = Math.round(b.gSum / b.weight);
      const bl = Math.round(b.bSum / b.weight);
      const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
      const max = Math.max(r, g, bl);
      const min = Math.min(r, g, bl);
      const sat = max === 0 ? 0 : (max - min) / max;
      return { r, g, b: bl, lum, sat, weight: b.weight };
    })
    .sort((a, b) => b.weight - a.weight);

  const balanced = allCandidates.filter((c) => c.lum >= 12 && c.lum <= 246);
  const candidates = balanced.length >= count * 2 ? balanced : allCandidates;

  const picked: { r: number; g: number; b: number; lum: number; sat: number }[] = [];
  const minDistSq = 128 * 128;

  // 第一轮：先挑选 1-2 个最具色相代表性的高饱和主角色，防止全被暗灰占满
  const chromatic = candidates
    .filter((c) => c.sat >= 0.34 && c.lum >= 45)
    .sort((a, b) => b.weight * (0.6 + b.sat) - a.weight * (0.6 + a.sat));

  for (const c of chromatic) {
    if (picked.length >= 2) break;
    const tooClose = picked.some((p) => perceptualDistanceSq(p, c) < minDistSq);
    if (!tooClose) picked.push(c);
  }

  // 第二轮：按综合权重补齐其余色标，并限制低饱和暗灰最多 2 个
  let darkNeutralCount = picked.filter((p) => p.lum < 68 && p.sat < 0.25).length;
  for (const c of candidates) {
    if (picked.length >= count) break;
    const isDarkNeutral = c.lum < 68 && c.sat < 0.25;
    if (isDarkNeutral && darkNeutralCount >= 2) continue;
    const tooClose = picked.some((p) => perceptualDistanceSq(p, c) < minDistSq);
    if (!tooClose) {
      picked.push(c);
      if (isDarkNeutral) darkNeutralCount += 1;
    }
  }

  if (picked.length < count) {
    const relaxedDistSq = 55 * 55;
    for (const c of allCandidates) {
      if (picked.length >= count) break;
      const tooClose = picked.some((p) => perceptualDistanceSq(p, c) < relaxedDistSq);
      if (!tooClose) picked.push(c);
    }
  }

  if (picked.length < count) {
    for (const c of allCandidates) {
      if (picked.length >= count) break;
      const already = picked.some((p) => p.r === c.r && p.g === c.g && p.b === c.b);
      if (!already) picked.push(c);
    }
  }

  while (picked.length < count) {
    const fb = fallback[picked.length % fallback.length];
    picked.push({ ...fb, sat: 0.2 });
  }

  // 严格按感知明度从深到浅排列
  picked.sort((a, b) => a.lum - b.lum);

  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return picked.map((c) => ({
    hex: `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`,
    r: c.r,
    g: c.g,
    b: c.b,
    lum: c.lum,
  }));
}

export function extractDominantColors(
  source: HTMLImageElement | ImageBitmap,
  count = 5
): string[] {
  return extractPaletteSwatches(source, count).map((s) => s.hex);
}

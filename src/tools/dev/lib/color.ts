/**
 * Colour parsing, conversion and WCAG 2.2 contrast.
 * Relative luminance: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
 * Contrast ratio:     https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 * Thresholds: SC 1.4.3 Contrast (Minimum) https://www.w3.org/TR/WCAG22/#contrast-minimum (4.5:1, large text 3:1),
 *             SC 1.4.6 Contrast (Enhanced) https://www.w3.org/TR/WCAG22/#contrast-enhanced (7:1, large text 4.5:1),
 *             SC 1.4.11 Non-text Contrast  https://www.w3.org/TR/WCAG22/#non-text-contrast (3:1).
 */

export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 0 to 1 */
  readonly a: number;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function parseChannel(token: string): number | null {
  if (/^-?\d*\.?\d+%$/.test(token)) return clamp((Number.parseFloat(token) / 100) * 255, 0, 255);
  if (/^-?\d*\.?\d+$/.test(token)) return clamp(Number.parseFloat(token), 0, 255);
  return null;
}

function parseAlpha(token: string | undefined): number | null {
  if (token === undefined) return 1;
  if (/^-?\d*\.?\d+%$/.test(token)) return clamp(Number.parseFloat(token) / 100, 0, 1);
  if (/^-?\d*\.?\d+$/.test(token)) return clamp(Number.parseFloat(token), 0, 1);
  return null;
}

function parsePercent(token: string | undefined): number | null {
  if (token === undefined || !/^-?\d*\.?\d+%?$/.test(token)) return null;
  return clamp(Number.parseFloat(token), 0, 100);
}

export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase();

  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (hex) {
    let h = hex[1] ?? '';
    if (h.length <= 4) h = [...h].map(c => c + c).join('');
    return {
      r: Number.parseInt(h.slice(0, 2), 16),
      g: Number.parseInt(h.slice(2, 4), 16),
      b: Number.parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }

  const fn = /^(rgba?|hsla?)\(\s*([^)]*)\)$/.exec(s);
  if (!fn) return null;
  const parts = (fn[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;

  if (fn[1]?.startsWith('rgb')) {
    const [r, g, b] = parts.slice(0, 3).map(parseChannel);
    const a = parseAlpha(parts[3]);
    if (r == null || g == null || b == null || a == null) return null;
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a };
  }

  const hue = /^(-?\d*\.?\d+)(deg)?$/.exec(parts[0] ?? '');
  const sat = parsePercent(parts[1]);
  const light = parsePercent(parts[2]);
  const a = parseAlpha(parts[3]);
  if (!hue || sat == null || light == null || a == null) return null;
  return { ...hslToRgb(Number.parseFloat(hue[1] ?? '0'), sat, light), a };
}

const hex2 = (n: number) =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();

export function toHex(c: Rgba, withAlpha = false): string {
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${withAlpha ? hex2(c.a * 255) : ''}`;
}

export function rgbToHsl(c: Rgba): { h: number; s: number; l: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const ss = s / 100;
  const ll = l / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  const [r1, g1, b1] =
    hh < 60
      ? [c, x, 0]
      : hh < 120
        ? [x, c, 0]
        : hh < 180
          ? [0, c, x]
          : hh < 240
            ? [0, x, c]
            : hh < 300
              ? [x, 0, c]
              : [c, 0, x];
  return { r: Math.round((r1 + m) * 255), g: Math.round((g1 + m) * 255), b: Math.round((b1 + m) * 255) };
}

export function rgbToHsv(c: Rgba): { h: number; s: number; v: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const { h } = rgbToHsl(c);
  return { h, s: Math.round(max === 0 ? 0 : (d / max) * 100), v: Math.round(max * 100) };
}

export function rgbToCmyk(c: Rgba): { c: number; m: number; y: number; k: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const f = (v: number) => Math.round(((1 - v - k) / (1 - k)) * 100);
  return { c: f(r), m: f(g), y: f(b), k: Math.round(k * 100) };
}

export function formatColor(c: Rgba): { label: string; value: string }[] {
  const hsl = rgbToHsl(c);
  const hsv = rgbToHsv(c);
  const cmyk = rgbToCmyk(c);
  const alpha = c.a < 1 ? ` / ${Math.round(c.a * 100) / 100}` : '';
  const rows = [
    { label: 'HEX', value: toHex(c) },
    { label: 'RGB', value: `rgb(${c.r} ${c.g} ${c.b}${alpha})` },
    { label: 'HSL', value: `hsl(${hsl.h} ${hsl.s}% ${hsl.l}%${alpha})` },
    { label: 'HSV', value: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)` },
    { label: 'CMYK', value: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)` },
  ];
  if (c.a < 1) rows.splice(1, 0, { label: 'HEX with alpha', value: toHex(c, true) });
  return rows;
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** Paints a translucent colour over an opaque backdrop. */
export function composite(top: Rgba, under: Rgba): Rgba {
  const a = top.a;
  return {
    r: Math.round(top.r * a + under.r * (1 - a)),
    g: Math.round(top.g * a + under.g * (1 - a)),
    b: Math.round(top.b * a + under.b * (1 - a)),
    a: 1,
  };
}

export function relativeLuminance(c: Rgba): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Contrast of foreground over background. A translucent background is first painted over white. */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const bg = background.a < 1 ? composite(background, WHITE) : background;
  const fg = foreground.a < 1 ? composite(foreground, bg) : foreground;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Truncates to 2 decimals so a ratio never displays as passing when it does not. */
export function formatRatio(ratio: number): string {
  return (Math.floor(ratio * 100) / 100).toFixed(2);
}

export interface ContrastCheck {
  readonly rule: string;
  readonly level: 'AA' | 'AAA';
  readonly required: number;
  readonly pass: boolean;
}

export function contrastChecks(ratio: number): ContrastCheck[] {
  return [
    { rule: 'Normal text (SC 1.4.3)', level: 'AA', required: 4.5, pass: ratio >= 4.5 },
    { rule: 'Large text (SC 1.4.3)', level: 'AA', required: 3, pass: ratio >= 3 },
    { rule: 'Normal text (SC 1.4.6)', level: 'AAA', required: 7, pass: ratio >= 7 },
    { rule: 'Large text (SC 1.4.6)', level: 'AAA', required: 4.5, pass: ratio >= 4.5 },
    { rule: 'Icons, borders, focus rings (SC 1.4.11)', level: 'AA', required: 3, pass: ratio >= 3 },
  ];
}

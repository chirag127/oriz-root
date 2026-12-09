/**
 * Indian number and currency formatting helpers, plus URL hash state sync.
 */

const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberIndian = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
});

export function formatINR(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '₹0';
  if (decimals === 0) return inrWhole.format(Math.round(value));
  if (decimals === 2) return inrPrecise.format(value);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatIndianNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  if (maxDecimals === 2) return numberIndian.format(value);
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatINRCompact(value: number): string {
  if (!Number.isFinite(value)) return '₹0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  return formatINR(value);
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals)}%`;
}

export function parseNumericInput(raw: string, fallback = 0): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Reads key=value pairs from window.location.hash safely.
 */
export function readHashParams(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return {};
    const params = new URLSearchParams(hash);
    const out: Record<string, string> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  } catch {
    return {};
  }
}

/**
 * Updates window.location.hash without scrolling or adding history entries.
 */
export function writeHashParams(values: Record<string, string | number | boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(values)) {
      params.set(k, String(v));
    }
    const next = `#${params.toString()}`;
    if (window.location.hash !== next) {
      window.history.replaceState(null, '', next);
    }
  } catch {
    // Ignore in restricted frames or environments where replaceState throws.
  }
}

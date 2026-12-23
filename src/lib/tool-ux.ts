/**
 * knitSEO Reusable Client Tool UX Helpers (distilled from PintCalc v1.1)
 *
 * Zero-dependency browser-local helpers for Day-1 tool sites:
 *   1. URL query-param sync & shareable state links
 *   2. Safari/WebView-safe clipboard helper (passes ship-check clipboard gate)
 *   3. Client-side 1200x630 PNG specification card exporter
 */

export function readUrlParams<T extends Record<string, string>>(defaults: T): T {
  if (typeof window === 'undefined') return { ...defaults };
  const sp = new URLSearchParams(window.location.search);
  const out: Record<string, string> = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const val = sp.get(key);
    if (val !== null && val.trim() !== '') out[key] = val.trim();
  }
  return out as T;
}

export function syncUrlParams(params: Record<string, string | number | boolean | null | undefined>): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') url.searchParams.delete(k);
    else url.searchParams.set(k, String(v));
  }
  const next = url.pathname + (url.search ? url.search : '') + url.hash;
  try {
    window.history.replaceState(null, '', next);
  } catch {}
  return url.toString();
}

export async function safeCopyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export interface SpecCardOptions {
  brandName: string;
  domain: string;
  title: string;
  primaryValue: string;
  primaryLabel: string;
  stats: Array<{ label: string; value: string }>;
  footnote?: string;
  accentHex?: string;
  filename?: string;
}

export function downloadSpecCardPng(opts: SpecCardOptions): boolean {
  if (typeof document === 'undefined') return false;
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const accent = opts.accentHex || '#0f766e';

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 12);

  // Header brand + domain
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.brandName, 56, 74);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(opts.domain, W - 56 - ctx.measureText(opts.domain).width, 72);

  // Title
  ctx.fillStyle = '#334155';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.title.slice(0, 72), 56, 134);

  // Primary KPI card
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(56, 168, W - 112, 160, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '800 68px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.primaryValue.slice(0, 28), 92, 258);
  ctx.fillStyle = '#475569';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.primaryLabel.slice(0, 64), 92, 302);

  // 3-4 compact stat boxes
  const items = (opts.stats || []).slice(0, 4);
  if (items.length) {
    const gap = 20;
    const boxW = (W - 112 - gap * (items.length - 1)) / items.length;
    items.forEach((st, idx) => {
      const x = 56 + idx * (boxW + gap);
      const y = 356;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, 136, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '600 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.label.slice(0, 22), x + 22, y + 44);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 30px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.value.slice(0, 18), x + 22, y + 98);
    });
  }

  // Footnote
  const foot = opts.footnote || `Generated locally on https://${opts.domain} — browser-side calculation, zero signup.`;
  ctx.fillStyle = '#64748b';
  ctx.font = '400 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(foot.slice(0, 105), 56, H - 44);

  const link = document.createElement('a');
  link.download = opts.filename || `${opts.domain.replace(/[^a-z0-9]+/gi, '-')}-summary.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}

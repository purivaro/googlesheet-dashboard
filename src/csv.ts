import Papa from 'papaparse';
import { normalize } from './normalize';
import type { NormalizedData } from './types';

/** Detect if URL is a Google Apps Script Web App endpoint. */
function isAppsScriptUrl(url: string): boolean {
  return url.includes('script.google.com/macros/s/');
}

/** Rewrite URL to go through Vite dev proxy (avoids CORS in local dev). */
function proxyUrl(url: string): string {
  if (typeof window === 'undefined') return url;
  const isLocalDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (!isLocalDev) return url;
  if (url.includes('script.google.com/macros/s/')) {
    return url.replace('https://script.google.com/macros/s/', '/api/sheet/');
  }
  if (url.includes('docs.google.com/spreadsheets/')) {
    return url.replace('https://docs.google.com/spreadsheets/', '/api/gsheet/');
  }
  return url;
}

/** Fetch from Apps Script JSON endpoint (real-time, no cache lag). */
async function fetchJson(url: string): Promise<NormalizedData> {
  const proxied = proxyUrl(url);
  const sep = proxied.includes('?') ? '&' : '?';
  const res = await fetch(`${proxied}${sep}_=${Date.now()}`, {
    cache: 'no-store',
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} when fetching data`);
  const json: Record<string, unknown>[] = await res.json();
  if (!Array.isArray(json) || json.length === 0) {
    return { rows: [], headers: [], mapping: {}, numericColumns: [] };
  }
  // Convert JSON array-of-objects to string records (same shape as CSV parse output)
  const headers = Object.keys(json[0]).map((h) => h.trim());
  const records: Record<string, string>[] = json.map((row) =>
    Object.fromEntries(headers.map((h) => [h, String((row as Record<string, unknown>)[h] ?? '')]))
  );
  return normalize(records, headers);
}

/** Fetch from Google Sheets "Publish to web" CSV endpoint. */
async function fetchCsvText(url: string): Promise<string> {
  const proxied = proxyUrl(url);
  const sep = proxied.includes('?') ? '&' : '?';
  const res = await fetch(`${proxied}${sep}_=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} when fetching CSV`);
  return res.text();
}

/** Auto-detect URL type and return NormalizedData. */
export async function fetchSheet(url: string): Promise<NormalizedData> {
  if (isAppsScriptUrl(url)) {
    return fetchJson(url);
  }
  const text = await fetchCsvText(url);
  return parseCsv(text);
}

/** @deprecated Use fetchSheet() instead. Kept for backward compat. */
export async function fetchCsv(url: string): Promise<string> {
  return fetchCsvText(url);
}

export function parseCsv(text: string): NormalizedData {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  if (result.errors.length) {
    const e = result.errors[0];
    if (e.code !== 'TooFewFields' && e.code !== 'TooManyFields') {
      throw new Error(`CSV parse error: ${e.message}`);
    }
  }
  const headers = result.meta.fields ?? [];
  return normalize(result.data, headers);
}

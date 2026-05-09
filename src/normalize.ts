import type { NormalizedData, Row } from './types';

/** Lowercase column synonyms for flexible mapping. Both Thai and English. */
const SYNONYMS = {
  date: ['date', 'datetime', 'timestamp', 'created', 'created_at', 'createdat', 'วันที่', 'เวลา'],
  name: [
    'name', 'title', 'item', 'product', 'description', 'desc', 'label',
    'ชื่อ', 'รายการ', 'จังหวัด', 'province', 'อำเภอ', 'ตำบล',
  ],
  amount: [
    'amount', 'value', 'count', 'qty', 'quantity', 'price', 'total', 'sum',
    'จำนวน', 'ยอด', 'ราคา', 'รวม', 'ทั้งหมด',
  ],
  status: [
    'status', 'category', 'type', 'state', 'stage', 'group',
    'หมวด', 'หมวดหมู่', 'สถานะ', 'ประเภท', 'โซน', 'zone', 'region', 'ภูมิภาค', 'ภาค',
  ],
} as const;

function findColumn(headers: string[], synonyms: readonly string[]): string | undefined {
  const lower = headers.map((h) => h.trim().toLowerCase());
  // Exact match first
  for (const syn of synonyms) {
    const idx = lower.indexOf(syn);
    if (idx >= 0) return headers[idx];
  }
  // Loose contains-match
  for (let i = 0; i < lower.length; i++) {
    if (synonyms.some((s) => lower[i].includes(s))) return headers[i];
  }
  return undefined;
}

export function parseAmount(v: string | undefined): number | undefined {
  if (v == null) return undefined;
  const cleaned = v.replace(/[, _฿$€£¥%]/g, '').trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function parseDate(v: string | undefined): { date?: Date; raw?: string } {
  if (!v) return {};
  const raw = v.trim();
  if (!raw) return {};
  const d = new Date(raw);
  if (!isNaN(d.getTime())) return { date: d, raw };
  // Try DD/MM/YYYY or DD-MM-YYYY
  const m = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    const [, dd, mm, yy] = m;
    const year = yy.length === 2 ? 2000 + Number(yy) : Number(yy);
    const d2 = new Date(year, Number(mm) - 1, Number(dd));
    if (!isNaN(d2.getTime())) return { date: d2, raw };
  }
  return { raw };
}

/** Detect headers that hold numeric values in most rows.
 * A column is numeric if (a) ≥80% of non-empty cells parse as numbers AND
 * (b) numeric cells cover ≥50% of all rows (filters out mostly-empty notes columns).
 */
function detectNumericColumns(records: Record<string, string>[], headers: string[]): string[] {
  if (records.length === 0) return [];
  const result: string[] = [];
  const total = records.length;
  for (const h of headers) {
    let numeric = 0;
    let nonEmpty = 0;
    for (const rec of records) {
      const v = rec[h];
      if (v != null && v.trim() !== '') {
        nonEmpty++;
        if (parseAmount(v) !== undefined) numeric++;
      }
    }
    const ratioOfNonEmpty = numeric / Math.max(nonEmpty, 1);
    const ratioOfTotal = numeric / total;
    if (ratioOfNonEmpty >= 0.8 && ratioOfTotal >= 0.5) {
      result.push(h);
    }
  }
  return result;
}

/** A column is likely a row-index if it's numeric and values are 1..N sequential. */
function isRowIndexColumn(records: Record<string, string>[], header: string): boolean {
  if (records.length < 3) return false;
  for (let i = 0; i < records.length; i++) {
    const n = parseAmount(records[i][header]);
    if (n !== i + 1) return false;
  }
  return true;
}

export function normalize(records: Record<string, string>[], headers: string[]): NormalizedData {
  const numericColumnsAll = detectNumericColumns(records, headers);
  // Filter out a row-index column (like "ที่" / "#" / "no") from candidate amount columns.
  const numericColumns = numericColumnsAll.filter((h) => !isRowIndexColumn(records, h));

  const mapping: NormalizedData['mapping'] = {
    date: findColumn(headers, SYNONYMS.date),
    name: findColumn(headers, SYNONYMS.name),
    amount: findColumn(headers, SYNONYMS.amount),
    status: findColumn(headers, SYNONYMS.status),
  };

  // If no amount synonym matched but we have numeric columns, pick the first numeric column.
  if (!mapping.amount && numericColumns.length > 0) {
    mapping.amount = numericColumns[0];
  }

  const mappedKeys = new Set(Object.values(mapping).filter(Boolean) as string[]);

  const rows: Row[] = records.map((rec) => {
    const extra: Record<string, string> = {};
    const numerics: Record<string, number> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (!mappedKeys.has(k)) extra[k] = v;
      if (numericColumns.includes(k)) {
        const n = parseAmount(v);
        if (n !== undefined) numerics[k] = n;
      }
    }
    const { date, raw } = mapping.date ? parseDate(rec[mapping.date]) : {};
    return {
      date,
      dateRaw: raw,
      name: mapping.name ? rec[mapping.name]?.trim() || undefined : undefined,
      amount: mapping.amount ? parseAmount(rec[mapping.amount]) : undefined,
      status: mapping.status ? rec[mapping.status]?.trim() || undefined : undefined,
      numerics,
      raw: rec,
      extra,
    };
  });

  return { rows, headers, mapping, numericColumns };
}

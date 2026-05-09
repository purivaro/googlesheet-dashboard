/** Normalized row used across the dashboard. Unknown extra columns are kept in `extra`. */
export interface Row {
  date?: Date;
  dateRaw?: string;
  name?: string;
  amount?: number;
  status?: string;
  /** All numeric values detected across the row, keyed by header. */
  numerics: Record<string, number>;
  /** Original CSV row (string-typed) for fallback table rendering. */
  raw: Record<string, string>;
  /** Any columns we didn't map. Same as raw minus the mapped ones. */
  extra: Record<string, string>;
}

export interface NormalizedData {
  rows: Row[];
  /** Column headers in original order. */
  headers: string[];
  /** Detected mapping for known fields. */
  mapping: {
    date?: string;
    name?: string;
    amount?: string;
    status?: string;
  };
  /** Headers detected as numeric (across most rows). */
  numericColumns: string[];
}

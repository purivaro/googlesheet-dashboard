import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchSheet, parseCsv } from './csv';
import { DEMO_CSV } from './demo';
import type { NormalizedData, Row } from './types';

const SHEET_URL = import.meta.env.VITE_SHEET_CSV_URL as string | undefined;

type LoadState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; data: NormalizedData; isDemo: boolean; loadedAt: Date }
  | { kind: 'error'; message: string };

export default function App() {
  const [state, setState] = useState<LoadState>({ kind: 'idle' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      if (!SHEET_URL) {
        const data = parseCsv(DEMO_CSV);
        setState({ kind: 'ready', data, isDemo: true, loadedAt: new Date() });
        return;
      }
      const data = await fetchSheet(SHEET_URL);
      setState({ kind: 'ready', data, isDemo: false, loadedAt: new Date() });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-logo">SD</div>
          <div>
            <h1>Sheet Dashboard</h1>
            <div className="sub">
              {state.kind === 'ready' && state.isDemo && 'Demo data · ตั้งค่า VITE_SHEET_CSV_URL เพื่อใช้ข้อมูลจริง'}
              {state.kind === 'ready' && !state.isDemo && `อัปเดตล่าสุด: ${state.loadedAt.toLocaleString()}`}
              {state.kind === 'loading' && 'กำลังโหลดข้อมูล…'}
              {state.kind === 'error' && 'เกิดข้อผิดพลาด'}
              {state.kind === 'idle' && '\u00a0'}
            </div>
          </div>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={load} disabled={state.kind === 'loading'}>
            {state.kind === 'loading' ? <><span className="spinner" /> Refreshing</> : 'Refresh'}
          </button>
        </div>
      </header>

      {!SHEET_URL && <SetupNotice />}

      {state.kind === 'error' && (
        <div className="alert error">
          <h3>โหลดข้อมูลไม่สำเร็จ</h3>
          <p>{state.message}</p>
          <p>ตรวจสอบว่า Google Sheet ตั้งค่า <strong>Publish to web → CSV</strong> แล้ว และ URL ถูกต้อง</p>
        </div>
      )}

      {state.kind === 'loading' && <LoadingSkeleton />}

      {state.kind === 'ready' && <Dashboard data={state.data} />}

      <div className="footer">
        Built with Vite + React + PapaParse · พร้อม deploy บน Cloudflare Pages
      </div>
    </div>
  );
}

function SetupNotice() {
  return (
    <div className="alert warn">
      <h3>ยังไม่ได้ตั้งค่า Google Sheet</h3>
      <p>
        แดชบอร์ดกำลังแสดง <strong>ข้อมูลตัวอย่าง</strong> เพื่อให้คุณดู preview ได้
      </p>
      <ol>
        <li>คัดลอก <code>.env.example</code> เป็น <code>.env</code></li>
        <li>ใน Google Sheet เลือก <em>File → Share → Publish to web → CSV</em> แล้วคัดลอก URL</li>
        <li>วาง URL ลงในตัวแปร <code>VITE_SHEET_CSV_URL</code></li>
        <li>รีสตาร์ท dev server หรือ rebuild</li>
      </ol>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <>
      <div className="kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card kpi">
            <div className="label">&nbsp;</div>
            <div className="value muted">—</div>
            <div className="hint">กำลังโหลด…</div>
          </div>
        ))}
      </div>
      <div className="card center-empty">
        <span className="spinner" /> กำลังโหลดข้อมูลจาก Google Sheet…
      </div>
    </>
  );
}

function Dashboard({ data }: { data: NormalizedData }) {
  const { rows, headers, mapping, numericColumns } = data;
  const stats = useMemo(() => computeStats(rows, numericColumns), [rows, numericColumns]);

  if (rows.length === 0) {
    return (
      <div className="card center-empty">
        <h3>ยังไม่มีข้อมูล</h3>
        <p>ชีตว่างเปล่า หรือยังไม่ได้ Publish เป็น CSV</p>
      </div>
    );
  }

  // Show up to 3 numeric KPIs (sums) + total rows. Prefer the mapped amount as first KPI.
  const kpiCols = pickKpiColumns(numericColumns, mapping.amount, 3);
  const hasMapped = !!(mapping.amount || mapping.status || mapping.date || mapping.name);

  return (
    <>
      <div className="kpis">
        <Kpi label="Total rows" value={fmt(rows.length)} hint="แถวทั้งหมด" />
        {kpiCols.map((col) => (
          <Kpi
            key={col}
            label={`Sum · ${col}`}
            value={fmt(stats.sums[col] ?? 0)}
            hint={`เฉลี่ย ${fmt((stats.sums[col] ?? 0) / Math.max(stats.counts[col] ?? 1, 1), 1)}`}
          />
        ))}
        {/* Pad to 4 cells when fewer numeric columns. */}
        {Array.from({ length: Math.max(0, 3 - kpiCols.length) }).map((_, i) => (
          <Kpi
            key={`pad-${i}`}
            label={mapping.status ? (i === 0 ? `Categories · ${mapping.status}` : '') : ''}
            value={mapping.status && i === 0 ? fmt(Object.keys(stats.byStatus).length) : '—'}
            hint={mapping.status && i === 0 ? 'จำนวนหมวด' : ''}
          />
        ))}
      </div>

      {!hasMapped && (
        <div className="alert">
          <h3>ไม่พบคอลัมน์มาตรฐาน</h3>
          <p>
            ระบบไม่รู้จักคอลัมน์ใน sheet (เช่น <code>date</code>, <code>name</code>,{' '}
            <code>amount</code>, <code>status</code>) จะแสดงข้อมูลทั้งหมดในรูปตารางด้านล่าง
          </p>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h2 className="section-title">
            {mapping.status ? `Breakdown · ${mapping.status}` : 'Breakdown'}
          </h2>
          {mapping.status ? (
            <CategoryList
              byStatus={stats.byStatus}
              byStatusAmount={mapping.amount ? stats.byStatusAmount : undefined}
              total={rows.length}
              amountLabel={mapping.amount}
            />
          ) : (
            <p className="muted">ไม่พบคอลัมน์ status / category</p>
          )}
        </div>
        <div className="card">
          <h2 className="section-title">Recent rows</h2>
          <DataTable rows={rows.slice().reverse().slice(0, 25)} headers={headers} />
        </div>
      </div>

      <div className="card">
        <h2 className="section-title">All data ({rows.length})</h2>
        <DataTable rows={rows} headers={headers} />
      </div>
    </>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card kpi">
      <div className="label">{label || '\u00a0'}</div>
      <div className="value">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function CategoryList({
  byStatus,
  byStatusAmount,
  total,
  amountLabel,
}: {
  byStatus: Record<string, number>;
  byStatusAmount?: Record<string, number>;
  total: number;
  amountLabel?: string;
}) {
  const entries = Object.entries(byStatus).sort((a, b) => b[1] - a[1]);
  return (
    <div className="cat-list">
      {entries.map(([k, n]) => (
        <div key={k} className="cat-row">
          <div className="cat-name">{k || <span className="muted">(empty)</span>}</div>
          <div className="cat-bar">
            <span style={{ width: `${(n / total) * 100}%` }} />
          </div>
          <div className="cat-count">
            {n}
            {byStatusAmount && amountLabel && (
              <span className="muted"> · {fmt(byStatusAmount[k] ?? 0)}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function DataTable({ rows, headers }: { rows: Row[]; headers: string[] }) {
  if (rows.length === 0) return <p className="muted">No rows</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {headers.map((h) => (
                <td key={h}>{r.raw[h] ?? ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function computeStats(rows: Row[], numericColumns: string[]) {
  const sums: Record<string, number> = {};
  const counts: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const byStatusAmount: Record<string, number> = {};
  for (const col of numericColumns) {
    sums[col] = 0;
    counts[col] = 0;
  }
  for (const r of rows) {
    for (const col of numericColumns) {
      const v = r.numerics[col];
      if (typeof v === 'number') {
        sums[col] += v;
        counts[col] += 1;
      }
    }
    if (r.status !== undefined) {
      const k = r.status || '(empty)';
      byStatus[k] = (byStatus[k] ?? 0) + 1;
      if (typeof r.amount === 'number') {
        byStatusAmount[k] = (byStatusAmount[k] ?? 0) + r.amount;
      }
    }
  }
  return { sums, counts, byStatus, byStatusAmount };
}

function pickKpiColumns(numericColumns: string[], primary: string | undefined, max: number): string[] {
  const ordered = primary && numericColumns.includes(primary)
    ? [primary, ...numericColumns.filter((c) => c !== primary)]
    : numericColumns;
  return ordered.slice(0, max);
}

function fmt(n: number, digits = 0): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { ExerciseV2, HistoryEntryV2 } from '../types';
import { ymdTaipei } from '../lib/date';
import { useBackHandler } from '../lib/backNav';
import {
  buildHistoryCsv,
  buildV2BackupJson,
  parseAndMigrateBackupJson,
  type MigrationResult,
} from '../lib/migration';

interface SettingsViewProps {
  user: User | null;
  syncStatus: string;
  syncing: boolean;
  exercises: ExerciseV2[];
  history: HistoryEntryV2[];
  onBackHome: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onImportMigrated: (result: MigrationResult) => Promise<void>;
  onNotify: (msg: string) => void;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  syncStatus,
  syncing,
  exercises,
  history,
  onBackHome,
  onSignIn,
  onSignOut,
  onSyncNow,
  onImportMigrated,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<MigrationResult | null>(null);
  const [importing, setImporting] = useState(false);

  useBackHandler(Boolean(pendingImport) && !importing, () => setPendingImport(null));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAndMigrateBackupJson(text);
      setPendingImport(parsed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '無法解析備份檔案');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || importing) return;
    setImporting(true);
    try {
      await onImportMigrated(pendingImport);
      setPendingImport(null);
    } finally {
      setImporting(false);
    }
  };

  const handleExportJson = () => {
    const today = ymdTaipei();
    const content = buildV2BackupJson(exercises, history);
    downloadTextFile(`workout3d_backup_${today}.json`, content, 'application/json;charset=utf-8');
    onNotify(`已下載 workout3d_backup_${today}.json`);
  };

  const handleExportCsv = () => {
    const today = ymdTaipei();
    const content = buildHistoryCsv(history);
    downloadTextFile(`workout3d_history_${today}.csv`, content, 'text/csv;charset=utf-8');
    onNotify(`已下載 workout3d_history_${today}.csv`);
  };

  const activeExCount = exercises.filter(e => !e.deletedAt).length;
  const activeHistCount = history.filter(h => !h.deletedAt).length;

  return (
    <div id="view-settings">
      <header className="top-bar" style={{ ['--hdr-bg' as string]: 'var(--sky)' }}>
        <button type="button" className="btn-flat icon-only" id="btn-settings-back" aria-label="返回首頁" onClick={onBackHome}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="page-title">設定與備份</div>
        <span style={{ width: 44 }} />
      </header>

      <main className="settings-body">
        <section className="comic-card">
          <div className="card-head">
            <h2 className="card-title">Google 雲端帳號同步</h2>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} id="auth-email">
                {user ? user.email || user.displayName || '已登入 Google 帳號' : '訪客本機模式'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: user ? 'var(--mint-dark)' : 'var(--ink-soft)', marginTop: 2 }} id="auth-state">
                {syncStatus || (user ? '已連線 Firestore v2_*（離線可用）' : '資料僅存於本機瀏覽器')}
              </div>
            </div>
            {user ? (
              <button type="button" className="btn-flat is-coral" id="toggle-auth" disabled={syncing} onClick={onSignOut}>
                登出
              </button>
            ) : (
              <button type="button" className="btn-flat is-mint" id="toggle-auth" disabled={syncing} onClick={onSignIn}>
                Google 登入
              </button>
            )}
          </div>
          {user && (
            <button
              type="button"
              className="btn-flat is-butter"
              id="btn-sync-now"
              style={{ width: '100%', marginTop: 12, minHeight: 44 }}
              disabled={syncing}
              onClick={onSyncNow}
            >
              {syncing ? '雲端同步中...' : '立即雙向同步 Firestore v2_*'}
            </button>
          )}
        </section>

        <section className="comic-card">
          <div className="card-head">
            <h2 className="card-title">備份、還原與舊版遷移</h2>
            <span className="tnum" style={{ fontSize: 12, fontWeight: 800, color: 'var(--ink-soft)' }}>
              {activeExCount} 動作 · {activeHistCount} 紀錄
            </span>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <div className="setting-row">
            <div>
              <div style={{ fontSize: 14, fontWeight: 900 }}>一鍵遷移舊版備份 JSON</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)' }}>
                自動套用 101 動作 3D 權重表（分批寫入）
              </div>
            </div>
            <button
              type="button"
              className="btn-flat is-butter"
              id="btn-import-json"
              onClick={() => fileRef.current?.click()}
            >
              匯入
            </button>
          </div>

          <div className="setting-row">
            <div style={{ fontSize: 14, fontWeight: 900 }}>匯出 v2 完整備份 (JSON)</div>
            <button type="button" className="btn-flat is-mint" id="btn-export-json" onClick={handleExportJson}>
              下載
            </button>
          </div>

          <div className="setting-row">
            <div style={{ fontSize: 14, fontWeight: 900 }}>匯出訓練紀錄 (CSV)</div>
            <button type="button" className="btn-flat" id="btn-export-csv" onClick={handleExportCsv}>
              下載
            </button>
          </div>
        </section>

        <section className="comic-card">
          <div className="card-head">
            <h2 className="card-title">關於與開源授權</h2>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-soft)', lineHeight: 1.65 }}>
            3D 器材網格授權：gym3d (MIT License, Copyright 2026 devteamdrew)
            <br />
            3D 渲染引擎：Three.js (MIT License)
          </div>
        </section>
      </main>

      {pendingImport && (
        <div className="modal-portal" role="dialog" aria-modal="true">
          <div className="sheet-scrim" onClick={() => !importing && setPendingImport(null)} />
          <div className="modal-box">
            <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>確認匯入備份資料？</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-soft)', lineHeight: 1.6, marginBottom: 16 }}>
              來源格式：{pendingImport.sourceVersion === 'v2' ? 'workout3d v2 備份' : '舊版 Pro Fit 備份'}
              <br />
              將匯入 <strong>{pendingImport.exercises.length}</strong> 個動作（其中 {pendingImport.matched3DCount} 個自動對照 3D 模型）與{' '}
              <strong>{pendingImport.history.length}</strong> 筆訓練歷史。
              {user ? '確認後也會自動分批寫入雲端 Firestore v2_*。' : ''}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-flat" style={{ flex: 1, minHeight: 46 }} disabled={importing} onClick={() => setPendingImport(null)}>
                取消
              </button>
              <button type="button" className="btn-flat is-mint" style={{ flex: 1.2, minHeight: 46 }} disabled={importing} onClick={handleConfirmImport}>
                {importing ? '寫入中...' : '確認匯入'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { EncryptionBadge, formatBytes, formatDate, fileKindLabel } from "./uiHelpers";

export default function Dashboard({ token, user, onLogout }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const fileInputRef = useRef(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listFiles(token);
      setFiles(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleFiles = async (fileList) => {
    setUploading(true);
    setError(null);
    try {
      for (const file of fileList) {
        await api.uploadFile(token, file);
      }
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) handleFiles(Array.from(e.dataTransfer.files));
  };

  const onDownload = async (f) => {
    try {
      await api.downloadFile(token, f.id, f.filename);
    } catch (err) {
      setError(err.message);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await api.deleteFile(token, pendingDelete.id);
      setFiles((prev) => prev.filter((f) => f.id !== pendingDelete.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingDelete(null);
    }
  };

  const visibleFiles = files.filter((f) =>
    f.filename.toLowerCase().includes(query.toLowerCase())
  );

  const totalSize = files.reduce((sum, f) => sum + f.size_bytes, 0);

  return (
    <div className="dash-shell">
      <header className="dash-topbar">
        <div className="dash-brand">
          <ShieldMark />
          <span>SecureVault</span>
        </div>
        <div className="dash-user">
          <span className="dash-user-name">{user.name}</span>
          <button className="logout-btn" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main className="dash-main">
        <section className="dash-stats">
          <div className="stat-card">
            <span className="stat-label">Files stored</span>
            <span className="stat-value">{files.length}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total size</span>
            <span className="stat-value">{formatBytes(totalSize)}</span>
          </div>
          <div className="stat-card stat-card-accent">
            <span className="stat-label">Encryption</span>
            <span className="stat-value stat-value-accent">AES-256-GCM</span>
          </div>
        </section>

        <section
          className={`dropzone ${dragActive ? "dropzone-active" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
        >
          <LockIcon />
          <p className="dropzone-title">Drop files to encrypt &amp; upload</p>
          <p className="dropzone-sub">Each file gets its own AES-256 key before it touches disk.</p>
          <button
            className="dropzone-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Encrypting & uploading…" : "Choose files"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={(e) => e.target.files?.length && handleFiles(Array.from(e.target.files))}
          />
        </section>

        {error && <p className="dash-error">{error}</p>}

        <section className="dash-list-section">
          <div className="list-header">
            <h2>Your files</h2>
            <input
              className="search-input"
              placeholder="Search files…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {loading ? (
            <p className="dash-empty">Loading your vault…</p>
          ) : visibleFiles.length === 0 ? (
            <p className="dash-empty">
              {files.length === 0 ? "No files yet — drop one above to get started." : "No files match your search."}
            </p>
          ) : (
            <ul className="file-list">
              {visibleFiles.map((f) => (
                <li className="file-row" key={f.id}>
                  <div className="file-info">
                    <FileTypeIcon kind={fileKindLabel(f.content_type)} />
                    <div className="file-meta">
                      <span className="file-name">{f.filename}</span>
                      <span className="file-sub">
                        {formatBytes(f.size_bytes)} · {formatDate(f.uploaded_at)}
                      </span>
                    </div>
                  </div>
                  <div className="file-actions">
                    <EncryptionBadge />
                    <button className="icon-btn" title="Download" onClick={() => onDownload(f)}>
                      <DownloadIcon />
                    </button>
                    <button className="icon-btn icon-btn-danger" title="Delete" onClick={() => setPendingDelete(f)}>
                      <TrashIcon />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {pendingDelete && (
        <div className="modal-backdrop" onClick={() => setPendingDelete(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Delete this file?</h3>
            <p>
              <strong>{pendingDelete.filename}</strong> will be permanently deleted and cannot be recovered.
            </p>
            <div className="modal-actions">
              <button className="modal-cancel" onClick={() => setPendingDelete(null)}>Cancel</button>
              <button className="modal-confirm" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ShieldMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M12 2L4 5V11C4 16 7 19.5 12 22C17 19.5 20 16 20 11V5L12 2Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 12L11.2 14.2L15.5 9.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
      <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 11V7a4 4 0 1 1 8 0v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M12 3V15M12 15L7 10M12 15L17 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19H19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M4 7H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9 7V4.5C9 4 9.4 3.6 9.9 3.6H14.1C14.6 3.6 15 4 15 4.5V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 7L7 19.5C7 20.3 7.7 21 8.5 21H15.5C16.3 21 17 20.3 17 19.5L18 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const KIND_GLYPH = {
  image: "🖼", video: "🎞", audio: "♪", pdf: "▤", archive: "▦", text: "▥", file: "▢",
};

function FileTypeIcon({ kind }) {
  return <span className="file-type-icon" aria-hidden="true">{KIND_GLYPH[kind] || KIND_GLYPH.file}</span>;
}

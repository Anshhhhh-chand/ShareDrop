import { useCallback, useRef, useState } from 'react';
import useWebRTC from '../hooks/useWebRTC';

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function fileIcon(name = '') {
  const ext = name.split('.').pop()?.toLowerCase();
  const icons = {
    pdf: '📄', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️',
    mp4: '🎬', mov: '🎬', avi: '🎬', mkv: '🎬',
    mp3: '🎵', wav: '🎵', flac: '🎵',
    zip: '🗜️', rar: '🗜️', tar: '🗜️', gz: '🗜️',
    doc: '📝', docx: '📝', txt: '📝',
    xls: '📊', xlsx: '📊', csv: '📊',
    ppt: '📊', pptx: '📊',
    js: '⚙️', ts: '⚙️', jsx: '⚙️', tsx: '⚙️', py: '⚙️',
  };
  return icons[ext] ?? '📁';
}

function StatusBadge({ status }) {
  const configs = {
    connecting: { cls: 'waiting', label: 'Connecting…' },
    waiting:    { cls: 'waiting', label: 'Waiting for peer' },
    connected:  { cls: 'connected', label: 'Connected' },
    error:      { cls: 'error', label: 'Error' },
    idle:       { cls: 'waiting', label: 'Disconnected' },
  };
  const { cls, label } = configs[status] ?? configs.idle;
  return (
    <span className={`status-badge status-badge--${cls}`}>
      <span className="status-badge__dot" />
      {label}
    </span>
  );
}

function FileRow({ file, onDownload }) {
  const isDone     = file.status === 'done';
  const isReceived = !!onDownload;

  return (
    <div className="file-item">
      <span className="file-item__icon">{fileIcon(file.name)}</span>
      <div className="file-item__info">
        <div className="file-item__name" title={file.name}>{file.name}</div>
        <div className="file-item__meta">
          {formatBytes(file.size)}
          {!isDone && ` · ${file.progress}%`}
          {isDone && isReceived && ' · Ready to download'}
          {isDone && !isReceived && ' · Sent ✓'}
        </div>
        {!isDone && (
          <div className="progress mt-2">
            <div className="progress__fill" style={{ width: `${file.progress}%` }} />
          </div>
        )}
        {isDone && (
          <div className="progress mt-2">
            <div className="progress__fill progress__fill--complete" style={{ width: '100%' }} />
          </div>
        )}
      </div>
      {isDone && isReceived && (
        <a href={file.url} download={file.name} className="btn btn--primary btn--sm" onClick={onDownload}>
          ↓ Save
        </a>
      )}
    </div>
  );
}

export default function Room({ roomId, onLeave }) {
  const { status, sendQueue, received, error, sendFile } = useWebRTC(roomId);

  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleFiles = useCallback((files) => {
    if (status !== 'connected') return;
    Array.from(files).forEach(sendFile);
  }, [status, sendFile]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const onDragOver  = (e) => { e.preventDefault(); setIsDragOver(true); };
  const onDragLeave = () => setIsDragOver(false);
  const onFileInput = (e) => { handleFiles(e.target.files); e.target.value = ''; };

  const connected = status === 'connected';

  return (
    <div className="page">
      <div className="container">

        <div className="room-header">
          <div>
            <div className="section-title" style={{ marginBottom: 8 }}>Room</div>
            <div className="room-code" title="Click to copy" onClick={() => navigator.clipboard?.writeText(roomId)}>
              {roomId}
              <span className="room-code__copy">📋</span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3" style={{ alignItems: 'flex-end' }}>
            <StatusBadge status={status} />
            <button id="leave-room-btn" className="btn btn--danger btn--sm" onClick={onLeave}>
              Leave Room
            </button>
          </div>
        </div>

        {!connected && (
          <div className="peers-banner mt-4">
            <span className="peers-banner__icon">
              {status === 'connecting' ? '🔄' : '⏳'}
            </span>
            <div>
              <strong>
                {status === 'connecting' ? 'Connecting to signaling server…' : 'Waiting for your peer'}
              </strong>
              <div className="text-muted text-xs mt-2">
                {status === 'waiting' && 'Share the room code above with the person you want to send files to.'}
                {error && status === 'error' && error}
              </div>
            </div>
          </div>
        )}

        {connected && (
          <div className="peers-banner mt-4" style={{ background: 'rgba(34,211,165,0.06)', borderColor: 'rgba(34,211,165,0.2)' }}>
            <span className="peers-banner__icon">🟢</span>
            <div>
              <strong style={{ color: 'var(--clr-success)' }}>Peer connected — direct link established</strong>
              <div className="text-muted text-xs mt-2">Files transfer directly between browsers. Your server never sees the data.</div>
            </div>
          </div>
        )}

        <div className="mt-8">
          <div className="section-title">Send Files</div>
          <div
            id="drop-zone"
            className={`drop-zone ${isDragOver ? 'drop-zone--active' : ''} ${!connected ? 'drop-zone--disabled' : ''}`}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => connected && fileInputRef.current?.click()}
            style={!connected ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
          >
            <span className="drop-zone__icon">{isDragOver ? '📂' : '📤'}</span>
            <div className="drop-zone__title">
              {isDragOver ? 'Drop to send!' : connected ? 'Drop files here' : 'Waiting for peer…'}
            </div>
            <div className="drop-zone__subtitle">
              {connected ? 'or click to browse · Any size, any format' : 'Connect a peer first to enable file sending'}
            </div>
            <input id="file-input" ref={fileInputRef} className="drop-zone__input" type="file" multiple onChange={onFileInput} />
          </div>
        </div>

        {sendQueue.length > 0 && (
          <div className="mt-8">
            <div className="section-title">Sending ({sendQueue.length})</div>
            <div className="files-stack">
              {sendQueue.map(f => <FileRow key={f.id} file={f} />)}
            </div>
          </div>
        )}

        <div className="mt-8">
          <div className="section-title">Received ({received.length})</div>
          {received.length === 0 ? (
            <div className="empty-state">No files received yet. Files sent by your peer will appear here.</div>
          ) : (
            <div className="files-stack">
              {received.map(f => <FileRow key={f.id} file={f} onDownload={() => {}} />)}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

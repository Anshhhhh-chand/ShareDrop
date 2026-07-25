import { useState } from 'react';

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export default function Lobby({ onJoin }) {
  const [joinCode, setJoinCode] = useState('');
  const [error, setError]       = useState('');

  const handleCreate = () => {
    const code = generateRoomCode();
    onJoin(code);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setError('Enter a valid room code (at least 4 characters).');
      return;
    }
    setError('');
    onJoin(code);
  };

  return (
    <div className="page">
      <div className="container">

        <section className="lobby__hero">
          <span className="lobby__hero-icon">⚡</span>
          <h1 className="lobby__hero-title">ShareDrop</h1>
          <p className="lobby__hero-subtitle">
            Direct browser-to-browser file sharing powered by WebRTC.
            No uploads, no cloud — just instant, private transfers.
          </p>
          <div className="lobby__features">
            {['End-to-end direct', 'No file size limit', 'Zero server storage', 'Works in any browser'].map(f => (
              <span key={f} className="lobby__feature">
                <span className="lobby__feature-dot" />
                {f}
              </span>
            ))}
          </div>
        </section>

        <div className="card">
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            Start a Room
          </h2>
          <p className="text-muted text-sm" style={{ marginBottom: 'var(--space-6)' }}>
            Create a new room and share the code with your peer.
          </p>
          <button id="create-room-btn" className="btn btn--primary btn--full btn--lg" onClick={handleCreate}>
            ✦ Create New Room
          </button>
        </div>

        <div className="divider mt-6">or join existing</div>

        <div className="card mt-6">
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            Join a Room
          </h2>
          <p className="text-muted text-sm" style={{ marginBottom: 'var(--space-6)' }}>
            Enter the room code shared by your peer.
          </p>
          <form onSubmit={handleJoin}>
            <div className="input-group">
              <label htmlFor="room-code-input" className="input-label">Room Code</label>
              <input
                id="room-code-input"
                className="input"
                type="text"
                placeholder="e.g. A3F9K2"
                value={joinCode}
                onChange={e => { setJoinCode(e.target.value.toUpperCase()); setError(''); }}
                maxLength={16}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            {error && (
              <p className="text-sm mt-3" style={{ color: 'var(--clr-error)' }}>{error}</p>
            )}
            <button id="join-room-btn" type="submit" className="btn btn--secondary btn--full btn--lg mt-6">
              → Join Room
            </button>
          </form>
        </div>

        <p className="text-muted text-xs mt-8" style={{ textAlign: 'center', lineHeight: 1.8 }}>
          Files transfer directly between your browsers via WebRTC DataChannels.<br />
          The signaling server only exchanges connection metadata — never your file data.
        </p>

      </div>
    </div>
  );
}

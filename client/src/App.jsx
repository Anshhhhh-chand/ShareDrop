import { useState } from 'react';
import Lobby from './pages/Lobby.jsx';
import Room  from './pages/Room.jsx';

export default function App() {
  const [roomId, setRoomId] = useState(null);

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <div className="header__inner">
            <div className="header__logo">⚡</div>
            <span className="header__title">ShareDrop</span>
            <span className="header__subtitle">P2P File Sharing</span>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>
        {roomId ? (
          <Room roomId={roomId} onLeave={() => setRoomId(null)} />
        ) : (
          <Lobby onJoin={setRoomId} />
        )}
      </main>
    </div>
  );
}

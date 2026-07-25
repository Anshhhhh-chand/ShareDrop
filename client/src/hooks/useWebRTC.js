import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const CHUNK_SIZE = 64 * 1024;

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function useWebRTC(roomId) {
  const socketRef   = useRef(null);
  const pcRef       = useRef(null);
  const dcRef       = useRef(null);
  const incomingRef = useRef(null);

  const [status,    setStatus]    = useState('idle');
  const [sendQueue, setSendQueue] = useState([]);
  const [received,  setReceived]  = useState([]);
  const [error,     setError]     = useState(null);

  const updateSendItem = useCallback((id, patch) => {
    setSendQueue(q => q.map(f => f.id === id ? { ...f, ...patch } : f));
  }, []);

  const setupDataChannel = useCallback((dc) => {
    dc.binaryType = 'arraybuffer';
    dc.onopen  = () => setStatus('connected');
    dc.onclose = () => setStatus('waiting');

    dc.onmessage = ({ data }) => {
      if (typeof data === 'string') {
        const msg = JSON.parse(data);

        if (msg.type === 'file-start') {
          incomingRef.current = { id: msg.id, name: msg.name, size: msg.size, mime: msg.mime, chunks: [], received: 0 };
          setReceived(r => [...r, { id: msg.id, name: msg.name, size: msg.size, type: msg.mime, progress: 0, status: 'receiving' }]);
        }

        if (msg.type === 'file-end') {
          const inc = incomingRef.current;
          if (!inc || inc.id !== msg.id) return;
          const blob = new Blob(inc.chunks, { type: inc.mime });
          const url  = URL.createObjectURL(blob);
          setReceived(r => r.map(f => f.id === msg.id ? { ...f, progress: 100, status: 'done', url } : f));
          incomingRef.current = null;
        }
      } else {
        const inc = incomingRef.current;
        if (!inc) return;
        inc.chunks.push(data);
        inc.received += data.byteLength;
        const progress = Math.round((inc.received / inc.size) * 100);
        setReceived(r => r.map(f => f.id === inc.id ? { ...f, progress } : f));
      }
    };
  }, []);

  const createPC = useCallback((socket, peerId, isInitiator) => {
    if (pcRef.current) { pcRef.current.close(); }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('ice-candidate', { to: peerId, candidate });
    };

    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') setStatus('connected');
      if (s === 'failed' || s === 'disconnected' || s === 'closed') {
        setStatus('error');
        setError('Peer connection lost.');
      }
    };

    if (isInitiator) {
      const dc = pc.createDataChannel('fileTransfer', { ordered: true });
      dcRef.current = dc;
      setupDataChannel(dc);
    } else {
      pc.ondatachannel = ({ channel }) => {
        dcRef.current = channel;
        setupDataChannel(channel);
      };
    }

    return pc;
  }, [setupDataChannel]);

  const sendFile = useCallback(async (file) => {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== 'open') return;

    const id = crypto.randomUUID();
    setSendQueue(q => [...q, { id, name: file.name, size: file.size, progress: 0, status: 'sending' }]);

    dc.send(JSON.stringify({ type: 'file-start', id, name: file.name, size: file.size, mime: file.type || 'application/octet-stream' }));

    const buffer = await file.arrayBuffer();
    let offset = 0, sent = 0;

    while (offset < buffer.byteLength) {
      while (dc.bufferedAmount > 4 * 1024 * 1024) {
        await new Promise(r => setTimeout(r, 20));
      }
      const chunk = buffer.slice(offset, offset + CHUNK_SIZE);
      dc.send(chunk);
      offset += CHUNK_SIZE;
      sent   += chunk.byteLength;
      updateSendItem(id, { progress: Math.min(100, Math.round((sent / buffer.byteLength) * 100)) });
    }

    dc.send(JSON.stringify({ type: 'file-end', id }));
    updateSendItem(id, { progress: 100, status: 'done' });
  }, [updateSendItem]);

  useEffect(() => {
    if (!roomId) return;

    setStatus('connecting');
    setError(null);

    const socket = io({ path: '/socket.io' });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join-room', roomId, ({ error: err, peers }) => {
        if (err) { setError(err); setStatus('error'); return; }

        setStatus('waiting');

        if (peers && peers.length > 0) {
          const peerId = peers[0];
          const pc = createPC(socket, peerId, true);

          pc.onnegotiationneeded = async () => {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              socket.emit('offer', { to: peerId, offer });
            } catch (e) { console.error('createOffer error', e); }
          };
        }
      });
    });

    socket.on('offer', async ({ from, offer }) => {
      const pc = createPC(socket, from, false);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { to: from, answer });
      } catch (e) { console.error('answer error', e); }
    });

    socket.on('answer', async ({ answer }) => {
      if (pcRef.current) {
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (e) { console.error('setRemoteDescription answer error', e); }
      }
    });

    socket.on('ice-candidate', async ({ candidate }) => {
      if (pcRef.current && candidate) {
        try { await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)); }
        catch (_) {}
      }
    });

    socket.on('peer-left', () => {
      setStatus('waiting');
      setError('Peer disconnected. Share the code again to reconnect.');
      if (pcRef.current) { pcRef.current.close(); pcRef.current = null; dcRef.current = null; }
    });

    socket.on('disconnect', () => setStatus('idle'));

    return () => {
      socket.disconnect();
      if (pcRef.current) { pcRef.current.close(); pcRef.current = null; }
    };
  }, [roomId, createPC]);

  return { status, sendQueue, received, error, sendFile };
}

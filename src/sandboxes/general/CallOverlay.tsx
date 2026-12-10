import { useEffect, useRef, useState } from 'react';
import { CameraOff, ChevronDown, Mic, MicOff, PhoneOff, RotateCw, Speaker, Video } from 'lucide-react';
import { Room, RoomEvent, Track, type Participant, type TrackPublication } from 'livekit-client';
import { chatApi, type CallInvite } from '../../services/chatApi';
import './CallOverlay.css';

type Props = { call: CallInvite; selfName: string; selfAvatar?: string | null; onClose: () => void; onError: (message: string) => void };
type Tile = { identity: string; name: string; avatar?: string; publication?: TrackPublication; participant: Participant; local: boolean };

export function CallOverlay({ call, selfName, selfAvatar, onClose, onError }: Props) {
  const roomRef = useRef<Room | null>(null);
  const localRef = useRef<HTMLDivElement>(null);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [camera, setCamera] = useState(call.mode === 'video');
  const [elapsed, setElapsed] = useState(0);
  const [connecting, setConnecting] = useState(true);
  const [speaker, setSpeaker] = useState(true);
  const [frontCamera, setFrontCamera] = useState(true);
  const [mediaError, setMediaError] = useState('');

  useEffect(() => {
    if (!connected) return;
    const id = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [connected]);

  useEffect(() => {
    let alive = true;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    const refresh = () => {
      const next: Tile[] = [];
      const add = (participant: Participant, local: boolean) => {
        const video = [...participant.videoTrackPublications.values()].find((pub) => pub.track && !pub.isMuted);
        next.push({ identity: participant.identity, name: participant.name || participant.identity, avatar: local ? selfAvatar || undefined : undefined, publication: video, participant, local });
      };
      add(room.localParticipant, true);
      room.remoteParticipants.forEach((participant) => add(participant, false));
      setTiles(next);
    };
    room.on(RoomEvent.TrackSubscribed, refresh).on(RoomEvent.TrackUnsubscribed, refresh).on(RoomEvent.ParticipantConnected, refresh).on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.LocalTrackPublished, refresh).on(RoomEvent.LocalTrackUnpublished, refresh)
      .on(RoomEvent.Connected, () => { if (alive) { setConnected(true); setConnecting(false); refresh(); } })
      .on(RoomEvent.Reconnecting, () => { if (alive) setConnecting(true); })
      .on(RoomEvent.Reconnected, () => { if (alive) setConnecting(false); })
      .on(RoomEvent.Disconnected, () => { if (alive) { setConnected(false); onError('The call disconnected.'); } });
    void (async () => {
      try {
        const { token, url } = await chatApi.liveKitToken(call.id);
        if (!url) throw new Error('LiveKit server URL is not configured.');
        await room.connect(url, token, { autoSubscribe: true });
        await room.localParticipant.setMicrophoneEnabled(true);
        if (call.mode === 'video') await room.localParticipant.setCameraEnabled(true, { facingMode: 'user' });
        if (alive) { setConnected(true); setConnecting(false); refresh(); }
      } catch (error) {
        if (alive) { const message = error instanceof Error ? error.message : 'Could not connect the call.'; setConnecting(false); setMediaError(message); onError(message); }
      }
    })();
    return () => { alive = false; room.removeAllListeners(); void room.disconnect(); roomRef.current = null; };
  }, [call.id, call.mode, selfAvatar, onError]);

  useEffect(() => {
    const nodes: HTMLElement[] = [];
    tiles.forEach((tile) => {
      const track = tile.publication?.track;
      if (track && track.kind === Track.Kind.Video) {
        const node = track.attach();
        node.className = 'call-video';
        const host = document.querySelector(`[data-call-tile="${CSS.escape(tile.identity)}"] .call-video-host`);
        if (host) { host.replaceChildren(node); nodes.push(node); }
      }
      if (!tile.local) {
        tile.participant.audioTrackPublications.forEach((publication) => {
          const audioTrack = publication.track;
          if (audioTrack && audioTrack.kind === Track.Kind.Audio) {
            const audio = audioTrack.attach(); audio.autoplay = true; audio.muted = false; localRef.current?.appendChild(audio); nodes.push(audio);
          }
        });
      }
    });
    return () => nodes.forEach((node) => { node.remove(); });
  }, [tiles]);

  const toggleMic = async () => { const next = !muted; await roomRef.current?.localParticipant.setMicrophoneEnabled(!next); setMuted(next); };
  const toggleCamera = async () => { const next = !camera; await roomRef.current?.localParticipant.setCameraEnabled(next, { facingMode: frontCamera ? 'user' : 'environment' }); setCamera(next); };
  const switchCamera = async () => { const next = !frontCamera; await roomRef.current?.localParticipant.setCameraEnabled(false); await roomRef.current?.localParticipant.setCameraEnabled(true, { facingMode: next ? 'user' : 'environment' }); setFrontCamera(next); setCamera(true); };
  const endCall = async () => { try { await chatApi.updateCall(call.id, 'end'); } catch (error) { onError(error instanceof Error ? error.message : 'Could not end call for everyone.'); } await roomRef.current?.disconnect(); onClose(); };
  const formatted = `${Math.floor(elapsed / 60).toString().padStart(2, '0')}:${(elapsed % 60).toString().padStart(2, '0')}`;

  return <div className="call-screen">
    <header className="call-topbar"><button aria-label="Minimize call" onClick={onClose}><ChevronDown /></button><div><strong>{call.mode === 'video' ? 'Video call' : 'Voice call'}</strong><span>{mediaError || (connecting ? 'Connecting…' : connected ? `${formatted} · ${tiles.length} participant${tiles.length === 1 ? '' : 's'}` : 'Reconnecting…')}</span></div><button aria-label="Speaker output" className={speaker ? 'active' : ''} onClick={() => { const next = !speaker; setSpeaker(next); void roomRef.current?.switchActiveDevice('audiooutput', next ? 'default' : ''); }}><Speaker /></button></header>
    <div className={`call-tiles ${tiles.length === 1 ? 'single' : ''}`}>{tiles.map((tile) => <article className="call-tile" data-call-tile={tile.identity} key={tile.identity}><div className="call-video-host" />{(!tile.publication || !camera && tile.local) && <div className="call-avatar">{tile.avatar ? <img src={tile.avatar} alt="" /> : tile.name.charAt(0).toUpperCase()}</div>}<div className="call-name"><span>{tile.local ? selfName : tile.name}</span>{tile.participant.isMicrophoneEnabled ? <Mic size={14} /> : <MicOff size={14} />}</div></article>)}</div>
    <div className="call-hidden-audio" ref={localRef} />
    <footer className="call-dock"><button className={camera ? '' : 'off'} aria-label="Toggle camera" onClick={() => void toggleCamera()}>{camera ? <Video /> : <CameraOff />}</button><button className={muted ? 'off' : ''} aria-label="Toggle microphone" onClick={() => void toggleMic()}>{muted ? <MicOff /> : <Mic />}</button><button aria-label="Switch camera" disabled={!camera} onClick={() => void switchCamera()}><RotateCw /></button><button className="end" aria-label="End call" onClick={() => void endCall()}><PhoneOff /></button></footer>
  </div>;
}

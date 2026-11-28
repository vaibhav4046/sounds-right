import { VOICE_LINES } from '../voice/lines';
import { isSoundEnabled } from './sound';
import { stopSpeaking } from './speech';

let player: HTMLAudioElement | null = null;

export function playLine(id: string) {
  if (!isSoundEnabled() || !VOICE_LINES[id] || typeof Audio === 'undefined') return;
  stopSpeaking();
  player?.pause();
  player = new Audio(`/voice/${id}.mp3`);
  player.volume = 0.9;
  void player.play().catch(() => undefined);
}

export function stopLine() {
  player?.pause();
  player = null;
}

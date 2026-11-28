const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
const PREFERRED_VOICES = [
  /natural.*(en-GB|United Kingdom)|(Sonia|Libby|Maisie|Ryan).*natural/i,
  /natural|neural|online/i,
  /Google UK English/i,
  /Daniel|Kate|Serena|Martha|Arthur/i,
  /Samantha|Karen|Moira/i,
];

let chosenVoice: SpeechSynthesisVoice | null = null;

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function pickVoice(voices: readonly Pick<SpeechSynthesisVoice, 'name' | 'lang'>[]) {
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  for (const pattern of PREFERRED_VOICES) {
    const british = english.find((v) => pattern.test(v.name) && /en-GB/i.test(v.lang));
    const any = british ?? english.find((v) => pattern.test(`${v.name} ${v.lang}`));
    if (any) return any;
  }
  return english.find((v) => /en-GB/i.test(v.lang)) ?? english[0] ?? null;
}

function bestVoice(): SpeechSynthesisVoice | null {
  if (chosenVoice) return chosenVoice;
  chosenVoice = pickVoice(window.speechSynthesis.getVoices()) as SpeechSynthesisVoice | null;
  return chosenVoice;
}

if (canSpeak()) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    chosenVoice = null;
  });
}

export function toSentences(text: string): string[] {
  return text
    .replace(EMOJI, ' ')
    .replace(/[★☆⌂⏹⚙✕🔊🔈🔇]/gu, ' ')
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((sentence) => sentence.replace(/\s+/g, ' ').trim())
    .filter((sentence) => /[a-z0-9]/i.test(sentence));
}

export function speak(text: string, rate = 0.95, onDone?: () => void) {
  if (!canSpeak()) return;
  document.querySelectorAll('audio').forEach((audio) => audio.pause());
  window.speechSynthesis.cancel();
  const voice = bestVoice();
  const sentences = toSentences(text);
  sentences.forEach((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    if (index === sentences.length - 1 && onDone) utterance.onend = onDone;
    utterance.rate = rate;
    utterance.lang = voice?.lang ?? 'en-GB';
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  });
}

export const isSpeaking = () => canSpeak() && window.speechSynthesis.speaking;

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export function readableText(root: HTMLElement | null): string {
  if (!root) return '';
  const copy = root.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[data-noread], .speak-mini, .sr-only').forEach((node) => node.remove());
  document.body.append(copy);
  copy.style.position = 'fixed';
  copy.style.left = '-9999px';
  const text = copy.innerText;
  copy.remove();
  return text;
}

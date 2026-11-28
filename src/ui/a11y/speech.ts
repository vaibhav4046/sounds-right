const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function toSentences(text: string): string[] {
  return text
    .replace(EMOJI, ' ')
    .replace(/[★☆⌂⏹⚙✕🔊]/gu, ' ')
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((sentence) => sentence.replace(/\s+/g, ' ').trim())
    .filter((sentence) => /[a-z0-9]/i.test(sentence));
}

export function speak(text: string, rate = 0.95) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  for (const sentence of toSentences(text)) {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.rate = rate;
    utterance.lang = 'en-GB';
    window.speechSynthesis.speak(utterance);
  }
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

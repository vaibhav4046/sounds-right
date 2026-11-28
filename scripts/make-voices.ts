import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VOICE_IDS, VOICE_LINES } from '../src/ui/voice/lines.ts';

const key = process.env.ELEVENLABS_API_KEY;
if (!key)
  throw new Error('Set ELEVENLABS_API_KEY first. The key is only used here, never shipped.');

const outDir = 'public/voice';
mkdirSync(outDir, { recursive: true });
const force = process.argv.includes('--force');

const SETTINGS = {
  pip: { stability: 0.35, similarity_boost: 0.8, style: 0.55, use_speaker_boost: true },
  leo: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true },
  guide: { stability: 0.6, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
};

for (const [id, line] of Object.entries(VOICE_LINES)) {
  const file = join(outDir, `${id}.mp3`);
  if (existsSync(file) && !force) continue;
  const voice = VOICE_IDS[line.speaker].id;
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`,
    {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text: line.text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: SETTINGS[line.speaker],
      }),
    },
  );
  if (!response.ok)
    throw new Error(`${id}: ${response.status} ${(await response.text()).slice(0, 160)}`);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  console.log('made', file);
}

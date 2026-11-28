import { pickVoice, toSentences } from './speech';

describe('toSentences', () => {
  it('splits text into short sentences so long reads do not cut out', () => {
    expect(toSentences('Good catch. Leo held it back! Next?')).toEqual([
      'Good catch.',
      'Leo held it back!',
      'Next?',
    ]);
  });

  it('drops emoji and icon-only lines so they are not read as names', () => {
    expect(toSentences('did you finish the sleep thing? post it here 👀\n🔊\n⚙')).toEqual([
      'did you finish the sleep thing?',
      'post it here',
    ]);
  });
});

describe('pickVoice', () => {
  const voice = (name: string, lang: string) => ({ name, lang });

  it('prefers a natural British voice', () => {
    const voices = [
      voice('Google US English', 'en-US'),
      voice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB'),
      voice('Microsoft George', 'en-GB'),
    ];
    expect(pickVoice(voices)?.name).toContain('Sonia');
  });

  it('falls back to any British, then any English voice, then none', () => {
    expect(pickVoice([voice('Hortense', 'fr-FR'), voice('George', 'en-GB')])?.name).toBe('George');
    expect(pickVoice([voice('Alex', 'en-US')])?.name).toBe('Alex');
    expect(pickVoice([voice('Hortense', 'fr-FR')])).toBeNull();
  });
});

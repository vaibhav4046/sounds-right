import { toSentences } from './speech';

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

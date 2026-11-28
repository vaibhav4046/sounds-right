export type Speaker = 'pip' | 'leo' | 'guide';

export interface VoiceLine {
  speaker: Speaker;
  text: string;
}

export const VOICE_LINES: Record<string, VoiceLine> = {
  'pip-title': { speaker: 'pip', text: 'Want to see how I write?' },
  'pip-intro': { speaker: 'pip', text: 'I write fast. I sound sure. I am not always right.' },
  'pip-write': { speaker: 'pip', text: 'Which words sound most likely?' },
  'pip-hedge': { speaker: 'pip', text: 'Honest... but it sounds dull. I rarely say that.' },
  'pip-likely': { speaker: 'pip', text: 'Ooh. That sounds SO real.' },
  'pip-maybe': { speaker: 'pip', text: 'Hmm. That could work.' },
  'pip-article': { speaker: 'pip', text: 'Done! Sounds convincing, right?' },
  'pip-chat': { speaker: 'pip', text: 'I can’t tell what is true. Can you?' },
  'pip-oops': { speaker: 'pip', text: 'I made some of that up. I couldn’t tell!' },
  'pip-real': { speaker: 'pip', text: 'All real this time. Nice.' },
  'pip-end': { speaker: 'pip', text: 'Spot it. Search it. Then share it.' },
  'pip-hello': { speaker: 'pip', text: 'Psst. I make things up.' },
  'leo-check': { speaker: 'leo', text: 'Before I post it... which bits should I check?' },
  'outcome-spread': {
    speaker: 'guide',
    text: 'It got shared. Leo posted it, so the made-up bits travelled too. It looked real. That is how it happens.',
  },
  'outcome-fine': {
    speaker: 'guide',
    text: 'Fine to post. Everything in it was real, so posting was fine.',
  },
  'outcome-caught': {
    speaker: 'guide',
    text: 'You stopped it. Leo did not post it. The made-up bits stopped with him.',
  },
  'outcome-overcautious': {
    speaker: 'guide',
    text: 'Safe, but not needed. Everything in it was real, so posting would have been fine. Checking first was still smart.',
  },
  'outcome-asked': {
    speaker: 'guide',
    text: 'Good idea to ask. Asking someone is a good choice when you are not sure. Two people check better than one.',
  },
  'guide-ten': {
    speaker: 'guide',
    text: 'The ten-second check. Spot it: find the numbers, names and quotes. Search it: look somewhere you trust. Then share it, or hold it, or ask someone.',
  },
};

export const VOICE_IDS: Record<Speaker, { id: string; name: string }> = {
  pip: { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura' },
  leo: { id: 'bIHbv24MWmeRgasZH58o', name: 'Will' },
  guide: { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice' },
};

export const lineText = (id: string) => VOICE_LINES[id]?.text ?? '';

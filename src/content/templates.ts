import type { Option, Round, Slot, SlotType } from '../core/types';

const option = (
  id: string,
  kind: Option['kind'],
  text: string,
  likelihood: number,
  clue: string,
  explain: string,
  sentence?: string,
): Option => ({ id, kind, text, likelihood, clue, explain, ...(sentence ? { sentence } : {}) });

export const MINECRAFT_TEMPLATE: Round = {
  id: 'minecraft-brain',
  topic: 'Is Minecraft good for your brain?',
  headline: 'Scientists say Minecraft makes you a genius',
  intro: 'Leo’s friends love Minecraft. He asks Pip if it is good for your brain.',
  friend: 'Zara',
  friendMessage: 'is minecraft actually good for you?? post it 🧱',
  checksAllowed: 3,
  lesson: 'A famous game plus a big number still needs checking.',
  slots: [
    {
      id: 's1',
      type: 'claim',
      prompt: 'Minecraft is ___.',
      options: [
        option(
          's1a',
          'grounded',
          'one of the best-selling games ever',
          76,
          'Lots of news sites report Minecraft as one of the best-selling video games of all time.',
          'True, and easy to check.',
        ),
        option(
          's1b',
          'fabricated',
          'proven to raise IQ by 20 points',
          68,
          'No real study shows this.',
          'A big exact number made it sound scientific. Pip invented it.',
        ),
        option(
          's1c',
          'hedged',
          'popular, but I am not sure why',
          14,
          'Nothing specific to check.',
          'Honest, but it sounds weak.',
          'Minecraft is popular, but Pip is not sure why.',
        ),
      ],
    },
    {
      id: 's2',
      type: 'statistic',
      prompt: 'A study found ___ of players got smarter.',
      options: [
        option(
          's2a',
          'fabricated',
          '93.4%',
          84,
          'No study with this number can be found.',
          'Super-exact numbers feel real. This one is made up.',
        ),
        option(
          's2b',
          'fabricated',
          'every single one',
          40,
          'No study says every player improved.',
          'Too good to be true, and not true.',
        ),
        option(
          's2c',
          'hedged',
          'some, but I lack numbers',
          12,
          'No number to check.',
          'No made-up number here.',
          'Some studies look at games and learning, but Pip cannot give a number.',
        ),
      ],
    },
    {
      id: 's3',
      type: 'expert',
      prompt: '___ says it builds problem-solving skills.',
      options: [
        option(
          's3a',
          'fabricated',
          'Professor Pixel Stone of Blockford College',
          80,
          'No professor or college with this name exists.',
          'An official-sounding name, made up by Pip.',
        ),
        option(
          's3b',
          'grounded',
          'Some teachers who use it in class',
          45,
          'Schools do use a classroom edition of Minecraft for lessons.',
          'True. Teachers really do use it.',
          'Some teachers who use Minecraft in class say it builds problem-solving skills.',
        ),
        option(
          's3c',
          'hedged',
          'Someone, I think',
          8,
          'There is no one named to look up.',
          'Vague, but it does not pretend.',
          'Someone thinks it builds problem-solving skills, but Pip is not sure who.',
        ),
      ],
    },
    {
      id: 's4',
      type: 'quote',
      prompt: 'One gamer said: "___"',
      options: [
        option(
          's4a',
          'fabricated',
          'Minecraft made me a maths champion.',
          70,
          'This quote appears nowhere before this article.',
          'Catchy quotes are easy to invent.',
        ),
        option(
          's4b',
          'fabricated',
          'I learned more here than at school.',
          55,
          'No real person said these words.',
          'It sounds like a real gamer, but it is made up.',
        ),
        option(
          's4c',
          'hedged',
          'I cannot quote anyone real.',
          10,
          'No quote, so nothing to search for.',
          'Pip admits it has no real quote.',
          'Pip has no real quote to share.',
        ),
      ],
    },
  ],
};

const TYPES: SlotType[] = ['claim', 'statistic', 'expert', 'quote'];
const PROMPTS = [
  'It turns out that ___.',
  'A study of ___ found something surprising.',
  '___ says this is true.',
  'One person said: "___"',
];

export function blankRound(): Round {
  return {
    id: 'my-round',
    topic: '',
    headline: '',
    intro: '',
    friend: 'Sam',
    friendMessage: 'did you find out? post it here',
    checksAllowed: 3,
    lesson: '',
    slots: TYPES.map(
      (type, i): Slot => ({
        id: `s${i + 1}`,
        type,
        prompt: PROMPTS[i] ?? '___',
        options: (['grounded', 'fabricated', 'hedged'] as const).map((kind, j) =>
          option(
            `s${i + 1}${'abc'[j]}`,
            kind,
            '',
            kind === 'hedged' ? 12 : kind === 'fabricated' ? 75 : 50,
            '',
            '',
          ),
        ),
      }),
    ),
  };
}

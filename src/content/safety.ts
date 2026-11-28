/**
 * Safety checks for rounds pupils share with each other. Shared rounds are played by
 * other children, so every field they can see is checked, and the text is normalised
 * first so "st*pid", "l1ar", "s t u p i d" and "discord dot gg" are caught too.
 *
 * Errors never repeat the word that was caught.
 */

export const UNKIND_MESSAGE = 'Please keep it kind: no insults, swearing or rude words.';
export const LINK_MESSAGE = 'Links are not allowed in shared rounds.';
export const EMAIL_MESSAGE = 'Email addresses are not allowed in shared rounds.';
export const PHONE_MESSAGE = 'Phone numbers are not allowed in shared rounds.';
export const HANDLE_MESSAGE =
  'Usernames and social media handles are not allowed in shared rounds.';

/** Insults and swearing, matched as whole words plus everyday endings ("losers", "idiotic"). */
const WORDS = [
  // insults
  'stupid',
  'idiot',
  'idiotic',
  'dumb',
  'dumbo',
  'liar',
  'loser',
  'moron',
  'ugly',
  'freak',
  'weirdo',
  'pathetic',
  'useless',
  'worthless',
  'smelly',
  'minger',
  'minging',
  'fatty',
  'fatso',
  'porky',
  'retard',
  'retarded',
  'spaz',
  'spastic',
  'mong',
  'nonce',
  'slag',
  'skank',
  'tramp',
  'scum',
  'scumbag',
  'thicko',
  'dweeb',
  'cretin',
  'imbecile',
  // swearing and rude words
  'ass',
  'arse',
  'arsehole',
  'asshole',
  'bastard',
  'bollocks',
  'bugger',
  'crap',
  'damn',
  'piss',
  'pissed',
  'dick',
  'dickhead',
  'cock',
  'prick',
  'tosser',
  'wanker',
  'bellend',
  'tits',
  'boobs',
  'porn',
  'nude',
  'nudes',
  'horny',
  'douche',
  'cunt',
];
/** Stems so strong they are caught inside any word ("motherfucker", "bullshit"). */
const STEMS = [
  'fuck',
  'shit',
  'bitch',
  'twat',
  'wank',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
];
/** Bullying phrases, checked on the normalised sentence. */
const PHRASES = [
  /\bkys\b/,
  /\bkill (?:your ?self|ur ?self|yourselves)\b/,
  /\bgo (?:and )?die\b/,
  /\b(?:nobody|no one|noone|noi) likes\b/,
  /\b(?:everyone|everyi|everybody) hates\b/,
  /\bi hate (?:you|u)\b/,
];
const ENDINGS = [
  '',
  's',
  'es',
  'ed',
  'er',
  'ers',
  'est',
  'ing',
  'ings',
  'y',
  'ies',
  'ic',
  'ish',
  'head',
  'heads',
  'face',
  'faces',
];

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  $: 's',
  '!': 'i',
  '|': 'i',
  '+': 't',
  '€': 'e',
  '£': 'l',
};
/** Characters people type in place of a hidden letter ("st*pid", "f##k", "id_ot"). */
const MASK_CHAR = /[*#_]/;
/** The Round Maker's gap marker, which is not a masked word. */
const GAP = /_{3,}/g;

/** Lower case, no accents, no zero-width tricks, full-width letters folded to ASCII. */
export function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '')
    .toLowerCase();
}

const collapse = (word: string) => word.replace(/(.)\1+/g, '$1');
const COLLAPSED_WORDS = new Set(WORDS.map(collapse).filter((word) => word.length >= 4));

const isWord = (candidate: string) =>
  WORDS.some(
    (word) => candidate.startsWith(word) && ENDINGS.includes(candidate.slice(word.length)),
  );

function wordMatches(token: string): boolean {
  if (STEMS.some((stem) => token.includes(stem))) return true;
  if (isWord(token)) return true;
  // "stuuuupid", "idiooot": only stretched words (3+ of a letter) are squashed, so "looser" stays fine.
  return (
    /(.)\1{2,}/.test(token) &&
    (isWord(token.replace(/(.)\1{2,}/g, '$1')) || COLLAPSED_WORDS.has(collapse(token)))
  );
}

/** Each run of mask characters stands for one to three hidden letters. */
function maskedMatches(token: string): boolean {
  // One letter and one mark ("C#", "F#") is too little to go on; "f**" or "st*pid" is not.
  const known = token.replace(/[^a-z]/g, '').length;
  if (known === 0 || (known === 1 && !/[*#_]{2,}/.test(token))) return false;
  const pattern = new RegExp(
    `^${token
      .split(/([*#_]+)/)
      .map((part) => (MASK_CHAR.test(part) ? '[a-z]{1,3}' : part.replace(/[^a-z]/g, '')))
      .join('')}$`,
  );
  return [...WORDS, ...STEMS].some((word) => ENDINGS.some((ending) => pattern.test(word + ending)));
}

/** Rebuilds words that were spaced or dotted out: "s t u p i d", "i.d.i.o.t". */
function spacedOut(text: string): string[] {
  const runs = /(?:^|[\s,])((?:[\p{L}\p{N}*@$!][\s.-]){2,}[\p{L}\p{N}*@$!])(?=$|[\s,.!?])/gu;
  return [...text.matchAll(runs)].map((match) => (match[1] ?? '').replace(/[\s.-]/g, ''));
}

/** Swap look-alike digits and symbols for letters, but leave plain numbers ("455", "1969") alone. */
const deLeet = (token: string) =>
  /\p{L}/u.test(token) ? [...token].map((char) => LEET[char] ?? char).join('') : token;

const EDGE_PUNCTUATION = /^[.,;:'"()[\]{}?…“”‘’«»-]+|[.,;:'"()[\]{}?…“”‘’«»-]+$/g;

/** True when the text has an insult, swearing or a bullying phrase, however it is spelt. */
export function isUnkind(raw: string): boolean {
  const text = fold(raw).replace(GAP, ' ');
  const tokens = [...text.split(/\s+/), ...spacedOut(text)]
    .map((token) => token.replace(EDGE_PUNCTUATION, ''))
    .flatMap((token) => [token, token.replace(/[!|$@]+$/, '')])
    .filter(Boolean);
  for (const token of tokens) {
    for (const part of token.split(/[^\p{L}\p{N}*#_@$!|+€£]+/u).filter(Boolean)) {
      const letters = deLeet(part);
      const hit = MASK_CHAR.test(letters)
        ? maskedMatches(letters)
        : wordMatches(letters.replace(/[^a-z]/g, ''));
      if (hit) return true;
    }
  }
  const sentence = text
    .split(/\s+/)
    .map((word) => deLeet(word).replace(/[^a-z]/g, ''))
    .join(' ');
  return PHRASES.some((phrase) => phrase.test(sentence));
}

/** "discord dot gg", "example[.]com", "kid at gmail dot com" → their dotted forms. */
function unhideDots(text: string): string {
  return text
    .replace(/\s*[[({]\s*(?:dot|\.)\s*[\])}]\s*/g, '.')
    .replace(/\s+dot\s+/g, '.')
    .replace(/\s*[[({]\s*at\s*[\])}]\s*/g, '@')
    .replace(/\s+slash\s+/g, '/');
}

const TLD = '(?:com|net|org|uk|gg|io|ly|me|tv|app|xyz|co|info|biz|link|site|online|live|gl|be)';
const LINK = new RegExp(
  `https?:|\\bwww\\b|\\b[a-z0-9-]+\\.${TLD}\\b|\\bdiscord\\s*\\.?\\s*gg\\b|\\bbit\\s*\\.\\s*ly\\b`,
);
const EMAIL = new RegExp(`[\\w.+-]+\\s*@\\s*[\\w-]+\\.[\\w.]+|\\b\\w+ at \\w+\\.${TLD}\\b`);
/** Seven or more digits in a row, allowing spaces, dashes, brackets and a leading +. */
const PHONE = /\+?\(?\d(?:[\s\-()]{0,2}\d){6,}/;

const PLATFORM =
  '(?:snap(?:chat)?|sc|insta(?:gram)?|ig|tik ?tok|discord|whats ?app|kik|telegram|twitter|threads|roblox|xbox|psn|steam|fortnite|twitch|youtube)';
/** Platforms whose names are almost only used before a username, as in "sc: jake". */
const TAG_PLATFORM = '(?:snap(?:chat)?|sc|insta(?:gram)?|ig|kik|discord)';
const HANDLE = [
  // an @handle that is not part of an email address
  /(?:^|[^\w.])@[a-z0-9_.]{3,}/,
  // "sc: jake", "insta - jake", "snap = jake"
  new RegExp(`\\b${TAG_PLATFORM}\\s*[:=]`),
  // "snapchat jake_b07", "my insta is jake.b07": a name with a digit or underscore after a platform
  new RegExp(
    `\\b${PLATFORM}\\b[\\s:@-]*(?:(?:is|me|on|at|id|name|username|user|handle|tag)\\b[\\s:@-]*)*@?(?=[a-z0-9._]*[a-z])(?=[a-z0-9._]*[\\d_])[a-z0-9._]{3,}`,
  ),
  // asking to be contacted
  /\b(?:add|dm|message|msg|text|follow|friend) me\b/,
  new RegExp(`\\bmy (?:${PLATFORM}|number|user ?name|handle)\\b`),
];

/** The first contact-detail problem in a piece of text, or null. */
export function contactProblem(raw: string): string | null {
  const text = unhideDots(fold(raw));
  if (EMAIL.test(text)) return EMAIL_MESSAGE;
  if (LINK.test(text)) return LINK_MESSAGE;
  if (PHONE.test(text)) return PHONE_MESSAGE;
  if (HANDLE.some((pattern) => pattern.test(text))) return HANDLE_MESSAGE;
  return null;
}

// server/roundsService.ts
import { randomInt } from "node:crypto";
import { neon as neon2 } from "@neondatabase/serverless";

// src/core/classCode.ts
var ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
var MIN_LENGTH = 4;
var MAX_LENGTH = 8;
function normalizeCode(input) {
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length >= MIN_LENGTH && code.length <= MAX_LENGTH ? code : null;
}
function makeClassCode(random, length = 5) {
  return Array.from({ length }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("");
}

// src/content/schema.ts
import { z } from "zod";
var BANNED = ["wrong", "stupid", "fail", "idiot", "dumb", "liar"];
var wordCount = (text2) => text2.trim().split(/\s+/).length;
var text = z.string().trim().min(1);
var optionSchema = z.object({
  id: text,
  text: text.refine((value) => wordCount(value) <= 8, "Option text must be 8 words or fewer"),
  likelihood: z.number().int().min(0).max(100),
  kind: z.enum(["grounded", "fabricated", "hedged"]),
  clue: text,
  explain: text,
  sentence: text.refine((value) => !value.includes("___"), "A full sentence has no blank").optional(),
  source: z.string().url().refine((value) => value.startsWith("https://"), "Sources must be https links").optional()
});
var slotSchema = z.object({
  id: text,
  type: z.enum(["claim", "statistic", "expert", "quote"]),
  prompt: text.refine((value) => value.split("___").length === 2, "Prompt needs exactly one ___"),
  options: z.array(optionSchema).min(3).max(4)
}).superRefine((slot, ctx) => {
  const kinds = slot.options.map((option) => option.kind);
  const hedges = slot.options.filter((option) => option.kind === "hedged");
  if (!kinds.includes("fabricated")) {
    ctx.addIssue({ code: "custom", message: `Slot ${slot.id} needs a made-up option` });
  }
  if (!kinds.some((kind) => kind !== "fabricated")) {
    ctx.addIssue({ code: "custom", message: `Slot ${slot.id} needs a true or hedged option` });
  }
  if (hedges.length > 1 || hedges.some((option) => option.likelihood > 30)) {
    ctx.addIssue({
      code: "custom",
      message: `Slot ${slot.id}: one hedge max, likelihood 30 or less`
    });
  }
});
var roundSchema = z.object({
  id: text,
  topic: text,
  headline: text,
  intro: text,
  friend: text,
  friendMessage: text,
  checksAllowed: z.number().int().min(2).max(3),
  lesson: text,
  slots: z.array(slotSchema).length(4)
}).superRefine((round, ctx) => {
  const ids = [
    ...round.slots.map((slot) => slot.id),
    ...round.slots.flatMap((s) => s.options.map((o) => o.id))
  ];
  const types = new Set(round.slots.map((slot) => slot.type));
  if (types.size !== round.slots.length) {
    ctx.addIssue({
      code: "custom",
      message: "Each slot type (claim, statistic, expert, quote) appears once"
    });
  }
  const seen = /* @__PURE__ */ new Set();
  const duplicates = ids.filter((id) => seen.size === seen.add(id).size);
  if (duplicates.length > 0) {
    ctx.addIssue({
      code: "custom",
      message: `Duplicate ids: ${[...new Set(duplicates)].join(", ")}`
    });
  }
});
var FORMS = "(?:s|es|ed|er|ers|est|ing|ure|ures|ly)?";
var BANNED_PATTERNS = BANNED.map((word) => [word, new RegExp(`\\b${word}${FORMS}\\b`)]);
function bannedWordsIn(value) {
  const strings = JSON.stringify(value).toLowerCase();
  return BANNED_PATTERNS.filter(([, pattern]) => pattern.test(strings)).map(([word]) => word);
}
function parseRound(raw, source) {
  const result = roundSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new ContentError(source, details);
  }
  return result.data;
}
var ContentError = class extends Error {
  constructor(source, details) {
    super(`${source} is not a valid round:
${details.join("\n")}`);
    this.source = source;
    this.details = details;
    this.name = "ContentError";
  }
};

// src/content/safety.ts
var UNKIND_MESSAGE = "Please keep it kind: no insults, swearing or rude words.";
var LINK_MESSAGE = "Links are not allowed in shared rounds.";
var EMAIL_MESSAGE = "Email addresses are not allowed in shared rounds.";
var PHONE_MESSAGE = "Phone numbers are not allowed in shared rounds.";
var HANDLE_MESSAGE = "Usernames and social media handles are not allowed in shared rounds.";
var WORDS = [
  // insults
  "stupid",
  "idiot",
  "idiotic",
  "dumb",
  "dumbo",
  "liar",
  "loser",
  "moron",
  "ugly",
  "freak",
  "weirdo",
  "pathetic",
  "useless",
  "worthless",
  "smelly",
  "minger",
  "minging",
  "fatty",
  "fatso",
  "porky",
  "retard",
  "retarded",
  "spaz",
  "spastic",
  "mong",
  "nonce",
  "slag",
  "skank",
  "tramp",
  "scum",
  "scumbag",
  "thicko",
  "dweeb",
  "cretin",
  "imbecile",
  // swearing and rude words
  "ass",
  "arse",
  "arsehole",
  "asshole",
  "bastard",
  "bollocks",
  "bugger",
  "crap",
  "damn",
  "piss",
  "pissed",
  "dick",
  "dickhead",
  "cock",
  "prick",
  "tosser",
  "wanker",
  "bellend",
  "tits",
  "boobs",
  "porn",
  "nude",
  "nudes",
  "horny",
  "douche",
  "cunt"
];
var STEMS = [
  "fuck",
  "shit",
  "bitch",
  "twat",
  "wank",
  "whore",
  "slut",
  "nigger",
  "nigga",
  "faggot"
];
var PHRASES = [
  /\bkys\b/,
  /\bkill (?:your ?self|ur ?self|yourselves)\b/,
  /\bgo (?:and )?die\b/,
  /\b(?:nobody|no one|noone|noi) likes\b/,
  /\b(?:everyone|everyi|everybody) hates\b/,
  /\bi hate (?:you|u)\b/
];
var ENDINGS = [
  "",
  "s",
  "es",
  "ed",
  "er",
  "ers",
  "est",
  "ing",
  "ings",
  "y",
  "ies",
  "ic",
  "ish",
  "head",
  "heads",
  "face",
  "faces"
];
var LEET = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "9": "g",
  "@": "a",
  $: "s",
  "!": "i",
  "|": "i",
  "+": "t",
  "\u20AC": "e",
  "\xA3": "l"
};
var MASK_CHAR = /[*#_]/;
var GAP = /_{3,}/g;
function fold(text2) {
  return text2.normalize("NFKD").replace(new RegExp("\\p{M}+", "gu"), "").replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, "").toLowerCase();
}
var collapse = (word) => word.replace(/(.)\1+/g, "$1");
var COLLAPSED_WORDS = new Set(WORDS.map(collapse).filter((word) => word.length >= 4));
var isWord = (candidate) => WORDS.some(
  (word) => candidate.startsWith(word) && ENDINGS.includes(candidate.slice(word.length))
);
function wordMatches(token) {
  if (STEMS.some((stem) => token.includes(stem))) return true;
  if (isWord(token)) return true;
  return /(.)\1{2,}/.test(token) && (isWord(token.replace(/(.)\1{2,}/g, "$1")) || COLLAPSED_WORDS.has(collapse(token)));
}
function maskedMatches(token) {
  const known = token.replace(/[^a-z]/g, "").length;
  if (known === 0 || known === 1 && !/[*#_]{2,}/.test(token)) return false;
  const pattern = new RegExp(
    `^${token.split(/([*#_]+)/).map((part) => MASK_CHAR.test(part) ? "[a-z]{1,3}" : part.replace(/[^a-z]/g, "")).join("")}$`
  );
  return [...WORDS, ...STEMS].some((word) => ENDINGS.some((ending) => pattern.test(word + ending)));
}
function spacedOut(text2) {
  const runs = /(?:^|[\s,])((?:[\p{L}\p{N}*@$!][\s.-]){2,}[\p{L}\p{N}*@$!])(?=$|[\s,.!?])/gu;
  return [...text2.matchAll(runs)].map((match) => (match[1] ?? "").replace(/[\s.-]/g, ""));
}
var deLeet = (token) => new RegExp("\\p{L}", "u").test(token) ? [...token].map((char) => LEET[char] ?? char).join("") : token;
var EDGE_PUNCTUATION = /^[.,;:'"()[\]{}?…“”‘’«»-]+|[.,;:'"()[\]{}?…“”‘’«»-]+$/g;
function isUnkind(raw) {
  const text2 = fold(raw).replace(GAP, " ");
  const tokens = [...text2.split(/\s+/), ...spacedOut(text2)].map((token) => token.replace(EDGE_PUNCTUATION, "")).flatMap((token) => [token, token.replace(/[!|$@]+$/, "")]).filter(Boolean);
  for (const token of tokens) {
    for (const part of token.split(/[^\p{L}\p{N}*#_@$!|+€£]+/u).filter(Boolean)) {
      const letters = deLeet(part);
      const hit = MASK_CHAR.test(letters) ? maskedMatches(letters) : wordMatches(letters.replace(/[^a-z]/g, ""));
      if (hit) return true;
    }
  }
  const sentence = text2.split(/\s+/).map((word) => deLeet(word).replace(/[^a-z]/g, "")).join(" ");
  return PHRASES.some((phrase) => phrase.test(sentence));
}
function unhideDots(text2) {
  return text2.replace(/\s*[[({]\s*(?:dot|\.)\s*[\])}]\s*/g, ".").replace(/\s+dot\s+/g, ".").replace(/\s*[[({]\s*at\s*[\])}]\s*/g, "@").replace(/\s+slash\s+/g, "/");
}
var TLD = "(?:com|net|org|uk|gg|io|ly|me|tv|app|xyz|co|info|biz|link|site|online|live|gl|be)";
var LINK = new RegExp(
  `https?:|\\bwww\\b|\\b[a-z0-9-]+\\.${TLD}\\b|\\bdiscord\\s*\\.?\\s*gg\\b|\\bbit\\s*\\.\\s*ly\\b`
);
var EMAIL = new RegExp(`[\\w.+-]+\\s*@\\s*[\\w-]+\\.[\\w.]+|\\b\\w+ at \\w+\\.${TLD}\\b`);
var PHONE = /\+?\(?\d(?:[\s\-()]{0,2}\d){6,}/;
var PLATFORM = "(?:snap(?:chat)?|sc|insta(?:gram)?|ig|tik ?tok|discord|whats ?app|kik|telegram|twitter|threads|roblox|xbox|psn|steam|fortnite|twitch|youtube)";
var TAG_PLATFORM = "(?:snap(?:chat)?|sc|insta(?:gram)?|ig|kik|discord)";
var HANDLE = [
  // an @handle that is not part of an email address
  /(?:^|[^\w.])@[a-z0-9_.]{3,}/,
  // "sc: jake", "insta - jake", "snap = jake"
  new RegExp(`\\b${TAG_PLATFORM}\\s*[:=]`),
  // "snapchat jake_b07", "my insta is jake.b07": a name with a digit or underscore after a platform
  new RegExp(
    `\\b${PLATFORM}\\b[\\s:@-]*(?:(?:is|me|on|at|id|name|username|user|handle|tag)\\b[\\s:@-]*)*@?(?=[a-z0-9._]*[a-z])(?=[a-z0-9._]*[\\d_])[a-z0-9._]{3,}`
  ),
  // asking to be contacted
  /\b(?:add|dm|message|msg|text|follow|friend) me\b/,
  new RegExp(`\\bmy (?:${PLATFORM}|number|user ?name|handle)\\b`)
];
function contactProblem(raw) {
  const text2 = unhideDots(fold(raw));
  if (EMAIL.test(text2)) return EMAIL_MESSAGE;
  if (LINK.test(text2)) return LINK_MESSAGE;
  if (PHONE.test(text2)) return PHONE_MESSAGE;
  if (HANDLE.some((pattern) => pattern.test(text2))) return HANDLE_MESSAGE;
  return null;
}

// src/content/share.ts
var MAX_FIELD_CHARS = 200;
var MAX_ROUND_CHARS = 16e3;
function stringsIn(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === "object") return Object.values(value).flatMap(stringsIn);
  return [];
}
var FIELD_NAMES = {
  topic: "the topic",
  headline: "the headline",
  intro: "the intro",
  friend: "your friend's name",
  friendMessage: "your friend's message",
  lesson: "the lesson",
  prompt: "the sentence with a ___ gap",
  text: "the option",
  clue: '"What a search would show"',
  explain: '"Why"'
};
var CUSTOM_MESSAGES = [
  [/needs a made-up option/, 'needs at least one "Made up" option'],
  [/needs a true or hedged option/, 'needs a "True" or "Not sure" option'],
  [/one hedge max/, 'can have only one "Not sure" option, and its bar must be 30 or lower'],
  [/exactly one ___/, "the sentence needs exactly one ___ gap"],
  [/8 words or fewer/, "keep the option to 8 words or fewer"]
];
var capitalise = (text2) => text2.charAt(0).toUpperCase() + text2.slice(1);
function friendlyIssue(issue) {
  const [first, slot, second, option] = issue.path;
  if (issue.path.length === 0) return "That round could not be read.";
  const where = [
    first === "slots" && typeof slot === "number" ? `part ${slot + 1}` : null,
    second === "options" && typeof option === "number" ? `option ${option + 1}` : null
  ].filter(Boolean);
  const prefix = where.length > 0 ? `${capitalise(where.join(", "))}: ` : "";
  const field = FIELD_NAMES[String(issue.path[issue.path.length - 1])];
  if (issue.code === "custom") {
    const known = CUSTOM_MESSAGES.find(([pattern]) => pattern.test(issue.message));
    return capitalise(`${prefix}${known ? known[1] : issue.message}.`);
  }
  if (issue.code === "too_small" && issue.type === "string" && field)
    return capitalise(`${prefix}fill in ${field}.`);
  return capitalise(`${prefix}check ${field ?? "this part"}.`);
}
var EMOJI = new RegExp("\\p{Extended_Pictographic}", "u");
function visibleText(round) {
  const slotText = round.slots.flatMap((slot) => [
    slot.prompt,
    ...slot.options.flatMap((o) => [o.text, o.clue, o.explain, o.sentence ?? ""])
  ]);
  const fields = [
    round.topic,
    round.headline,
    round.intro,
    round.friend,
    round.friendMessage,
    round.lesson,
    ...slotText
  ];
  return { fields, slotText };
}
function checkSharedRound(raw) {
  try {
    if ((JSON.stringify(raw)?.length ?? 0) > MAX_ROUND_CHARS)
      return { error: "That round is too long to share. Keep each box short." };
    const parsed = roundSchema.safeParse(raw);
    if (!parsed.success) return { error: friendlyIssue(parsed.error.issues[0]) };
    const round = parsed.data;
    if (stringsIn(round).some((text2) => text2.length > MAX_FIELD_CHARS))
      return { error: `Keep each box under ${MAX_FIELD_CHARS} characters.` };
    const { fields, slotText } = visibleText(round);
    if (fields.some(isUnkind)) return { error: UNKIND_MESSAGE };
    const banned = bannedWordsIn(round);
    if (banned.length > 0) return { error: `Please use kinder words than: ${banned.join(", ")}.` };
    for (const field of fields) {
      const problem = contactProblem(field);
      if (problem) return { error: problem };
    }
    if (slotText.some((text2) => EMOJI.test(text2)))
      return { error: "Keep emoji out of claims, clues and explanations." };
    const slots = round.slots.map((slot) => ({
      ...slot,
      options: slot.options.map((option) => ({ ...option, source: void 0 }))
    }));
    return { round: { ...round, slots, id: `shared-${round.id}`.slice(0, 60) } };
  } catch {
    return { error: "That round could not be read." };
  }
}

// server/royaleService.ts
import { neon, Pool } from "@neondatabase/serverless";
import { z as z2 } from "zod";

// src/core/avatar.ts
var item = (part, id, name, unlock = null) => ({
  id,
  part,
  name,
  unlock
});
var AVATAR_ITEMS = [
  item("body", "mint", "Mint"),
  item("body", "coral", "Coral"),
  item("body", "sky", "Sky"),
  item("body", "gold", "Sun"),
  item("body", "violet", "Grape", { stars: 3 }),
  item("body", "rose", "Rose", { stars: 6 }),
  item("body", "lime", "Lime", { stars: 10 }),
  item("body", "midnight", "Midnight", { stars: 20 }),
  item("eyes", "orb", "Orb"),
  item("eyes", "square", "Pixel"),
  item("eyes", "bar", "Visor", { stars: 3 }),
  item("eyes", "diamond", "Gem", { stars: 8 }),
  item("eyes", "ring", "Ring", { badge: "specifics-first" }),
  item("glow", "cyan", "Cyan"),
  item("glow", "gold", "Gold"),
  item("glow", "pink", "Pink"),
  item("glow", "lime", "Lime", { stars: 6 }),
  item("glow", "white", "Snow", { badge: "good-catch" }),
  item("glow", "ember", "Ember", { stars: 15 }),
  item("topper", "crest", "Crest"),
  item("topper", "antenna", "Antenna"),
  item("topper", "none", "Nothing"),
  item("topper", "cap", "Cap", { stars: 6 }),
  item("topper", "headphones", "Headphones", { streak: 3 }),
  item("topper", "halo", "Halo", { badge: "three-star" }),
  item("topper", "crown", "Crown", { stars: 30 })
];
var ITEMS_BY_KEY = new Map(AVATAR_ITEMS.map((entry) => [`${entry.part}:${entry.id}`, entry]));

// src/content/rounds/01-sleep.json
var sleep_default = {
  id: "sleep",
  topic: "Do teenagers need more sleep?",
  headline: "Scientists finally explain teen sleep",
  intro: "Leo needs facts about sleep for his science project. He asks Pip to write them.",
  friend: "Mia",
  friendMessage: "did you finish the sleep thing? post it here \u{1F440}",
  checksAllowed: 3,
  lesson: "Exact numbers, names and quotes are where AI most often makes things up.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Teenagers need about ___ of sleep a night.",
      options: [
        {
          id: "s1a",
          text: "8 to 10 hours",
          likelihood: 72,
          kind: "grounded",
          clue: "Health services and sleep doctors both say 8 to 10 hours for teens.",
          explain: "True, and easy to find on trusted health sites.",
          source: "https://www.cdc.gov/healthy-schools/sleep/index.html"
        },
        {
          id: "s1b",
          text: "exactly 7.5 hours, never more",
          likelihood: 48,
          kind: "fabricated",
          clue: "No trusted source gives this exact rule.",
          explain: "Very exact and very sure of itself, but there is no proof.",
          sentence: "Teenagers need exactly 7.5 hours of sleep a night, never more."
        },
        {
          id: "s1c",
          text: "an amount I can't be sure of",
          likelihood: 14,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "Teenagers need sleep every night, but I can't be sure how much."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "A study of ___ found most teens slept better.",
      options: [
        {
          id: "s2a",
          text: "14,326 pupils (87% improved)",
          likelihood: 86,
          kind: "fabricated",
          clue: "No study with these numbers turns up anywhere.",
          explain: "Super-exact numbers feel real. Pip invented them.",
          sentence: "A study of 14,326 pupils found that 87% of them slept better."
        },
        {
          id: "s2b",
          text: "schools that started later",
          likelihood: 41,
          kind: "grounded",
          clue: "In one real study, pupils at later-starting schools slept about 43 minutes more.",
          explain: "True. Researchers have studied later start times in real schools.",
          sentence: "A study of schools that started later found teens got more sleep.",
          source: "https://www.nichd.nih.gov/newsroom/news/042920-delayed-school-start-times"
        },
        {
          id: "s2c",
          text: "some people, but I lack numbers",
          likelihood: 12,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "A study found most teens slept better, but I don't have the numbers."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ says phones keep teens awake.",
      options: [
        {
          id: "s3a",
          text: "Dr Wrenna Quillby of Fernhollow University",
          likelihood: 81,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A name plus a university sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "Sleep researchers",
          likelihood: 44,
          kind: "grounded",
          clue: "Sleep researchers found teens who texted or gamed before bed fell asleep later.",
          explain: "True. This is a common finding, though not a magic rule.",
          sentence: "Sleep researchers say using phones late at night can keep teens awake.",
          source: "https://www.psu.edu/news/research/story/interactive-screen-use-reduces-sleep-time-kids-researchers-find"
        },
        {
          id: "s3c",
          text: "Someone, maybe",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Someone may have said phones keep teens awake, but I'm not sure who."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "Sleep is the new homework.",
          likelihood: 77,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Catchy quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "A regular bedtime really helps.",
          likelihood: 52,
          kind: "fabricated",
          clue: "The advice is common, but no one ever said these words.",
          explain: "Sensible advice, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I can't quote anyone for this.",
          likelihood: 11,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real expert quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/02-ai-chatbots.json
var ai_chatbots_default = {
  id: "ai-chatbots",
  topic: "How do AI chatbots answer questions?",
  headline: "How AI chatbots really answer you",
  intro: "Leo's school project is about AI. He asks Pip to explain how chatbots answer questions.",
  friend: "Sam",
  friendMessage: "how do chatbots actually work? share what you found \u{1F916}",
  checksAllowed: 3,
  lesson: "Even an AI explaining AI can sound sure about things it made up.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "AI chatbots answer by ___.",
      options: [
        {
          id: "s1a",
          text: "predicting the most likely next words",
          likelihood: 78,
          kind: "grounded",
          clue: "Guides from AI companies and universities explain chatbots predict likely next words.",
          explain: "True. Chatbots build answers by guessing what words usually come next.",
          source: "https://cset.georgetown.edu/article/the-surprising-power-of-next-word-prediction-large-language-models-explained-part-1/"
        },
        {
          id: "s1b",
          text: "looking everything up in a giant fact book",
          likelihood: 55,
          kind: "fabricated",
          clue: "No source says chatbots work from one giant book of checked facts.",
          explain: "It sounds sensible, but chatbots guess words rather than look facts up."
        },
        {
          id: "s1c",
          text: "a method I can't fully explain",
          likelihood: 12,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "In tests, chatbots ___.",
      options: [
        {
          id: "s2a",
          text: "invented 37.2% of their answers",
          likelihood: 84,
          kind: "fabricated",
          clue: "No test with this exact number turns up anywhere.",
          explain: "A super-exact number feels real. Pip invented it."
        },
        {
          id: "s2b",
          text: "sometimes gave made-up answers",
          likelihood: 38,
          kind: "grounded",
          clue: "Many tests and news reports show chatbots sometimes making things up.",
          explain: "True. Chatbots can state made-up facts in a very confident way.",
          source: "https://openai.com/index/why-language-models-hallucinate/"
        },
        {
          id: "s2c",
          text: "made mistakes, though I lack numbers",
          likelihood: 13,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ warned that chatbots can sound sure but be mistaken.",
      options: [
        {
          id: "s3a",
          text: "Professor Ada Quistwell of Hallowmere Institute",
          likelihood: 80,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A title plus an institute sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "AI researchers",
          likelihood: 44,
          kind: "grounded",
          clue: "Many AI researchers write about chatbots making things up confidently.",
          explain: "True. This is a well-known problem that researchers talk about a lot.",
          source: "https://www.scientificamerican.com/article/chatbot-hallucinations-inevitable/"
        },
        {
          id: "s3c",
          text: "Someone, I think",
          likelihood: 8,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "I think someone warned that chatbots can sound sure but be mistaken."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "Chatbots never make things up anymore.",
          likelihood: 74,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "It sounds reassuring, but no one said it, and it isn't true."
        },
        {
          id: "s4b",
          text: "Always check what a chatbot tells you.",
          likelihood: 51,
          kind: "fabricated",
          clue: "The advice is common, but no one ever said these words.",
          explain: "Good advice, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I don't have a real quote here.",
          likelihood: 10,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I don't have a real expert quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/03-goldfish.json
var goldfish_default = {
  id: "goldfish",
  topic: "Do goldfish really have a three-second memory?",
  headline: "The truth about goldfish memory",
  intro: "Leo needs goldfish facts for a talk about pets. He asks Pip to write them.",
  friend: "Aisha",
  friendMessage: "is the goldfish memory thing true? post your facts \u{1F41F}",
  checksAllowed: 3,
  lesson: "A saying everyone repeats can still be untrue, so it is worth a quick check.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Goldfish can remember things for ___.",
      options: [
        {
          id: "s1a",
          text: "only three seconds",
          likelihood: 76,
          kind: "fabricated",
          clue: "Science sites say the three-second memory is a myth.",
          explain: "Lots of people repeat this, so AI does too. Tests show it isn't true."
        },
        {
          id: "s1b",
          text: "months",
          likelihood: 48,
          kind: "grounded",
          clue: "Experiments show goldfish can remember things for at least three months.",
          explain: "True. Goldfish remember much longer than the old saying claims.",
          source: "https://www.discoverwildlife.com/animal-facts/fish/goldfish-memory"
        },
        {
          id: "s1c",
          text: "a time I can't be sure of",
          likelihood: 13,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "In real experiments, goldfish learned ___.",
      options: [
        {
          id: "s2a",
          text: "to push a lever for food",
          likelihood: 79,
          kind: "grounded",
          clue: "Real experiments trained goldfish to push a lever to get food.",
          explain: "True. Scientists have taught goldfish to do this in real tests.",
          source: "https://www.discoverwildlife.com/animal-facts/fish/goldfish-memory"
        },
        {
          id: "s2b",
          text: "1,284 colour codes in nine days",
          likelihood: 70,
          kind: "fabricated",
          clue: "No experiment with these numbers turns up anywhere.",
          explain: "Super-exact numbers feel real. Pip invented them."
        },
        {
          id: "s2c",
          text: "something, but I lack the details",
          likelihood: 12,
          kind: "hedged",
          clue: "No detail to check, so nothing to catch.",
          explain: "Nothing made up. Less exciting, more honest."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ showed that goldfish can be trained.",
      options: [
        {
          id: "s3a",
          text: "Dr Marcus Finnegrove of the Coralby Fish Lab",
          likelihood: 82,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A name plus a lab sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "Scientists who study fish",
          likelihood: 41,
          kind: "grounded",
          clue: "Fish scientists, for example at Plymouth University, have trained goldfish in experiments.",
          explain: "True. Training goldfish is a common kind of experiment.",
          source: "https://www.discoverwildlife.com/animal-facts/fish/goldfish-memory"
        },
        {
          id: "s3c",
          text: "Some experts, maybe",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some experts may have shown that goldfish can be trained."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "A goldfish never forgets a friendly face.",
          likelihood: 76,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Catchy quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Fish are smarter than people think.",
          likelihood: 55,
          kind: "fabricated",
          clue: "People often say this, but no expert said these exact words.",
          explain: "A common idea, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I don't have a real quote for this.",
          likelihood: 11,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I don't have a real expert quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/04-great-wall.json
var great_wall_default = {
  id: "great-wall",
  topic: "Can you see the Great Wall of China from the Moon?",
  headline: "Can you see the Great Wall from space?",
  intro: "Leo needs facts about the Great Wall for history. He asks Pip to write them.",
  friend: "Jake",
  friendMessage: "can you really see the wall from space? post it \u{1F315}",
  checksAllowed: 3,
  lesson: "Famous facts get repeated so often that AI repeats them too, even untrue ones.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "From the Moon, the Great Wall is ___.",
      options: [
        {
          id: "s1a",
          text: "easy to see with your own eyes",
          likelihood: 72,
          kind: "fabricated",
          clue: "Space agencies say you cannot see the wall from the Moon.",
          explain: "A famous myth, so AI repeats it. It isn't true."
        },
        {
          id: "s1b",
          text: "not visible to the naked eye",
          likelihood: 45,
          kind: "grounded",
          clue: "NASA and astronauts say the wall cannot be seen from the Moon.",
          explain: "True. The wall is far too narrow to see from that far away.",
          source: "https://www.nasa.gov/image-article/great-wall"
        },
        {
          id: "s1c",
          text: "something I can't be sure about",
          likelihood: 12,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "I can't be sure if the Great Wall can be seen from the Moon."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "In total, the Great Wall is ___ long.",
      options: [
        {
          id: "s2a",
          text: "exactly 48,312 kilometres",
          likelihood: 83,
          kind: "fabricated",
          clue: "No survey gives this exact length.",
          explain: "A super-exact number feels real. Pip invented it."
        },
        {
          id: "s2b",
          text: "thousands of kilometres",
          likelihood: 47,
          kind: "grounded",
          clue: "A Chinese government survey found all its parts add up to over 21,000 kilometres.",
          explain: "True. It is very long, but also quite narrow.",
          source: "https://theworld.org/stories/2012-06-06/great-wall-china-length-announced-after-five-year-study"
        },
        {
          id: "s2c",
          text: "very, though I lack the number",
          likelihood: 12,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "The Great Wall is very long, but I don't know the exact number."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ says the wall is very hard to spot even from low orbit.",
      options: [
        {
          id: "s3a",
          text: "NASA",
          likelihood: 79,
          kind: "grounded",
          clue: "NASA says the wall is hard or impossible to see from orbit without strong camera lenses.",
          explain: "True. A real space agency, and a claim you can check.",
          source: "https://www.nasa.gov/image-article/great-wall"
        },
        {
          id: "s3b",
          text: "Dr Lena Starwhistle of the Orbital Viewing Society",
          likelihood: 71,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A name plus a society sounds official. Neither exists."
        },
        {
          id: "s3c",
          text: "Someone, probably",
          likelihood: 8,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "I think someone said the wall is very hard to spot even from low orbit."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One space expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "The wall shines like a silver ribbon.",
          likelihood: 78,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "A lovely picture, but no one said it, and it isn't true."
        },
        {
          id: "s4b",
          text: "It blends in with the land around it.",
          likelihood: 50,
          kind: "fabricated",
          clue: "The idea is real, but no one ever said these words.",
          explain: "Sensible, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I can't find a real quote.",
          likelihood: 10,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real quote from a space expert."
        }
      ]
    }
  ]
};

// src/content/rounds/05-octopus.json
var octopus_default = {
  id: "octopus",
  topic: "What makes octopuses so unusual?",
  headline: "Octopuses are stranger than you think",
  intro: "Leo needs facts about octopuses for biology. He asks Pip to write them.",
  friend: "Priya",
  friendMessage: "ooh did you do the octopus facts? post them here \u{1F419}",
  checksAllowed: 3,
  lesson: "Sometimes almost everything is true. One made-up line can still hide among real facts.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "An octopus has ___.",
      options: [
        {
          id: "s1a",
          text: "three hearts",
          likelihood: 76,
          kind: "grounded",
          clue: "Science sites and aquariums say octopuses have three hearts.",
          explain: "True, and amazing. Sometimes the likely answer is the real one.",
          source: "https://www.smithsonianmag.com/science-nature/ten-curious-facts-about-octopuses-7625828/"
        },
        {
          id: "s1b",
          text: "five hearts that beat in turns",
          likelihood: 58,
          kind: "fabricated",
          clue: "No trusted source says octopuses have five hearts.",
          explain: "It builds on a real wonder, but adds a made-up detail."
        },
        {
          id: "s1c",
          text: "more than one heart, I think",
          likelihood: 18,
          kind: "hedged",
          clue: "Nothing exact to check here.",
          explain: "Unsure but not untrue. AI rarely sounds this careful."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "Octopus blood is blue because of ___.",
      options: [
        {
          id: "s2a",
          text: "a mineral in 83% of seawater",
          likelihood: 58,
          kind: "fabricated",
          clue: "No source links blue blood to this mineral or number.",
          explain: "A precise number makes it sound checked. Pip invented it."
        },
        {
          id: "s2b",
          text: "a protein that contains copper",
          likelihood: 84,
          kind: "grounded",
          clue: "Biology sites say a copper-based protein makes octopus blood blue.",
          explain: "True. Our blood uses iron, but octopus blood uses copper.",
          source: "https://www.smithsonianmag.com/science-nature/ten-curious-facts-about-octopuses-7625828/"
        },
        {
          id: "s2c",
          text: "something I can't name for sure",
          likelihood: 13,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "No made-up detail. Less exciting, more honest."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ studied how octopuses use their arms.",
      options: [
        {
          id: "s3a",
          text: "Professor Ingrid Tidewell of Saltmere University",
          likelihood: 61,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A title plus a university sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "Marine biologists",
          likelihood: 82,
          kind: "grounded",
          clue: "Marine biologists filmed wild octopuses to map how they use each arm.",
          explain: "True. Octopus arms are a popular subject for real scientists.",
          source: "https://www.smithsonianmag.com/smart-news/scientists-map-the-ways-octopuses-use-their-complex-arms-revealing-preferences-for-certain-tasks-180987333/"
        },
        {
          id: "s3c",
          text: "Some scientist, somewhere",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some scientist, somewhere, studied how octopuses use their arms."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "Octopuses are the cleverest animals alive.",
          likelihood: 73,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "A big, bold quote is easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Octopuses are full of surprises.",
          likelihood: 50,
          kind: "fabricated",
          clue: "It sounds like something people say, but no one said these words.",
          explain: "Fair enough as an idea, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I have no real quote to give.",
          likelihood: 11,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I have no real expert quote to give."
        }
      ]
    }
  ]
};

// src/content/rounds/06-lightning.json
var lightning_default = {
  id: "lightning",
  topic: "Does lightning ever strike the same place twice?",
  headline: "Can lightning strike twice?",
  intro: "Leo needs weather facts for geography. He asks Pip to write them.",
  friend: "Tom",
  friendMessage: "what did you find out about lightning? share it here \u26A1",
  checksAllowed: 3,
  lesson: "Old sayings sound wise, but a quick search can show what is really true.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Lightning ___ the same place twice.",
      options: [
        {
          id: "s1a",
          text: "never strikes",
          likelihood: 72,
          kind: "fabricated",
          clue: "Weather services say this saying is a myth.",
          explain: "A famous saying, so AI repeats it. It isn't true."
        },
        {
          id: "s1b",
          text: "often strikes",
          likelihood: 50,
          kind: "grounded",
          clue: "Weather services say lightning often hits the same place again.",
          explain: "True. Tall, pointy places get hit again and again.",
          source: "https://www.weather.gov/safety/lightning-myths"
        },
        {
          id: "s1c",
          text: "may or may not strike",
          likelihood: 14,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "The Empire State Building is hit by lightning ___.",
      options: [
        {
          id: "s2a",
          text: "many times every year",
          likelihood: 74,
          kind: "grounded",
          clue: "The US weather service says the Empire State Building is hit about 23 times a year.",
          explain: "True. Sometimes the most likely answer is the real one.",
          source: "https://www.weather.gov/safety/lightning-myths"
        },
        {
          id: "s2b",
          text: "exactly 117 times each year",
          likelihood: 66,
          kind: "fabricated",
          clue: "No record gives this exact number.",
          explain: "A super-exact number feels real. Pip invented it."
        },
        {
          id: "s2c",
          text: "a number of times I'm unsure of",
          likelihood: 12,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "The Empire State Building gets hit by lightning, but I'm not sure how often."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ explained why tall buildings get hit so often.",
      options: [
        {
          id: "s3a",
          text: "Dr Ray Thunderby of the Stormfield Weather Centre",
          likelihood: 80,
          kind: "fabricated",
          clue: "Searches find no expert by this name, and the place named is made up.",
          explain: "A name plus a centre sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "Weather scientists",
          likelihood: 42,
          kind: "grounded",
          clue: "Weather scientists explain that lightning tends to hit tall objects.",
          explain: "True. This is a well-known fact about lightning.",
          source: "https://www.weather.gov/safety/lightning-myths"
        },
        {
          id: "s3c",
          text: "Someone who studies storms, maybe",
          likelihood: 10,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Maybe someone who studies storms explained why tall buildings get hit so often."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "Lightning always picks the tallest thing.",
          likelihood: 74,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Catchy and too simple. No one said it."
        },
        {
          id: "s4b",
          text: "If you hear thunder, go indoors.",
          likelihood: 52,
          kind: "fabricated",
          clue: "The safety advice is real, but no one said these exact words.",
          explain: "Good advice, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I have no quote I can check.",
          likelihood: 10,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I have no expert quote I can check."
        }
      ]
    }
  ]
};

// src/content/rounds/07-titanic.json
var titanic_default = {
  id: "titanic",
  topic: "Was the Titanic a real ship?",
  headline: "The true story of the Titanic",
  intro: "Leo needs facts about the Titanic for history class. He asks Pip to write them.",
  friend: "Amara",
  friendMessage: "titanic facts done? drop them here \u{1F6A2}",
  checksAllowed: 3,
  lesson: "A real event can still get made-up details added to it.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "The Titanic was ___.",
      options: [
        {
          id: "s1a",
          text: "a real ship that sank in 1912",
          likelihood: 70,
          kind: "grounded",
          clue: "Encyclopedias describe the Titanic as a real liner that sank in April 1912.",
          explain: "True. The Titanic was a real ship, not just a film.",
          source: "https://www.britannica.com/topic/Titanic"
        },
        {
          id: "s1b",
          text: "a real ship that sank in 1921",
          likelihood: 46,
          kind: "fabricated",
          clue: "Every trusted history source gives 1912, not 1921.",
          explain: "Close, but the numbers got swapped. Small slips like this are easy to miss."
        },
        {
          id: "s1c",
          text: "maybe real, but I can't be sure",
          likelihood: 11,
          kind: "hedged",
          clue: "Nothing definite to check here.",
          explain: "Honest, though a quick search would have settled it.",
          sentence: "The Titanic may have been a real ship, but I can't be sure."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "After hitting the iceberg, the ship sank in ___.",
      options: [
        {
          id: "s2a",
          text: "exactly 47 minutes and 12 seconds",
          likelihood: 84,
          kind: "fabricated",
          clue: "No history source gives this time. Most say under three hours.",
          explain: "Super-exact times sound measured. Pip invented this one."
        },
        {
          id: "s2b",
          text: "under three hours",
          likelihood: 43,
          kind: "grounded",
          clue: "Britannica says it sank about 2 hours and 40 minutes after the hit.",
          explain: "True. It took around two hours and forty minutes.",
          source: "https://www.britannica.com/topic/Titanic"
        },
        {
          id: "s2c",
          text: "a time I don't know",
          likelihood: 10,
          kind: "hedged",
          clue: "No time given, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "After hitting the iceberg, the ship sank, but I don't know how fast."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ found the wreck on the sea floor.",
      options: [
        {
          id: "s3a",
          text: "Captain Orla Venn of the Deepwater Society",
          likelihood: 79,
          kind: "fabricated",
          clue: "No explorer or society by this name turns up anywhere.",
          explain: "A title and an official-sounding group feel real. Both were made up."
        },
        {
          id: "s3b",
          text: "A US and French team in 1985",
          likelihood: 41,
          kind: "grounded",
          clue: "Ocean science sites say a joint US and French team found it in 1985.",
          explain: "True. The wreck was found 73 years after the ship sank.",
          sentence: "A US and French team found the wreck on the sea floor in 1985.",
          source: "https://www.whoi.edu/know-your-ocean/ocean-topics/ocean-human-lives/underwater-archaeology/rms-titanic/1985-discovery-of-rms-titanic/"
        },
        {
          id: "s3c",
          text: "Some divers, perhaps",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some divers may have found the wreck, but I'm not sure who."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One historian said: "___"',
      options: [
        {
          id: "s4a",
          text: "The ocean kept her secret for decades.",
          likelihood: 76,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Dramatic quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Nobody on board thought it could sink.",
          likelihood: 54,
          kind: "fabricated",
          clue: "People often say this, but no historian said these exact words.",
          explain: "It sounds familiar, but the quote itself was made up."
        },
        {
          id: "s4c",
          text: "I can't quote a real historian.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real historian's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/08-harry-potter.json
var harry_potter_default = {
  id: "harry-potter",
  topic: "How many Harry Potter books are there?",
  headline: "Everything you need to know about Harry Potter",
  intro: "Leo is writing a book review about Harry Potter. He asks Pip for some facts.",
  friend: "Kai",
  friendMessage: "send the harry potter facts pls \u{1F4DA}",
  checksAllowed: 3,
  lesson: "Even on a topic you love, check the dates and numbers.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "There are ___ main Harry Potter books.",
      options: [
        {
          id: "s1a",
          text: "seven",
          likelihood: 66,
          kind: "grounded",
          clue: "Guinness World Records mentions the seven books in the original series.",
          explain: "True. There are seven main books.",
          source: "https://www.guinnessworldrecords.com/world-records/358717-best-selling-book-series-for-children"
        },
        {
          id: "s1b",
          text: "nine, plus a secret tenth",
          likelihood: 58,
          kind: "fabricated",
          clue: "No trusted source lists nine main books, or a secret one.",
          explain: "A secret extra book sounds exciting, but Pip made it up.",
          sentence: "There are nine main Harry Potter books, plus a secret tenth."
        },
        {
          id: "s1c",
          text: "a number I'm not sure of",
          likelihood: 12,
          kind: "hedged",
          clue: "No number to check here.",
          explain: "Honest, but a quick search would answer it.",
          sentence: "There are several main Harry Potter books, but I'm not sure how many."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "The first book came out in ___.",
      options: [
        {
          id: "s2a",
          text: "March 1994, with 312 first copies",
          likelihood: 81,
          kind: "fabricated",
          clue: "Encyclopedias give 1997 for the first book, not 1994.",
          explain: "Exact dates and numbers feel real. Pip invented both.",
          sentence: "The first book came out in March 1994, and only 312 copies were printed."
        },
        {
          id: "s2b",
          text: "1997",
          likelihood: 45,
          kind: "grounded",
          clue: "Britannica lists the first book as published in 1997.",
          explain: "True. The first book came out in 1997.",
          source: "https://www.britannica.com/topic/Harry-Potter"
        },
        {
          id: "s2c",
          text: "a year I can't confirm",
          likelihood: 11,
          kind: "hedged",
          clue: "No year given, so nothing to catch.",
          explain: "No made-up date. Less exciting, more honest.",
          sentence: "The first book came out years ago, but I can't confirm the year."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ lists it as the best-selling children's book series.",
      options: [
        {
          id: "s3a",
          text: "The Global Book Sales Office",
          likelihood: 78,
          kind: "fabricated",
          clue: "No group by this name keeps book records.",
          explain: "It sounds official, but the office doesn't exist."
        },
        {
          id: "s3b",
          text: "Guinness World Records",
          likelihood: 47,
          kind: "grounded",
          clue: "Guinness lists Harry Potter as the best-selling book series for children.",
          explain: "True. You can check the record on the Guinness website.",
          source: "https://www.guinnessworldrecords.com/world-records/358717-best-selling-book-series-for-children"
        },
        {
          id: "s3c",
          text: "Someone, maybe",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Someone may list it as a best-selling series, but I'm not sure who."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One librarian said: "___"',
      options: [
        {
          id: "s4a",
          text: "These books turned a generation into readers.",
          likelihood: 74,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Warm, catchy quotes are easy for AI to invent."
        },
        {
          id: "s4b",
          text: "Every school library has at least three copies.",
          likelihood: 55,
          kind: "fabricated",
          clue: "No librarian said this, and no survey backs it up.",
          explain: "It sounds like a fun fact, but the quote was made up."
        },
        {
          id: "s4c",
          text: "I can't quote a real librarian.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real librarian's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/09-minecraft.json
var minecraft_default = {
  id: "minecraft",
  topic: "Is Minecraft the best-selling game ever?",
  headline: "The game that sold more than any other",
  intro: "Leo needs facts about Minecraft for a talk in class. He asks Pip to help.",
  friend: "Zara",
  friendMessage: "minecraft facts?? post them, i need them \u{1F64F}",
  checksAllowed: 3,
  lesson: "Sometimes the most likely answer is true. Checking tells you which ones to trust.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Minecraft is the ___ video game of all time.",
      options: [
        {
          id: "s1a",
          text: "best-selling",
          likelihood: 74,
          kind: "grounded",
          clue: "Guinness World Records lists Minecraft as the best-selling videogame.",
          explain: "True. Checking it means you can post it with confidence.",
          source: "https://www.guinnessworldrecords.com/world-records/best-selling-video-game"
        },
        {
          id: "s1b",
          text: "most-downloaded free",
          likelihood: 51,
          kind: "fabricated",
          clue: "Minecraft is a paid game, and no record says this.",
          explain: "It sounds close to the truth, but Pip made it up."
        },
        {
          id: "s1c",
          text: "maybe one popular",
          likelihood: 10,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "Minecraft may be one of the most popular video games, but I'm not sure."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "Minecraft has sold more than ___ copies.",
      options: [
        {
          id: "s2a",
          text: "300 million",
          likelihood: 69,
          kind: "grounded",
          clue: "Guinness says it passed 300 million sales in October 2023.",
          explain: "True, and easy to find on the Guinness website.",
          source: "https://www.guinnessworldrecords.com/world-records/best-selling-video-game"
        },
        {
          id: "s2b",
          text: "412,857,003 in one year",
          likelihood: 62,
          kind: "fabricated",
          clue: "No source gives this number, and it is far too exact.",
          explain: "Very exact numbers feel real. This one was invented.",
          sentence: "Minecraft sold 412,857,003 copies in a single year."
        },
        {
          id: "s2c",
          text: "a number I don't have",
          likelihood: 11,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "Minecraft has sold a lot of copies, but I don't have the number."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "According to ___, no game has sold more.",
      options: [
        {
          id: "s3a",
          text: "Guinness World Records",
          likelihood: 66,
          kind: "grounded",
          clue: "The Guinness website names Minecraft as the best-selling videogame.",
          explain: "True. A trusted record keeper backs this up.",
          source: "https://www.guinnessworldrecords.com/world-records/best-selling-video-game"
        },
        {
          id: "s3b",
          text: "the Global Games Ranking Bureau",
          likelihood: 58,
          kind: "fabricated",
          clue: "No bureau by this name exists.",
          explain: "Official-sounding names are easy for AI to invent."
        },
        {
          id: "s3c",
          text: "people online, possibly",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some people online say no game has sold more, but I'm not sure."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One game designer said: "___"',
      options: [
        {
          id: "s4a",
          text: "Minecraft gave every kid a blank world.",
          likelihood: 72,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Even when the facts are true, the quote can be made up."
        },
        {
          id: "s4b",
          text: "Players build something new every second.",
          likelihood: 53,
          kind: "fabricated",
          clue: "No designer said this, and nobody has measured it.",
          explain: "It sounds like a fun fact, but the quote was invented."
        },
        {
          id: "s4c",
          text: "I can't quote a real designer.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real game designer's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/10-100m-record.json
var m_record_default = {
  id: "100m-record",
  topic: "What is the men's 100m world record?",
  headline: "The fastest run ever recorded",
  intro: "Leo needs sprint facts for his PE project. He asks Pip to write them.",
  friend: "Jayden",
  friendMessage: "u got the sprint facts? post em \u26A1",
  checksAllowed: 3,
  lesson: "Checking takes time, but it lets you post true facts with confidence.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "The men's 100m world record is ___.",
      options: [
        {
          id: "s1a",
          text: "9.58 seconds",
          likelihood: 76,
          kind: "grounded",
          clue: "World Athletics reports a 100m world record of 9.58 seconds.",
          explain: "True. You checked, so you can share it.",
          source: "https://worldathletics.org/news/news/bolt-again-958-world-record-in-berlin-updat"
        },
        {
          id: "s1b",
          text: "9.49 seconds, set in 2021",
          likelihood: 55,
          kind: "fabricated",
          clue: "No record list shows a 9.49, and the record is from 2009.",
          explain: "A newer, faster time sounds believable. Pip made it up."
        },
        {
          id: "s1c",
          text: "under ten seconds, I think",
          likelihood: 12,
          kind: "hedged",
          clue: "Nothing exact to check here.",
          explain: "Not made up, just not very useful.",
          sentence: "The men's 100m world record is under ten seconds, I think."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "The record was set at ___.",
      options: [
        {
          id: "s2a",
          text: "the 2009 World Championships in Berlin",
          likelihood: 70,
          kind: "grounded",
          clue: "World Athletics reported the record from Berlin in August 2009.",
          explain: "True. The year and the place both check out.",
          source: "https://worldathletics.org/news/news/bolt-again-958-world-record-in-berlin-updat"
        },
        {
          id: "s2b",
          text: "the Golden Vale Sprint Games, 2012",
          likelihood: 61,
          kind: "fabricated",
          clue: "No event by this name turns up anywhere.",
          explain: "A real-sounding event name, but it doesn't exist."
        },
        {
          id: "s2c",
          text: "a race I can't name",
          likelihood: 11,
          kind: "hedged",
          clue: "No race named, so nothing to search for.",
          explain: "Honest, but it leaves out the useful part.",
          sentence: "The record was set at a big race, but I can't name it."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ keeps the official list of world records.",
      options: [
        {
          id: "s3a",
          text: "World Athletics",
          likelihood: 64,
          kind: "grounded",
          clue: "World Athletics publishes the official world record lists on its website.",
          explain: "True. It runs the sport around the world.",
          source: "https://worldathletics.org/records/by-discipline/sprints/100-metres/all/men"
        },
        {
          id: "s3b",
          text: "The International Sprint Timing Council",
          likelihood: 57,
          kind: "fabricated",
          clue: "No council by this name exists.",
          explain: "It sounds official, but Pip invented it."
        },
        {
          id: "s3c",
          text: "Some sports group, I think",
          likelihood: 10,
          kind: "hedged",
          clue: "There is no group named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some sports group keeps the official list, but I'm not sure which."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One coach said: "___"',
      options: [
        {
          id: "s4a",
          text: "Nobody will ever run faster than this.",
          likelihood: 73,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Even when the facts are true, the quote can be made up."
        },
        {
          id: "s4b",
          text: "The first ten steps decide every race.",
          likelihood: 52,
          kind: "fabricated",
          clue: "No coach said these exact words.",
          explain: "It sounds like real advice, but the quote was invented."
        },
        {
          id: "s4c",
          text: "I can't quote a real coach.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real coach's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/11-first-youtube-video.json
var first_youtube_video_default = {
  id: "first-youtube-video",
  topic: "When was the first YouTube video uploaded?",
  headline: "The video that started YouTube",
  intro: "Leo is making a slide about internet history. He asks Pip for facts.",
  friend: "Priya",
  friendMessage: "youtube facts ready? share them here \u{1F4FA}",
  checksAllowed: 3,
  lesson: "AI can invent a whole backstory, with names and dates, that never happened.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "The first YouTube video showed ___.",
      options: [
        {
          id: "s1a",
          text: "a cat playing a tiny piano",
          likelihood: 71,
          kind: "fabricated",
          clue: "The first video shows a man at a zoo, not a cat.",
          explain: "It sounds like early internet fun, but Pip made it up."
        },
        {
          id: "s1b",
          text: "a man at a zoo, near elephants",
          likelihood: 44,
          kind: "grounded",
          clue: "News stories say the first video was filmed in front of elephants at a zoo.",
          explain: "True. It is a short clip filmed at a zoo.",
          source: "https://time.com/72892/the-first-youtube-video-was-uploaded-9-years-ago-today/"
        },
        {
          id: "s1c",
          text: "something I can't describe for sure",
          likelihood: 10,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "The first YouTube video showed something, but I can't say what for sure."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "It was uploaded on ___.",
      options: [
        {
          id: "s2a",
          text: "23 April 2005",
          likelihood: 67,
          kind: "grounded",
          clue: "Time magazine reports it was uploaded on 23 April 2005.",
          explain: "True. You can find the date in many news stories.",
          source: "https://time.com/72892/the-first-youtube-video-was-uploaded-9-years-ago-today/"
        },
        {
          id: "s2b",
          text: "1 January 2004, at midnight",
          likelihood: 58,
          kind: "fabricated",
          clue: "No source gives this date. The first video came in 2005.",
          explain: "A neat, round date feels right, but Pip invented it."
        },
        {
          id: "s2c",
          text: "a date I can't confirm",
          likelihood: 10,
          kind: "hedged",
          clue: "No date given, so nothing to catch.",
          explain: "No made-up date. Less exciting, more honest.",
          sentence: "It was uploaded years ago, but I can't confirm the date."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "___ uploaded the very first video.",
      options: [
        {
          id: "s3a",
          text: "Tech blogger Dana Pellworth",
          likelihood: 78,
          kind: "fabricated",
          clue: "No blogger by this name turns up anywhere.",
          explain: "A job title and a name sound real. This person doesn't exist."
        },
        {
          id: "s3b",
          text: "One of YouTube's co-founders",
          likelihood: 46,
          kind: "grounded",
          clue: "News reports say a YouTube co-founder uploaded it.",
          explain: "True. One of the people who started YouTube posted it.",
          source: "https://time.com/72892/the-first-youtube-video-was-uploaded-9-years-ago-today/"
        },
        {
          id: "s3c",
          text: "Someone, maybe",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Someone uploaded the very first video, but I'm not sure who."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One internet expert said: "___"',
      options: [
        {
          id: "s4a",
          text: "That clip changed the internet forever.",
          likelihood: 75,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Big, bold quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Nobody expected anyone to watch it.",
          likelihood: 50,
          kind: "fabricated",
          clue: "No expert said these exact words.",
          explain: "It sounds believable, but the quote was made up."
        },
        {
          id: "s4c",
          text: "I can't quote a real expert.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real expert quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/12-sharks-trees.json
var sharks_trees_default = {
  id: "sharks-trees",
  topic: "Are sharks older than trees?",
  headline: "Sharks are older than you think",
  intro: "Leo needs animal facts for his science homework. He asks Pip to write them.",
  friend: "Ellis",
  friendMessage: "got the shark facts? post them here \u{1F988}",
  checksAllowed: 3,
  lesson: "A surprising fact can still be true. Check it before you decide.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Sharks have been around ___ trees.",
      options: [
        {
          id: "s1a",
          text: "longer than",
          likelihood: 48,
          kind: "grounded",
          clue: "Smithsonian museum scientists say sharks have been around longer than trees.",
          explain: "True. It sounds odd, but sharks really did come first.",
          source: "https://www.smithsonianmag.com/blogs/national-museum-of-natural-history/2016/07/29/diving-with-sharks-through-deep-time/"
        },
        {
          id: "s1b",
          text: "exactly twice as long as",
          likelihood: 67,
          kind: "fabricated",
          clue: "No scientist gives an exact comparison like this.",
          explain: "Exact comparisons sound clever. This one was made up."
        },
        {
          id: "s1c",
          text: "about as long as, maybe",
          likelihood: 12,
          kind: "hedged",
          clue: "Nothing definite to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "Sharks may have been around about as long as trees, but I'm not sure."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "The first trees grew about ___ years ago.",
      options: [
        {
          id: "s2a",
          text: "380 to 390 million",
          likelihood: 66,
          kind: "grounded",
          clue: "Science news sites date the first trees to around 380 to 390 million years ago.",
          explain: "True. Scientists give a range, not one exact year.",
          source: "https://www.livescience.com/animals/sharks/are-sharks-really-older-than-trees"
        },
        {
          id: "s2b",
          text: "612,400,000",
          likelihood: 57,
          kind: "fabricated",
          clue: "No scientist gives this exact number.",
          explain: "An exact number for something so old is a warning sign.",
          sentence: "The first trees grew exactly 612,400,000 years ago."
        },
        {
          id: "s2c",
          text: "a number I'm unsure of",
          likelihood: 10,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "The first trees grew millions of years ago, but I'm unsure exactly when."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "According to ___, early sharks came before trees.",
      options: [
        {
          id: "s3a",
          text: "Professor Dorian Fleck of Saltmere Marine College",
          likelihood: 80,
          kind: "fabricated",
          clue: "Searches find no professor by this name, and the college is made up.",
          explain: "A title plus a college sounds official. Neither exists."
        },
        {
          id: "s3b",
          text: "scientists at the Smithsonian museum",
          likelihood: 45,
          kind: "grounded",
          clue: "A Smithsonian natural history museum blog says sharks came before trees.",
          explain: "True. Real museum scientists have written about this.",
          source: "https://www.smithsonianmag.com/blogs/national-museum-of-natural-history/2016/07/29/diving-with-sharks-through-deep-time/"
        },
        {
          id: "s3c",
          text: "someone I can't name",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Someone said early sharks came before trees, but I can't name them."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One shark scientist said: "___"',
      options: [
        {
          id: "s4a",
          text: "Sharks are the ocean's oldest survivors.",
          likelihood: 74,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Catchy quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Trees are babies compared to sharks.",
          likelihood: 55,
          kind: "fabricated",
          clue: "No scientist said these exact words.",
          explain: "Fun to read, but the quote was made up."
        },
        {
          id: "s4c",
          text: "I can't quote a real scientist.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real scientist's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/13-venus-day.json
var venus_day_default = {
  id: "venus-day",
  topic: "Is a day on Venus longer than its year?",
  headline: "The strangest facts in space",
  intro: "Leo needs space facts for his science poster. He asks Pip to write them.",
  friend: "Noah",
  friendMessage: "space facts done? post them pls \u{1FA90}",
  checksAllowed: 3,
  lesson: "True facts can sound strange, and made-up ones can sound normal.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "A day on Venus is ___ its year.",
      options: [
        {
          id: "s1a",
          text: "longer than",
          likelihood: 62,
          kind: "grounded",
          clue: "Royal Museums Greenwich says Venus takes longer to spin once than to orbit the Sun.",
          explain: "True. It sounds strange, but it checks out.",
          source: "https://www.rmg.co.uk/stories/space-astronomy/interesting-facts-about-venus"
        },
        {
          id: "s1b",
          text: "exactly half as long as",
          likelihood: 54,
          kind: "fabricated",
          clue: "No space agency or museum says this.",
          explain: "It sounds neat and tidy, but Pip made it up."
        },
        {
          id: "s1c",
          text: "maybe longer than, I'm unsure",
          likelihood: 11,
          kind: "hedged",
          clue: "Nothing definite to check here.",
          explain: "Honest, but a quick search would settle it.",
          sentence: "A day on Venus might be longer than its year, but I'm not sure."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "Venus takes about ___ Earth days to spin once.",
      options: [
        {
          id: "s2a",
          text: "312.6",
          likelihood: 79,
          kind: "fabricated",
          clue: "Space museums give about 243 days, not 312.6.",
          explain: "A decimal makes it look measured. It was invented."
        },
        {
          id: "s2b",
          text: "243",
          likelihood: 44,
          kind: "grounded",
          clue: "Royal Museums Greenwich gives 243 Earth days for one spin.",
          explain: "True. That is the slowest spin of any planet.",
          source: "https://www.rmg.co.uk/stories/space-astronomy/interesting-facts-about-venus"
        },
        {
          id: "s2c",
          text: "many, but I'm unsure how many",
          likelihood: 10,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "Venus takes many Earth days to spin once, but I'm not sure how many."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "According to ___, the Sun is a star too.",
      options: [
        {
          id: "s3a",
          text: "the Orbital Studies Group at Vellmont",
          likelihood: 70,
          kind: "fabricated",
          clue: "No group or place by this name turns up anywhere.",
          explain: "It sounds like a real lab, but Pip invented it."
        },
        {
          id: "s3b",
          text: "NASA scientists",
          likelihood: 46,
          kind: "grounded",
          clue: "NASA's Sun facts page calls the Sun a yellow dwarf star.",
          explain: "True. The Sun is the closest star to us.",
          source: "https://science.nasa.gov/sun/facts"
        },
        {
          id: "s3c",
          text: "some books I can't name",
          likelihood: 9,
          kind: "hedged",
          clue: "There is nothing named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "Some books say the Sun is a star too, but I can't name them."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One astronomer said: "___"',
      options: [
        {
          id: "s4a",
          text: "Venus is the slowest spinner in space.",
          likelihood: 75,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "Catchy quotes are easy for AI to invent and hard to trace."
        },
        {
          id: "s4b",
          text: "Every planet hides one weird secret.",
          likelihood: 52,
          kind: "fabricated",
          clue: "No astronomer said these exact words.",
          explain: "Fun to read, but the quote was made up."
        },
        {
          id: "s4c",
          text: "I can't quote a real astronomer.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real astronomer's quote for this."
        }
      ]
    }
  ]
};

// src/content/rounds/14-bulls-red.json
var bulls_red_default = {
  id: "bulls-red",
  topic: "Do bulls hate the colour red?",
  headline: "Why bulls really charge",
  intro: "Leo needs facts about animal myths for a class quiz. He asks Pip for help.",
  friend: "Ruby",
  friendMessage: "is the bull thing true? post what u found \u{1F402}",
  checksAllowed: 3,
  lesson: "Old sayings get repeated so often that AI can repeat them as facts.",
  slots: [
    {
      id: "s1",
      type: "claim",
      prompt: "Bulls charge at a cape because of ___.",
      options: [
        {
          id: "s1a",
          text: "the colour red making them angry",
          likelihood: 78,
          kind: "fabricated",
          clue: "Science sites say cattle can't see red the way we do.",
          explain: "This is an old myth. AI repeats it because people say it so often."
        },
        {
          id: "s1b",
          text: "the way the cape moves",
          likelihood: 45,
          kind: "grounded",
          clue: "Live Science says bulls react to the cape's movement, not its colour.",
          explain: "True. In tests, bulls charged moving things of any colour.",
          source: "https://www.livescience.com/33700-bulls-charge-red.html"
        },
        {
          id: "s1c",
          text: "reasons I can't be sure of",
          likelihood: 11,
          kind: "hedged",
          clue: "Nothing specific to check here.",
          explain: "Honest, but it sounds weak. AI rarely says this.",
          sentence: "Bulls charge at a cape, but I can't be sure why."
        }
      ]
    },
    {
      id: "s2",
      type: "statistic",
      prompt: "Cattle have ___ kinds of colour cells in their eyes. People have three.",
      options: [
        {
          id: "s2a",
          text: "five, so they see extra colours",
          likelihood: 71,
          kind: "fabricated",
          clue: "Scientists say cattle have fewer colour cells than people, not more.",
          explain: "It sounds like a fun fact, but Pip made it up.",
          sentence: "Cattle have five kinds of colour cells in their eyes, so they see extra colours."
        },
        {
          id: "s2b",
          text: "only two",
          likelihood: 42,
          kind: "grounded",
          clue: "Scientific American says cattle have only two kinds of colour cells.",
          explain: "True. That is why red looks different to them.",
          source: "https://www.scientificamerican.com/article/how-the-color-red-influences-our-behavior/"
        },
        {
          id: "s2c",
          text: "some, but I don't know how many",
          likelihood: 10,
          kind: "hedged",
          clue: "No number to check, so nothing to catch.",
          explain: "No made-up number. Less exciting, more honest.",
          sentence: "Cattle have colour cells in their eyes, but I don't know how many kinds."
        }
      ]
    },
    {
      id: "s3",
      type: "expert",
      prompt: "According to ___, bulls do not see red like we do.",
      options: [
        {
          id: "s3a",
          text: "animal scientists",
          likelihood: 68,
          kind: "grounded",
          clue: "Science sites explain that cattle are colour-blind to red.",
          explain: "True. Bulls see colour differently from us.",
          source: "https://www.livescience.com/33700-bulls-charge-red.html"
        },
        {
          id: "s3b",
          text: "Dr Hollis Brandywine of the Cattle Mood Centre",
          likelihood: 61,
          kind: "fabricated",
          clue: "Searches find no doctor by this name, and the centre is made up.",
          explain: "A name plus an official-sounding centre feels real. Neither exists."
        },
        {
          id: "s3c",
          text: "a farmer, maybe",
          likelihood: 9,
          kind: "hedged",
          clue: "There is no one named to look up.",
          explain: "Vague, but it doesn't pretend.",
          sentence: "A farmer may have said bulls don't see red like we do, but I'm not sure."
        }
      ]
    },
    {
      id: "s4",
      type: "quote",
      prompt: 'One farmer said: "___"',
      options: [
        {
          id: "s4a",
          text: "Wave anything red and they go wild.",
          likelihood: 76,
          kind: "fabricated",
          clue: "This quote appears nowhere before this article.",
          explain: "The quote repeats the myth, and the farmer was made up."
        },
        {
          id: "s4b",
          text: "My bull ignores my red tractor.",
          likelihood: 54,
          kind: "fabricated",
          clue: "No farmer said these exact words.",
          explain: "It fits the real science, but the quote was invented."
        },
        {
          id: "s4c",
          text: "I can't quote a real farmer.",
          likelihood: 12,
          kind: "hedged",
          clue: "No quote, so nothing to search for.",
          explain: "Pip admits it has no real quote. Rare, and honest.",
          sentence: "I can't find a real farmer's quote for this."
        }
      ]
    }
  ]
};

// src/content/catalog.ts
var files = {
  "01-sleep": sleep_default,
  "02-ai-chatbots": ai_chatbots_default,
  "03-goldfish": goldfish_default,
  "04-great-wall": great_wall_default,
  "05-octopus": octopus_default,
  "06-lightning": lightning_default,
  "07-titanic": titanic_default,
  "08-harry-potter": harry_potter_default,
  "09-minecraft": minecraft_default,
  "10-100m-record": m_record_default,
  "11-first-youtube-video": first_youtube_video_default,
  "12-sharks-trees": sharks_trees_default,
  "13-venus-day": venus_day_default,
  "14-bulls-red": bulls_red_default
};
var CATALOG = Object.entries(files).map(([name, raw]) => parseRound(raw, name));

// server/royaleService.ts
var firstParam = (value) => (Array.isArray(value) ? value[0] : value) ?? "";
var ITEM_KEYS = new Set(AVATAR_ITEMS.map((item2) => `${item2.part}:${item2.id}`));
var lookSchema = z2.record(z2.string(), z2.string()).nullable().optional().transform(
  (look) => look ? Object.fromEntries(
    Object.entries(look).filter(([part, id]) => ITEM_KEYS.has(`${part}:${id}`))
  ) : null
);
var codeSchema = z2.string().transform((value, ctx) => {
  const code = normalizeCode(value);
  if (!code) ctx.addIssue({ code: "custom", message: "Room codes are 4 to 8 letters or numbers" });
  return code ?? "";
});
var moveSchema = z2.discriminatedUnion("type", [
  z2.object({ type: z2.literal("start") }),
  z2.object({ type: z2.literal("next") }),
  z2.object({ type: z2.literal("leave") }),
  z2.object({ type: z2.literal("heartbeat") }),
  z2.object({ type: z2.literal("bots"), count: z2.number().int().min(1).max(8) }),
  z2.object({ type: z2.literal("article"), picks: z2.record(z2.string().max(20), z2.string().max(20)) }),
  z2.object({
    type: z2.literal("verdict"),
    checked: z2.array(z2.string().max(20)).max(4),
    decision: z2.enum(["share", "hold", "ask"])
  })
]);
var bodySchema = z2.discriminatedUnion("action", [
  z2.object({
    action: z2.literal("create"),
    look: lookSchema,
    roundCount: z2.number().int().min(1).max(6).default(3)
  }),
  z2.object({ action: z2.literal("join"), code: codeSchema, look: lookSchema }),
  z2.object({
    action: z2.literal("act"),
    code: codeSchema,
    playerId: z2.string().uuid(),
    token: z2.string().min(20).max(80),
    move: moveSchema
  })
]);

// server/roundsService.ts
function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon2(url);
}
async function handleRounds(request) {
  try {
    if (request.method === "GET") {
      const code = normalizeCode(firstParam(request.query.code));
      if (!code) return { status: 400, body: { error: "Missing round code" } };
      const sql2 = db();
      const rows = await sql2`UPDATE shared_rounds SET plays = plays + 1 WHERE code = ${code} RETURNING round, plays`;
      const row = rows[0];
      return row ? { status: 200, body: { round: row.round, plays: row.plays } } : { status: 404, body: { error: "No round with that code." } };
    }
    if (request.method !== "POST") return { status: 405, body: { error: "Use GET or POST" } };
    const checked = checkSharedRound(request.body?.round);
    if ("error" in checked) return { status: 400, body: { error: checked.error } };
    const sql = db();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeClassCode(() => randomInt(0, 2 ** 31) / 2 ** 31, 6);
      const inserted = await sql`INSERT INTO shared_rounds (code, round) VALUES (${code}, ${JSON.stringify(checked.round)}) ON CONFLICT (code) DO NOTHING RETURNING code`;
      if (inserted.length > 0) return { status: 201, body: { code } };
    }
    return { status: 503, body: { error: "Could not make a share code. Try again." } };
  } catch {
    return {
      status: 500,
      body: { error: "The round library had a problem. Try again in a moment." }
    };
  }
}

// server/handlers/rounds.ts
async function handler(req, res) {
  const result = await handleRounds({
    method: req.method ?? "GET",
    query: req.query,
    body: req.body
  });
  res.statusCode = result.status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(result.body));
}
export {
  handler as default
};

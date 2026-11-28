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
  sentence: text.refine((value) => !value.includes("___"), "A full sentence has no blank").optional()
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
  checksAllowed: z.number().int().min(1).max(3),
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
var PERSONAL_INFO = [
  {
    pattern: /https?:\/\/|www\.|\.(com|net|org|co\.uk)\b/i,
    reason: "Links are not allowed in shared rounds."
  },
  {
    pattern: /[\w.+-]+@[\w-]+\.[\w.]+/,
    reason: "Email addresses are not allowed in shared rounds."
  },
  { pattern: /(\d[\s-]?){7,}/, reason: "Phone numbers are not allowed in shared rounds." },
  {
    pattern: new RegExp("\\p{Extended_Pictographic}", "u"),
    reason: "Keep emoji out of claims, clues and explanations."
  }
];
function checkSharedRound(raw) {
  try {
    if ((JSON.stringify(raw)?.length ?? 0) > MAX_ROUND_CHARS)
      return { error: "That round is too long to share. Keep each box short." };
    const parsed = roundSchema.safeParse(raw);
    if (!parsed.success) return { error: friendlyIssue(parsed.error.issues[0]) };
    const round = parsed.data;
    if (stringsIn(round).some((text3) => text3.length > MAX_FIELD_CHARS))
      return { error: `Keep each box under ${MAX_FIELD_CHARS} characters.` };
    const banned = bannedWordsIn(round);
    if (banned.length > 0) return { error: `Please use kinder words than: ${banned.join(", ")}.` };
    const strings = round.slots.flatMap((s) => [
      s.prompt,
      ...s.options.flatMap((o) => [o.text, o.clue, o.explain, o.sentence ?? ""])
    ]);
    const text2 = [round.topic, round.headline, round.intro, round.lesson, ...strings].join("\n");
    for (const rule of PERSONAL_INFO) {
      const target = rule.reason.startsWith("Keep emoji") ? strings.join("\n") : text2;
      if (rule.pattern.test(target)) return { error: rule.reason };
    }
    return { round: { ...round, id: `shared-${round.id}`.slice(0, 60) } };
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
          explain: "True, and easy to find on trusted health sites."
        },
        {
          id: "s1b",
          text: "exactly 7.5 hours, never more",
          likelihood: 48,
          kind: "fabricated",
          clue: "No trusted source gives this exact rule.",
          explain: "Very exact and very sure of itself, but nothing backs it up.",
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
          clue: "Real studies of later school start times show teens sleeping more.",
          explain: "True. Researchers have studied later start times in real schools."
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
          text: "Dr Wrenna Quillby of Brightwater University",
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
          clue: "Many sleep researchers link late screen use with less sleep.",
          explain: "True. This is a common finding, though not a magic rule.",
          sentence: "Sleep researchers say phones keep teens awake."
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
          explain: "True. Chatbots build answers by guessing what words usually come next."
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
          explain: "True. Chatbots can state made-up facts in a very confident way."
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
          explain: "True. This is a well-known problem that researchers talk about a lot."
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
          clue: "Experiments show goldfish can remember things for months.",
          explain: "True. Goldfish remember much longer than the old saying claims."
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
          explain: "True. Scientists have taught goldfish to do this in real tests."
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
          clue: "Many fish scientists have trained goldfish in experiments.",
          explain: "True. Training goldfish is a common kind of experiment."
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
          explain: "True. The wall is far too narrow to see from that far away."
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
          clue: "Encyclopedias say the wall stretches for thousands of kilometres.",
          explain: "True. It is very long, but also quite narrow."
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
          clue: "NASA explains the wall is very hard to see even from low orbit.",
          explain: "True. A real space agency, and a claim you can check."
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
          explain: "True, and amazing. Sometimes the likely answer is the real one."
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
          explain: "True. Our blood uses iron, but octopus blood uses copper."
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
          clue: "Many marine biologists study how octopuses move and use their arms.",
          explain: "True. Octopus arms are a popular subject for real scientists."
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
          explain: "True. Tall, pointy places get hit again and again."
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
          clue: "Weather services say the Empire State Building is hit many times a year.",
          explain: "True. Sometimes the most likely answer is the real one."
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
          explain: "True. This is a well-known fact about lightning."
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

// src/content/catalog.ts
var files = {
  "01-sleep": sleep_default,
  "02-ai-chatbots": ai_chatbots_default,
  "03-goldfish": goldfish_default,
  "04-great-wall": great_wall_default,
  "05-octopus": octopus_default,
  "06-lightning": lightning_default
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

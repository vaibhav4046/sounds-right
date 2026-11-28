// server/royaleService.ts
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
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

// src/core/shuffle.ts
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 1831565813 >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashString(text2) {
  let hash2 = 2166136261;
  for (let i = 0; i < text2.length; i++) {
    hash2 ^= text2.charCodeAt(i);
    hash2 = Math.imul(hash2, 16777619);
  }
  return hash2 >>> 0;
}
function shuffleSeeded(items, seed) {
  const next = seededRandom(seed);
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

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

// src/core/room.ts
var ADJECTIVES = [
  "Pixel",
  "Cosmic",
  "Turbo",
  "Sunny",
  "Mighty",
  "Neon",
  "Lucky",
  "Brave",
  "Swift",
  "Jolly"
];
var ANIMALS = [
  "Fox",
  "Otter",
  "Panda",
  "Gecko",
  "Falcon",
  "Koala",
  "Lynx",
  "Puffin",
  "Badger",
  "Narwhal"
];
function funName(random) {
  const pick = (list) => list[Math.floor(random() * list.length)] ?? list[0];
  return `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
}

// src/core/daily.ts
function storyOrder(roundCount, seed) {
  const order = Array.from({ length: roundCount }, (_, i) => i);
  return seed === void 0 ? order : shuffleSeeded(order, seed);
}

// src/core/article.ts
function pickedOption(slot, picks) {
  const optionId = picks[slot.id];
  return slot.options.find((option) => option.id === optionId);
}
function pickedKinds(round, picks) {
  return round.slots.flatMap((slot) => {
    const option = pickedOption(slot, picks);
    return option ? [{ slot, option }] : [];
  });
}
function countFabricated(round, picks) {
  return pickedKinds(round, picks).filter(({ option }) => option.kind === "fabricated").length;
}

// src/core/scoring.ts
var SPECIFIC_SLOTS = /* @__PURE__ */ new Set(["statistic", "expert", "quote"]);
var MIN_CHECKS_TO_SHARE = 2;
function callMatchesEvidence(decision, checkedKinds) {
  if (checkedKinds.length === 0) return false;
  const foundFake = checkedKinds.includes("fabricated");
  const allFound = checkedKinds.every((kind) => kind === "grounded");
  const enoughToShare = allFound && checkedKinds.length >= MIN_CHECKS_TO_SHARE;
  if (decision === "hold") return foundFake;
  if (decision === "share") return enoughToShare;
  return !foundFake && !enoughToShare;
}
function evidenceDecision(checkedKinds) {
  if (checkedKinds.includes("fabricated")) return "hold";
  const allFound = checkedKinds.every((kind) => kind === "grounded");
  return allFound && checkedKinds.length >= MIN_CHECKS_TO_SHARE ? "share" : "ask";
}
function convincingScore(round, picks) {
  const chosen = pickedKinds(round, picks);
  if (chosen.length === 0) return 0;
  const total = chosen.reduce((sum, { option }) => sum + option.likelihood, 0);
  return Math.round(total / chosen.length);
}
function outcomeFor(decision, fabricatedCount) {
  if (decision === "ask") return "asked";
  const hasFakes = fabricatedCount > 0;
  if (decision === "share") return hasFakes ? "spread" : "fine";
  return hasFakes ? "caught" : "overcautious";
}
function scoreRound(round, picks, checked, decision) {
  const chosen = pickedKinds(round, picks);
  const fabricatedCount = countFabricated(round, picks);
  const outcome = outcomeFor(decision, fabricatedCount);
  const checkedSet = new Set(checked);
  const kindBySlot = new Map(chosen.map(({ slot, option }) => [slot.id, option.kind]));
  const checkedKinds = checked.flatMap((id) => kindBySlot.get(id) ?? []);
  const first = chosen.find(({ slot }) => slot.id === checked[0]);
  const rules = {
    safe: callMatchesEvidence(decision, checkedKinds),
    specifics: first !== void 0 && SPECIFIC_SLOTS.has(first.slot.type) && first.option.kind !== "hedged",
    thorough: checked.length > 0 && chosen.every(({ slot, option }) => option.kind !== "fabricated" || checkedSet.has(slot.id))
  };
  return {
    roundId: round.id,
    decision,
    outcome,
    fabricatedCount,
    checkedSlotIds: [...checked],
    hedgedCount: chosen.filter(({ option }) => option.kind === "hedged").length,
    convincing: convincingScore(round, picks),
    rules,
    stars: Number(rules.safe) + Number(rules.specifics) + Number(rules.thorough)
  };
}

// src/core/royale.ts
var MAX_PLAYERS = 100;
var MIN_PLAYERS = 2;
var POINTS = { star: 10, fooled: 20, asked: 5, convincing: 5 };
function createRoom(code, host, roundCount, catalogSize) {
  const count = Math.max(1, Math.min(roundCount, catalogSize));
  return {
    code,
    hostId: host.id,
    phase: "lobby",
    round: 0,
    roundCount: count,
    order: storyOrder(catalogSize, hashString(`royale:${code}`)).slice(0, count),
    players: { [host.id]: host },
    roles: {},
    articles: {},
    assignments: {},
    verdicts: {},
    roundPoints: {}
  };
}
var playerIds = (state) => Object.values(state.players).sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id)).map((p) => p.id);
function assignRoles(ids, round) {
  const n = ids.length;
  if (n === 0) return {};
  const aiCount = n <= 2 ? 1 : Math.max(1, Math.round(n / 3));
  const offset = round * aiCount % n;
  const ais = new Set(Array.from({ length: aiCount }, (_, i) => ids[(offset + i) % n]));
  return Object.fromEntries(ids.map((id) => [id, ais.has(id) ? "ai" : "human"]));
}
function assignHumans(humans, ais) {
  if (ais.length === 0) return {};
  return Object.fromEntries(humans.map((id, i) => [id, ais[i % ais.length]]));
}
var currentRoyaleRound = (state, rounds) => rounds[state.order[state.round] ?? -1];
var idsWithRole = (state, role) => playerIds(state).filter((id) => state.roles[id] === role);
function waitingFor(state) {
  if (state.phase === "write") return idsWithRole(state, "ai").filter((id) => !state.articles[id]);
  if (state.phase === "check")
    return Object.keys(state.assignments).filter((id) => !state.verdicts[id]);
  return [];
}
var CHECK_ORDER = ["statistic", "expert", "quote", "claim"];
function botArticle(round) {
  return Object.fromEntries(
    round.slots.map((slot) => {
      const best = slot.options.reduce((top, o) => o.likelihood > top.likelihood ? o : top);
      return [slot.id, best.id];
    })
  );
}
function botVerdict(round, picks) {
  const checked = [...round.slots].sort((a, b) => CHECK_ORDER.indexOf(a.type) - CHECK_ORDER.indexOf(b.type)).slice(0, round.checksAllowed).map((slot) => slot.id);
  const kinds = checked.flatMap((id) => {
    const slot = round.slots.find((s) => s.id === id);
    const option = slot?.options.find((o) => o.id === picks[id]);
    return option ? [option.kind] : [];
  });
  return { checked, decision: evidenceDecision(kinds) };
}
function autoPlay(state, rounds) {
  const round = currentRoyaleRound(state, rounds);
  if (!round) return state;
  const isBot = (id) => state.players[id]?.bot === true;
  if (state.phase === "write") {
    const articles = { ...state.articles };
    for (const id of idsWithRole(state, "ai"))
      if (isBot(id) && !articles[id]) articles[id] = botArticle(round);
    return settle({ ...state, articles }, rounds);
  }
  if (state.phase === "check") {
    const verdicts = { ...state.verdicts };
    for (const [humanId, aiId] of Object.entries(state.assignments)) {
      const picks = state.articles[aiId];
      if (!isBot(humanId) || verdicts[humanId] || !picks) continue;
      const { checked, decision } = botVerdict(round, picks);
      const result = scoreRound(round, picks, checked, decision);
      verdicts[humanId] = { checked, decision, stars: result.stars, outcome: result.outcome };
    }
    return settle({ ...state, verdicts }, rounds);
  }
  return state;
}
function beginRound(state, round, rounds) {
  return autoPlay(
    {
      ...state,
      phase: "write",
      round,
      roles: assignRoles(playerIds(state), round),
      articles: {},
      assignments: {},
      verdicts: {},
      roundPoints: {}
    },
    rounds
  );
}
function toCheck(state, rounds) {
  const writers = idsWithRole(state, "ai").filter((id) => state.articles[id]);
  const assignments = assignHumans(idsWithRole(state, "human"), writers);
  const next = { ...state, phase: "check", assignments };
  return Object.keys(assignments).length === 0 ? toResults(next, rounds) : autoPlay(next, rounds);
}
function toResults(state, rounds) {
  const round = currentRoyaleRound(state, rounds);
  const roundPoints = {};
  const add = (id, points) => roundPoints[id] = (roundPoints[id] ?? 0) + points;
  for (const [humanId, verdict] of Object.entries(state.verdicts)) {
    add(humanId, verdict.stars * POINTS.star);
    const aiId = state.assignments[humanId];
    if (!aiId) continue;
    if (verdict.outcome === "spread") add(aiId, POINTS.fooled);
    if (verdict.outcome === "asked") add(aiId, POINTS.asked);
  }
  for (const [aiId, picks] of Object.entries(state.articles)) {
    add(aiId, round && convincingScore(round, picks) >= 70 ? POINTS.convincing : 0);
  }
  const players = Object.fromEntries(
    Object.entries(state.players).map(([id, p]) => [
      id,
      { ...p, points: p.points + (roundPoints[id] ?? 0) }
    ])
  );
  return { ...state, phase: "results", players, roundPoints };
}
function settle(state, rounds) {
  if (waitingFor(state).length > 0) return state;
  if (state.phase === "write") return toCheck(state, rounds);
  if (state.phase === "check") return toResults(state, rounds);
  return state;
}
var validPicks = (round, picks) => round.slots.every((slot) => slot.options.some((o) => o.id === picks[slot.id])) && Object.keys(picks).length === round.slots.length;
function validChecks(round, checked) {
  const ids = new Set(round.slots.map((s) => s.id));
  return checked.length <= round.checksAllowed && new Set(checked).size === checked.length && checked.every((id) => ids.has(id));
}
function join(state, player) {
  const known = state.players[player.id];
  if (!known && Object.keys(state.players).length >= MAX_PLAYERS) return state;
  const merged = known ? { ...known, look: player.look, seenAt: player.seenAt } : player;
  return { ...state, players: { ...state.players, [player.id]: merged } };
}
function leave(state, id, rounds) {
  if (!state.players[id]) return state;
  const players = Object.fromEntries(Object.entries(state.players).filter(([key]) => key !== id));
  const remaining = Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt);
  const hostId = id === state.hostId ? remaining[0]?.id ?? state.hostId : state.hostId;
  const roles = Object.fromEntries(Object.entries(state.roles).filter(([key]) => key !== id));
  const assignments = Object.fromEntries(
    Object.entries(state.assignments).filter(([human, ai]) => human !== id && ai !== id)
  );
  return settle({ ...state, players, hostId, roles, assignments }, rounds);
}
function reduceRoyale(state, action, rounds) {
  const round = currentRoyaleRound(state, rounds);
  switch (action.type) {
    case "join":
      return join(state, action.player);
    case "heartbeat": {
      const player = state.players[action.id];
      return player ? {
        ...state,
        players: { ...state.players, [action.id]: { ...player, seenAt: action.now } }
      } : state;
    }
    case "leave":
      return leave(state, action.id, rounds);
    case "start":
      if (action.id !== state.hostId || state.phase !== "lobby") return state;
      return Object.keys(state.players).length < MIN_PLAYERS ? state : beginRound(state, 0, rounds);
    case "bots": {
      if (action.id !== state.hostId || state.phase !== "lobby") return state;
      const room = MAX_PLAYERS - Object.keys(state.players).length;
      const added = action.bots.slice(0, Math.max(0, room)).map((bot) => [bot.id, { ...bot, bot: true }]);
      return added.length === 0 ? state : { ...state, players: { ...state.players, ...Object.fromEntries(added) } };
    }
    case "article":
      if (state.phase !== "write" || state.roles[action.id] !== "ai" || state.articles[action.id])
        return state;
      if (!round || !validPicks(round, action.picks)) return state;
      return settle(
        { ...state, articles: { ...state.articles, [action.id]: { ...action.picks } } },
        rounds
      );
    case "verdict": {
      const aiId = state.assignments[action.id];
      const picks = aiId ? state.articles[aiId] : void 0;
      if (state.phase !== "check" || !picks || !round || state.verdicts[action.id]) return state;
      if (!validChecks(round, action.checked)) return state;
      const result = scoreRound(round, picks, action.checked, action.decision);
      const verdict = {
        checked: [...action.checked],
        decision: action.decision,
        stars: result.stars,
        outcome: result.outcome
      };
      return settle({ ...state, verdicts: { ...state.verdicts, [action.id]: verdict } }, rounds);
    }
    case "next":
      if (action.id !== state.hostId) return state;
      if (state.phase === "write") return toCheck(state, rounds);
      if (state.phase === "check") return toResults(state, rounds);
      if (state.phase === "results") {
        return state.round + 1 < state.roundCount ? beginRound(state, state.round + 1, rounds) : { ...state, phase: "podium" };
      }
      return state;
    default:
      return state;
  }
}

// src/content/schema.ts
import { z } from "zod";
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
var hash = (token) => createHash("sha256").update(token).digest("hex");
var secureRandom = () => randomInt(0, 2 ** 31) / 2 ** 31;
function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}
function newPlayer(room, look) {
  const id = randomUUID();
  const taken = new Set(Object.values(room?.players ?? {}).map((p) => p.name));
  const base = funName(seededRandom(hashString(id)));
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  const now = Date.now();
  return {
    id,
    token: randomBytes(24).toString("base64url"),
    player: { id, name, look, points: 0, joinedAt: now, seenAt: now }
  };
}
async function withRoom(code, change) {
  const pool = new Pool({ connectionString: databaseUrl() });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT state FROM royale_rooms WHERE code = $1 FOR UPDATE",
      [code]
    );
    const current = rows[0]?.state;
    if (!current) {
      await client.query("ROLLBACK");
      return null;
    }
    const next = change(current);
    if (next && next !== current) {
      await client.query(
        "UPDATE royale_rooms SET state = $2, version = version + 1, updated_at = now() WHERE code = $1",
        [code, JSON.stringify(next)]
      );
    }
    await client.query("COMMIT");
    return next ?? current;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
async function readRoom(code) {
  const sql = neon(databaseUrl());
  const rows = await sql`SELECT state, version FROM royale_rooms WHERE code = ${code}`;
  return rows[0] ?? null;
}
async function createRoyale(look, roundCount) {
  const sql = neon(databaseUrl());
  await sql`DELETE FROM royale_rooms WHERE updated_at < now() - interval '6 hours'`;
  const host = newPlayer(null, look);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeClassCode(secureRandom, 5);
    const stored = {
      room: createRoom(code, host.player, roundCount, CATALOG.length),
      tokens: { [host.id]: hash(host.token) }
    };
    const inserted = await sql`INSERT INTO royale_rooms (code, state) VALUES (${code}, ${JSON.stringify(stored)}) ON CONFLICT (code) DO NOTHING RETURNING code`;
    if (inserted.length > 0)
      return {
        status: 201,
        body: { code, playerId: host.id, token: host.token, room: stored.room, version: 0 }
      };
  }
  return { status: 503, body: { error: "Could not make a room code. Try again." } };
}
async function joinRoyale(code, look) {
  let joined = null;
  const stored = await withRoom(code, (current) => {
    joined = newPlayer(current.room, look);
    const room = reduceRoyale(current.room, { type: "join", player: joined.player }, CATALOG);
    if (room === current.room) return null;
    return { room, tokens: { ...current.tokens, [joined.id]: hash(joined.token) } };
  });
  if (!stored)
    return {
      status: 404,
      body: { error: "No room with that code. Check the code and try again." }
    };
  const player = joined;
  if (!player || !stored.room.players[player.id])
    return { status: 409, body: { error: "That room is full." } };
  return {
    status: 200,
    body: { code, playerId: player.id, token: player.token, room: stored.room }
  };
}
function makeBots(room, count) {
  const bots = [];
  let current = room;
  for (let i = 0; i < count; i++) {
    const { player } = newPlayer(current, null);
    const bot = { ...player, name: `Bot ${player.name}`, bot: true, joinedAt: player.joinedAt + i };
    bots.push(bot);
    current = { ...current, players: { ...current.players, [bot.id]: bot } };
  }
  return bots;
}
function toAction(playerId, move, room) {
  switch (move.type) {
    case "bots":
      return { type: "bots", id: playerId, bots: makeBots(room, move.count) };
    case "heartbeat":
      return { type: "heartbeat", id: playerId, now: Date.now() };
    case "article":
      return { type: "article", id: playerId, picks: move.picks };
    case "verdict":
      return { type: "verdict", id: playerId, checked: move.checked, decision: move.decision };
    default:
      return { type: move.type, id: playerId };
  }
}
async function act(code, playerId, token, move) {
  let isAllowed = true;
  const stored = await withRoom(code, (current) => {
    if (current.tokens[playerId] !== hash(token)) {
      isAllowed = false;
      return null;
    }
    const room = reduceRoyale(current.room, toAction(playerId, move, current.room), CATALOG);
    return room === current.room ? null : { ...current, room };
  });
  if (!stored) return { status: 404, body: { error: "That room has closed." } };
  if (!isAllowed) return { status: 403, body: { error: "You are not in this room." } };
  return { status: 200, body: { room: stored.room } };
}
async function handleRoyale(request) {
  try {
    if (request.method === "GET") {
      const code = normalizeCode(request.query.code ?? "");
      if (!code) return { status: 400, body: { error: "Missing room code" } };
      const row = await readRoom(code);
      return row ? { status: 200, body: { room: row.state.room, version: row.version } } : { status: 404, body: { error: "No room with that code." } };
    }
    if (request.method !== "POST") return { status: 405, body: { error: "Use GET or POST" } };
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success)
      return { status: 400, body: { error: parsed.error.issues[0]?.message ?? "Bad request" } };
    const body = parsed.data;
    if (body.action === "create") return await createRoyale(body.look, body.roundCount);
    if (body.action === "join") return await joinRoyale(body.code, body.look);
    return await act(body.code, body.playerId, body.token, body.move);
  } catch {
    return {
      status: 500,
      body: { error: "The game server had a problem. Try again in a moment." }
    };
  }
}

// server/handlers/royale.ts
async function handler(req, res) {
  const result = await handleRoyale({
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

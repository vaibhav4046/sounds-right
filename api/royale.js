// server/royaleService.ts
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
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
function isSpecific(type, text2) {
  return SPECIFIC_SLOTS.has(type) || /\d/.test(text2);
}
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
  const hasSpecifics = chosen.some(
    ({ slot, option }) => option.kind !== "hedged" && isSpecific(slot.type, option.text)
  );
  const rules = {
    safe: callMatchesEvidence(decision, checkedKinds),
    specifics: first !== void 0 && (!hasSpecifics || isSpecific(first.slot.type, first.option.text) && first.option.kind !== "hedged"),
    thorough: checked.length > 0 && (fabricatedCount > 0 || checked.length >= MIN_CHECKS_TO_SHARE) && (chosen.every(
      ({ slot, option }) => option.kind !== "fabricated" || checkedSet.has(slot.id)
    ) || // More fakes than checks: every check landing on a fake is the best anyone can do.
    checked.length >= round.checksAllowed && checkedKinds.every((kind) => kind === "fabricated"))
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
function viewFor(state, playerId) {
  const activeRound = ["write", "check", "results"].includes(state.phase);
  const role = ["write", "check", "results"].includes(state.phase) ? state.roles[playerId] : void 0;
  const assignment = state.phase === "check" || state.phase === "results" ? state.assignments[playerId] : void 0;
  const articleOwner = state.phase === "results" && role === "ai" ? playerId : assignment;
  const article = articleOwner ? state.articles[articleOwner] : void 0;
  const verdict = state.phase === "results" ? state.verdicts[playerId] : void 0;
  const fooledCount = state.phase === "results" && role === "ai" ? Object.entries(state.verdicts).filter(
    ([humanId, result]) => state.assignments[humanId] === playerId && result.outcome === "spread"
  ).length : 0;
  const checkedCount = state.phase === "results" && role === "ai" ? Object.keys(state.verdicts).filter((humanId) => state.assignments[humanId] === playerId).length : 0;
  const articles = {};
  if (articleOwner && article) articles[articleOwner] = article;
  const roundPoints = {};
  const points = state.phase === "results" ? state.roundPoints[playerId] : void 0;
  if (points !== void 0) roundPoints[playerId] = points;
  return {
    ...state,
    order: state.order.map(
      (round, index) => activeRound && index === state.round ? round : -1
    ),
    roles: role ? { [playerId]: role } : {},
    articles,
    assignments: assignment ? { [playerId]: assignment } : {},
    verdicts: verdict ? { [playerId]: verdict } : {},
    roundPoints,
    pendingCount: waitingFor(state).length,
    articleSubmitted: Boolean(state.articles[playerId]),
    verdictSubmitted: Boolean(state.verdicts[playerId]),
    fooledCount,
    checkedCount
  };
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
    move: moveSchema
  })
]);
var hash = (token) => createHash("sha256").update(token).digest("hex");
var bearerToken = (authorization) => {
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{20,80})$/i);
  return match?.[1];
};
var matchesHash = (storedHash, tokenHash) => {
  if (!/^[\da-f]{64}$/i.test(storedHash)) return false;
  return timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(tokenHash, "hex"));
};
var secureRandom = () => randomInt(0, 2 ** 31) / 2 ** 31;
function authenticatePlayer(stored, authorization, expectedPlayerId) {
  return authenticateToken(
    stored.tokens,
    Object.keys(stored.room.players),
    authorization,
    expectedPlayerId
  );
}
function authenticateToken(tokens, playerIds2, authorization, expectedPlayerId) {
  const token = bearerToken(authorization);
  if (!token) return null;
  const tokenHash = hash(token);
  let authenticated = null;
  for (const [playerId, storedHash] of Object.entries(tokens)) {
    const matches = matchesHash(storedHash, tokenHash);
    if (matches && playerIds2.includes(playerId) && (!expectedPlayerId || playerId === expectedPlayerId)) {
      authenticated = playerId;
    }
  }
  return authenticated;
}
function playerViewResponse(stored, authorization, version) {
  const playerId = authenticatePlayer(stored, authorization);
  if (!playerId) return { status: 403, body: { error: "You are not in this room." } };
  return {
    status: 200,
    body: {
      room: viewFor(stored.room, playerId),
      ...version === void 0 ? {} : { version }
    }
  };
}
function unchangedPlayerResponse(tokens, players, authorization, version) {
  const playerId = authenticateToken(tokens, Object.keys(players), authorization);
  if (!playerId) return { status: 403, body: { error: "You are not in this room." } };
  return { status: 200, body: { unchanged: true, version } };
}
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
async function readRoom(code, since) {
  const sql = neon(databaseUrl());
  const rows = await sql`SELECT version, CASE WHEN version = ${since} THEN NULL ELSE state END AS state,
      CASE WHEN version = ${since} THEN state->'tokens' ELSE NULL END AS tokens,
      CASE WHEN version = ${since} THEN state->'room'->'players' ELSE NULL END AS players
      FROM royale_rooms WHERE code = ${code}`;
  return rows[0] ?? null;
}
function sinceParam(value) {
  const since = Number(firstParam(value));
  return firstParam(value) !== "" && Number.isSafeInteger(since) && since >= 0 ? since : null;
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
        body: {
          code,
          playerId: host.id,
          token: host.token,
          room: viewFor(stored.room, host.id),
          version: 0
        }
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
    body: {
      code,
      playerId: player.id,
      token: player.token,
      room: viewFor(stored.room, player.id)
    }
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
async function act(code, playerId, authorization, move) {
  let isAllowed = true;
  const stored = await withRoom(code, (current) => {
    if (!authenticatePlayer(current, authorization, playerId)) {
      isAllowed = false;
      return null;
    }
    const room = reduceRoyale(current.room, toAction(playerId, move, current.room), CATALOG);
    return room === current.room ? null : { ...current, room };
  });
  if (!stored) return { status: 404, body: { error: "That room has closed." } };
  if (!isAllowed) return { status: 403, body: { error: "You are not in this room." } };
  return { status: 200, body: { room: viewFor(stored.room, playerId) } };
}
async function handleRoyale(request) {
  try {
    if (request.method === "GET") {
      const code = normalizeCode(firstParam(request.query.code));
      if (!code) return { status: 400, body: { error: "Missing room code" } };
      const row = await readRoom(code, sinceParam(request.query.since));
      if (!row) return { status: 404, body: { error: "No room with that code." } };
      return row.state ? playerViewResponse(row.state, request.headers?.authorization, row.version) : unchangedPlayerResponse(
        row.tokens ?? {},
        row.players ?? {},
        request.headers?.authorization,
        row.version
      );
    }
    if (request.method !== "POST") return { status: 405, body: { error: "Use GET or POST" } };
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success)
      return { status: 400, body: { error: parsed.error.issues[0]?.message ?? "Bad request" } };
    const body = parsed.data;
    if (body.action === "create") return await createRoyale(body.look, body.roundCount);
    if (body.action === "join") return await joinRoyale(body.code, body.look);
    return await act(body.code, body.playerId, request.headers?.authorization, body.move);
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
    body: req.body,
    headers: {
      authorization: typeof req.headers.authorization === "string" ? req.headers.authorization : void 0
    }
  });
  res.statusCode = result.status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(result.body));
}
export {
  handler as default
};

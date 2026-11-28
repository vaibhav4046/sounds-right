// server/roundsService.ts
import { randomInt } from "node:crypto";
import { neon } from "@neondatabase/serverless";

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
function bannedWordsIn(value) {
  const strings = JSON.stringify(value).toLowerCase();
  return BANNED.filter((word) => new RegExp(`\\b${word}`).test(strings));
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
    const round = parseRound(raw, "Your round");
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
    const slots = round.slots.map((slot) => ({
      ...slot,
      options: slot.options.map((option) => ({ ...option, source: void 0 }))
    }));
    return { round: { ...round, slots, id: `shared-${round.id}`.slice(0, 60) } };
  } catch (problem) {
    return {
      error: problem instanceof ContentError ? problem.details[0] ?? problem.message : "That round could not be read."
    };
  }
}

// server/roundsService.ts
function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}
async function handleRounds(request) {
  try {
    const sql = db();
    if (request.method === "GET") {
      const code = normalizeCode(request.query.code ?? "");
      if (!code) return { status: 400, body: { error: "Missing round code" } };
      const rows = await sql`UPDATE shared_rounds SET plays = plays + 1 WHERE code = ${code} RETURNING round, plays`;
      const row = rows[0];
      return row ? { status: 200, body: { round: row.round, plays: row.plays } } : { status: 404, body: { error: "No round with that code." } };
    }
    if (request.method !== "POST") return { status: 405, body: { error: "Use GET or POST" } };
    const checked = checkSharedRound(request.body?.round);
    if ("error" in checked) return { status: 400, body: { error: checked.error } };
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

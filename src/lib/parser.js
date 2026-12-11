/**
 * Job Radar v2 scoring + filtering — JS mirror of scripts/filters.py and
 * scripts/scorer.py so the dashboard and the email digest agree.
 *
 * Pipeline per job: hard filters (degree gate BS-only, Dec 2027 grad window,
 * citizenship/clearance, internship-only) -> lane scoring (title pattern or
 * >=3 distinctive keywords; quant-data needs a trading/finance company).
 * Sponsorship/CPT is FLAG ONLY, never a reject: flagged roles surface with
 * an amber badge. Apply anyway; we have a shot.
 */
import { LANE_PROFILES, BONUS_KEYWORDS } from "../config/profiles.js";
import { APPLIED_SEED } from "../config/appliedSeed.js";

export const MIN_SCORE = 40; // mirrors daily_digest.py default
const MIN_KEYWORD_HITS = 3;
const TITLE_PATTERN_BONUS = 15;

// --- Sponsorship flag (filters.py sponsorship_flag) -------------------------
const FLAGGED_COMPANIES = [
  "mastercard", "citizens", "cvs", "new york life", "gm financial", "verisk",
];

const SPONSORSHIP_BAN_RE = /(not\s+eligible\s+for\s+[^.]{0,40}(cpt|opt|f-?1|sponsorship)|(cpt|opt|f-?1)[^.]{0,50}not\s+(eligible|accepted|supported|authorized)|(f-?1\s+visa|on\s+an?\s+f-?1)[^.]{0,60}not\s+eligible|(cpt|opt|f-?1)\s+(is\s+)?not\s+(eligible|accepted|supported|authorized)|not\s+(eligible|available)\s+for\s+[^.]{0,30}(cpt|opt)|no\s+sponsorship[^.]{0,40}(future|at\s+this\s+time)|will\s+not\s+[^.]{0,30}sponsor[^.]{0,40}future|sponsorship\s+is\s+not\s+available|unable\s+to\s+sponsor|does\s+not\s+[^.]{0,20}sponsor|without\s+(the\s+need\s+for\s+)?(visa\s+)?sponsorship|not\s+require\s+sponsorship|authorized\s+to\s+work[^.]{0,80}without\s+[^.]{0,20}sponsorship)/i;

const CITIZENSHIP_RE = /(u\.?s\.?\s*citizen|citizenship\s+(is\s+)?required|must\s+be\s+a\s+citizen|security\s+clearance|active\s+(secret|top\s+secret)|ts\/sci|polygraph|\bitar\b|export\s+control)/i;

export function sponsorshipFlag(job) {
  const text = `${job.role} ${job.company} ${job.location} ${job.description || ""}`;
  const company = job.company.toLowerCase();
  if (FLAGGED_COMPANIES.some(f => company.includes(f))) {
    return "⚠ no CPT/OPT per company policy (flagged, still apply)";
  }
  if (job.noSponsorship) return "⚠ no sponsorship per listing (flagged, still apply)";
  if (SPONSORSHIP_BAN_RE.test(text)) {
    return "⚠ posting says no CPT/OPT/sponsorship (flagged, still apply)";
  }
  return null;
}

// --- Hard filters (filters.py hard_filter) ----------------------------------
const BACHELOR_OK_RE = /(bachelor|undergraduate|undergrad|b\.s\.|b\.a\.|bs\/ba|bs degree|ba degree)/i;
const PHD_GATE_RE = /(\bph\.?\s?d\.?\b|doctoral|doctorate)/i;
const MS_GATE_RE = /((pursuing|enrolled\s+in|working\s+toward|completing|current(ly)?|candidate\s+for)[^.]{0,30}(master|m\.s\.|graduate\s+(degree|program|studies))|master'?s\s+(degree\s+)?(is\s+)?(required|only)|(must\s+have|requires?|required:?)\s+(a\s+)?master'?s|graduate\s+students\s+only|for\s+graduate\s+students|graduate\s+(degree|program)\s+(required|only))/i;

function degreeReject(text, job) {
  if (BACHELOR_OK_RE.test(text)) return null;
  if (job.advancedDegree) return "degree_phd_only"; // Simplify 🎓 flag
  if (PHD_GATE_RE.test(text)) return "degree_phd_only";
  if (MS_GATE_RE.test(text)) return "degree_ms_only";
  return null;
}

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9,
  sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3,
  april: 4, june: 6, july: 7, august: 8, september: 9, october: 10,
  november: 11, december: 12, spring: 5, summer: 8, fall: 12, autumn: 12,
  winter: 1,
};
const MONTH_ALT = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const GRAD_RANGE_RE = new RegExp(
  `graduat\\w*[^.]{0,30}?(?:between\\s+|from\\s+)?(?:(${MONTH_ALT})\\s+)?(20\\d{2})\\s*(?:and|to|through|-|–)\\s*(?:(${MONTH_ALT})\\s+)?(20\\d{2})`, "i");
const CLASS_OF_RE = /class\s+of\s+(20\d{2})/i;
const GRAD_SINGLE_RE = new RegExp(
  `graduat\\w*[^.]{0,45}?(by\\s+|before\\s+|in\\s+|on\\s+|of\\s+)?(${MONTH_ALT})\\s+(20\\d{2})`, "i");
const CANDIDATE_GRAD = [2027, 12]; // Dec 2027

function gradWindowReject(text) {
  const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]);
  let m = text.match(GRAD_RANGE_RE);
  if (m) {
    const start = [parseInt(m[2]), MONTHS[(m[1] || "jan").toLowerCase()] || 1];
    const end = [parseInt(m[4]), MONTHS[(m[3] || "dec").toLowerCase()] || 12];
    if (cmp(CANDIDATE_GRAD, start) < 0 || cmp(CANDIDATE_GRAD, end) > 0) {
      return "grad_window_excludes_dec_2027";
    }
    return null;
  }
  m = text.match(CLASS_OF_RE);
  if (m) return parseInt(m[1]) !== 2027 ? "grad_window_class_year" : null;
  m = text.match(GRAD_SINGLE_RE);
  if (m) {
    const prefix = (m[1] || "").trim().toLowerCase();
    const when = [parseInt(m[3]), MONTHS[m[2].toLowerCase()] || 6];
    if (prefix === "by" || prefix === "before") {
      if (cmp(when, CANDIDATE_GRAD) < 0) return "grad_window_deadline_before_dec_2027";
    } else if (cmp(when, CANDIDATE_GRAD) !== 0) {
      return "grad_window_other_cohort";
    }
  }
  return null;
}

const SENIOR_TITLE_RE = /\b(senior|sr\.?|staff|principal|lead|manager|mgr|director|head|vp|architect|distinguished|expert)\b/i;
const INTERN_TITLE_RE = /\b(intern(ship)?|co-?op|fellow(ship)?|apprentice(ship)?)\b/i;

export function hardFilter(job) {
  const text = `${job.role} ${job.company} ${job.location} ${job.description || ""}`;
  // Sponsorship/CPT deliberately NOT a hard filter. Flag only.
  const degree = degreeReject(text, job);
  if (degree) return degree;
  const grad = gradWindowReject(text);
  if (grad) return grad;
  if (job.usCitizenOnly) return "citizenship_flag";
  if (CITIZENSHIP_RE.test(text)) return "citizenship_or_clearance_wording";
  if (SENIOR_TITLE_RE.test(job.role)) return "not_internship_senior_title";
  if (!INTERN_TITLE_RE.test(job.role)) return "not_internship_title";
  return null;
}

// --- Lane scoring (scorer.py score) -----------------------------------------
export function scoreJob(job) {
  const title = job.role.toLowerCase();
  const company = job.company.toLowerCase();
  const text = `${job.role} ${job.company} ${job.location} ${job.description || ""}`.toLowerCase();

  // UI-only refinement over scorer.py: most feed rows (Simplify) carry no
  // description, so lanes tie on title hits and startup-data (broadest title
  // patterns, listed first) would swallow everything. Evaluate specific
  // lanes first and require startup-context evidence for startup-data.
  // The Python digest is unchanged.
  const EVAL_ORDER = ["quant-data", "data-eng", "product-ds", "startup-data"];
  const STARTUP_CONTEXT = ["startup", "early-stage", "early stage", "seed",
    "series a", "series b", "founding", "first data", "0 to 1", "0→1",
    "greenfield", "wear many hats"];
  let bestLane = "", bestScore = 0, bestMatches = [];
  for (const name of EVAL_ORDER) {
    const lane = LANE_PROFILES[name];
    // startup-data is the fallback lane: it only wins when no specific lane
    // qualifies, or when startup-context evidence makes it score higher.
    const startupContext = STARTUP_CONTEXT.some(k => text.includes(k));
    const context = lane.company_context;
    if (context && !context.some(c => company.includes(c))) continue;

    const titleHit = lane.title_patterns.some(p => title.includes(p));
    const matches = lane.keywords.filter(kw => text.includes(kw));
    if (!titleHit && matches.length < MIN_KEYWORD_HITS) continue;

    let s = 10 * matches.length;
    if (titleHit) s += TITLE_PATTERN_BONUS;
    for (const kw of BONUS_KEYWORDS) if (text.includes(kw)) s += 3;
    if (title.includes("intern")) s += 5;
    s = Math.round(s * lane.weight);

    if (name === "startup-data" && bestLane && !startupContext) continue;
    if (s > bestScore) { bestScore = s; bestLane = name; bestMatches = matches; }
  }
  return { lane: bestLane, score: bestScore, matches: bestMatches };
}

// --- Pay extraction (best-effort, only when the posting states it) ----------
const PAY_RE = /\$\s?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\s*(?:-|–|to)\s*\$?\s?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\s*(?:\/\s*(?:hr|hour|mo|month|wk|week|yr|year)|per\s+(?:hour|month|week|year)|hourly|monthly|annually)?|\$\s?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\s*(?:\/\s*(?:hr|hour|mo|month|wk|week|yr|year)|per\s+(?:hour|month|week|year)|hourly|monthly|annually)/i;

function extractPay(description) {
  if (!description) return null;
  const m = description.match(PAY_RE);
  return m ? m[0].replace(/\s+/g, " ").trim() : null;
}

// --- Applied seed matching (seen_log normalize_key shape) -------------------
function normalizeKey(company, role) {
  const norm = s => s.toLowerCase().replace(/\s+/g, " ").trim();
  return `${norm(company)}::${norm(role)}`;
}
const APPLIED_KEYS = new Set(APPLIED_SEED.map(a => normalizeKey(a.company, a.role)));
const APPLIED_COMPANIES = new Set(APPLIED_SEED.map(a => a.company.toLowerCase()));

function formatAge(postedAt) {
  if (!postedAt) return "unknown";
  const days = Math.floor((Date.now() - new Date(postedAt).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  if (days < 7) return `${days} days`;
  if (days < 14) return "1 week";
  if (days < 30) return `${Math.floor(days / 7)} weeks`;
  return `${Math.floor(days / 30)} months`;
}

export function normalizeAtsJobs(rawJobs) {
  return rawJobs.map(j => ({
    company: j.company,
    role: j.role,
    location: j.location || "Unknown",
    link: j.link,
    source: j.source,
    recruiterSearch: j.recruiterSearch,
    postedAt: j.postedAt,
    description: j.description || "",
    pay: j.pay || extractPay(j.description),
    age: formatAge(j.postedAt),
    ageDays: j.postedAt
      ? Math.floor((Date.now() - new Date(j.postedAt).getTime()) / 86400000)
      : 9999,
    noSponsorship: j.noSponsorship ?? false,
    usCitizenOnly: j.usCitizenOnly ?? false,
    advancedDegree: j.advancedDegree ?? /\bph\.?d\b|\bdoctoral\b/i.test(j.role),
  }));
}

/**
 * Full v2 pipeline: hard-filter, lane-score, attach CPT flag + applied state.
 * Returns { jobs, rejected } — jobs sorted by score desc, only lane-qualified.
 */
export function scoreAllJobs(jobs) {
  const kept = [];
  let rejected = 0;
  for (const job of jobs) {
    if (hardFilter(job)) { rejected++; continue; }
    const { lane, score, matches } = scoreJob(job);
    if (!lane) { rejected++; continue; }
    kept.push({
      ...job,
      lane,
      bestProfile: lane, // back-compat for dashboard components
      score,
      matches,
      cptFlag: sponsorshipFlag(job),
      seededApplied: APPLIED_KEYS.has(normalizeKey(job.company, job.role)),
      appliedCompany: APPLIED_COMPANIES.has(job.company.toLowerCase()),
    });
  }
  kept.sort((a, b) => b.score - a.score);
  // Array with attached metadata: v1 callers treat the result as the job
  // list, v2 destructures { jobs, rejected }. Both work.
  kept.jobs = kept;
  kept.rejected = rejected;
  return kept;
}

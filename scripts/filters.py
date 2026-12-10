"""
Job Radar v2 — hard-filter stage.

Runs BEFORE scoring in daily_digest.py. A posting that fails any check here is
rejected outright, no matter how well it keyword-matches. This is the main
slop fix vs v1, which scored everything against broad profiles at MIN_SCORE=15
and emailed counts of 149-244 "matches" a day.

Filter order (per the v2 target profile, research section 5):
  1. Sponsorship / work authorization — he is F-1 CPT. FLAG ONLY, never a
     hard reject (his call, 2026-12-10): postings that ban F-1/CPT/OPT or
     say no sponsorship still surface, tagged with sponsorship_flag(), because
     companies that say they won't sponsor often don't need to — Shopify said
     the same and still helped him get CPT. Apply anyway; we have a shot.
  2. Degree gate — he is BS-only (confirmed 2026-12-10; there is no MS lever).
     MS-only / MS-PhD / PhD-only postings are rejected.
  3. Graduation window — must include Dec 2027 (his BS graduation).
  4. Citizenship / clearance — reject (also his standing federal/defense skip).
  5. Internship check — interns only; senior/staff/full-time titles rejected.

Each check returns a short reason string, or None if the posting passes.
Checks are deliberately conservative: they only fire on clear wording, so a
posting with no sponsorship/degree/grad language at all passes to scoring.
"""

import re
from typing import Optional

from sources.base import Job, requires_blocked_auth, is_blocked_company

# ---------------------------------------------------------------------------
# 1. Sponsorship
# ---------------------------------------------------------------------------

# Companies whose live Summer 2027 postings hard-ban CPT/OPT/F-1 by name
# (research section 5). Matched as normalized substrings of the company name.
# Flagged in the digest, NOT rejected (see module docstring).
FLAGGED_COMPANIES = [
    "mastercard",       # DS posting: "students on an F1 visa (including CPT/OPT) are not eligible"
    "citizens",         # Citizens Bank: "not eligible for CPT, OPT, or visa sponsorship, now or in the future"
    "cvs",              # CVS Health: sponsorship ban expressly includes CPT/OPT/F-1 programs
    "new york life",    # NY Life programs: "not available to those authorized to work under OPT or CPT"
    "gm financial",     # ban expressly includes H1-B, OPT, STEM OPT, CPT, TN, J-1
    "verisk",           # requiring sponsorship "e.g. H1-B following CPT/OPT" fails basic requirements
]

_SPONSORSHIP_BAN_RE = re.compile(
    r"(not\s+eligible\s+for\s+[^.]{0,40}(cpt|opt|f-?1|sponsorship)"
    r"|(cpt|opt|f-?1)[^.]{0,50}not\s+(eligible|accepted|supported|authorized)"
    r"|(f-?1\s+visa|on\s+an?\s+f-?1)[^.]{0,60}not\s+eligible"
    r"|(cpt|opt|f-?1)\s+(is\s+)?not\s+(eligible|accepted|supported|authorized)"
    r"|not\s+(eligible|available)\s+for\s+[^.]{0,30}(cpt|opt)"
    r"|no\s+sponsorship[^.]{0,40}(future|at\s+this\s+time)"
    r"|will\s+not\s+[^.]{0,30}sponsor[^.]{0,40}future"
    r"|sponsorship\s+is\s+not\s+available"
    r"|unable\s+to\s+sponsor"
    r"|does\s+not\s+[^.]{0,20}sponsor"
    r"|without\s+(the\s+need\s+for\s+)?(visa\s+)?sponsorship"
    r"|not\s+require\s+sponsorship"
    r"|authorized\s+to\s+work[^.]{0,80}without\s+[^.]{0,20}sponsorship)",
    re.IGNORECASE,
)


def sponsorship_flag(job: Job) -> Optional[str]:
    """Return a display flag if the posting looks CPT/OPT/sponsorship-hostile,
    or None. This never rejects the posting (see module docstring) — the
    digest shows the flag so he applies with eyes open."""
    text = f"{job.role} {job.company} {job.location} {job.description or ''}"
    company = job.company.lower()
    if any(flagged in company for flagged in FLAGGED_COMPANIES):
        return "no CPT/OPT per company policy (flagged, still apply)"
    if job.no_sponsorship:
        return "no sponsorship per listing (flagged, still apply)"
    if _SPONSORSHIP_BAN_RE.search(text):
        return "posting says no CPT/OPT/sponsorship (flagged, still apply)"
    # v1's broad auth scan (no sponsorship / cannot sponsor / etc.) — except
    # when the match is really citizenship/clearance, which the citizenship
    # hard filter reports with its own reason.
    if requires_blocked_auth(job.role, text) and not _CITIZENSHIP_RE.search(text):
        return "sponsorship-hostile wording (flagged, still apply)"
    return None


# ---------------------------------------------------------------------------
# 2. Degree gate (BS-only candidate)
# ---------------------------------------------------------------------------

_BACHELOR_OK_RE = re.compile(
    r"(bachelor|undergraduate|undergrad|b\.s\.|b\.a\.|bs/ba|bs degree|ba degree)",
    re.IGNORECASE,
)

_PHD_GATE_RE = re.compile(
    r"(\bph\.?\s?d\.?\b|doctoral|doctorate)",
    re.IGNORECASE,
)

_MS_GATE_RE = re.compile(
    r"((pursuing|enrolled\s+in|working\s+toward|completing|current(ly)?|candidate\s+for)"
    r"[^.]{0,30}(master|m\.s\.|graduate\s+(degree|program|studies))"
    r"|master'?s\s+(degree\s+)?(is\s+)?(required|only)"
    r"|(must\s+have|requires?|required:?)\s+(a\s+)?master'?s"
    r"|graduate\s+students\s+only"
    r"|for\s+graduate\s+students"
    r"|graduate\s+(degree|program)\s+(required|only))",
    re.IGNORECASE,
)


def _degree_reject(text: str) -> Optional[str]:
    """Reject MS-only / PhD-only postings. If the posting also names Bachelor's
    or undergraduate eligibility, it passes — 'Bachelor's and/or Master's' is
    a go, 'pursuing a Master's' alone is not."""
    if _BACHELOR_OK_RE.search(text):
        return None
    if _PHD_GATE_RE.search(text):
        return "degree_phd_only"
    if _MS_GATE_RE.search(text):
        return "degree_ms_only"
    return None


# ---------------------------------------------------------------------------
# 3. Graduation window — candidate graduates December 2027
# ---------------------------------------------------------------------------

_CANDIDATE_GRAD = (2027, 12)  # (year, month)

_MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
    "january": 1, "february": 2, "march": 3, "april": 4, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10,
    "november": 11, "december": 12,
    "spring": 5, "summer": 8, "fall": 12, "autumn": 12, "winter": 1,
}

_MONTH_ALT = "|".join(sorted(_MONTHS, key=len, reverse=True))

# "graduating between May 2027 and June 2028" / "graduating Dec 2027 - Aug 2028"
_GRAD_RANGE_RE = re.compile(
    r"graduat\w*[^.]{0,30}?(?:between\s+|from\s+)?"
    r"(?:(" + _MONTH_ALT + r")\s+)?(20\d{2})\s*(?:and|to|through|-|–)\s*"
    r"(?:(" + _MONTH_ALT + r")\s+)?(20\d{2})",
    re.IGNORECASE,
)

# "class of 2028"
_CLASS_OF_RE = re.compile(r"class\s+of\s+(20\d{2})", re.IGNORECASE)

# single-date graduation mentions, e.g. "graduating in May 2028",
# "graduation date by June 2027", "expected to graduate December 2027"
_GRAD_SINGLE_RE = re.compile(
    r"graduat\w*[^.]{0,45}?(by\s+|before\s+|in\s+|on\s+|of\s+)?"
    r"(" + _MONTH_ALT + r")\s+(20\d{2})",
    re.IGNORECASE,
)


def _grad_window_reject(text: str) -> Optional[str]:
    cy, cm = _CANDIDATE_GRAD

    m = _GRAD_RANGE_RE.search(text)
    if m:
        start = (int(m.group(2)), _MONTHS.get((m.group(1) or "jan").lower(), 1))
        end = (int(m.group(4)), _MONTHS.get((m.group(3) or "dec").lower(), 12))
        if (cy, cm) < start or (cy, cm) > end:
            return "grad_window_excludes_dec_2027"
        return None

    m = _CLASS_OF_RE.search(text)
    if m:
        year = int(m.group(1))
        # A single class-year cohort that isn't his: class of 2026 (too early)
        # or class of 2028/2029 (a different, later cohort) excludes him.
        if year != 2027:
            return "grad_window_class_year"
        return None

    m = _GRAD_SINGLE_RE.search(text)
    if m:
        prefix = (m.group(1) or "").strip().lower()
        when = (int(m.group(3)), _MONTHS.get(m.group(2).lower(), 6))
        if prefix in ("by", "before"):
            # Deadline phrasing: "graduating by May 2028" includes him if the
            # deadline is on/after Dec 2027; "by June 2027" does not.
            if when < (cy, cm):
                return "grad_window_deadline_before_dec_2027"
        else:
            # Exact-cohort phrasing: "graduating in May 2028" names a cohort
            # that isn't his (Spring 2028-only windows are a reject per spec).
            if when != (cy, cm):
                return "grad_window_other_cohort"
    return None


# ---------------------------------------------------------------------------
# 4. Citizenship / clearance
# ---------------------------------------------------------------------------

_CITIZENSHIP_RE = re.compile(
    r"(u\.?s\.?\s*citizen|citizenship\s+(is\s+)?required|must\s+be\s+a\s+citizen"
    r"|security\s+clearance|active\s+(secret|top\s+secret)|ts/sci|polygraph"
    r"|\bitar\b|export\s+control)",
    re.IGNORECASE,
)


def _citizenship_reject(job: Job, text: str) -> Optional[str]:
    if job.us_citizen_only:
        return "citizenship_flag"
    if _CITIZENSHIP_RE.search(text):
        return "citizenship_or_clearance_wording"
    if is_blocked_company(job.company):  # defense/govt contractors from base.py
        return "citizenship_defense_company"
    return None


# ---------------------------------------------------------------------------
# 5. Internship check
# ---------------------------------------------------------------------------

_SENIOR_TITLE_RE = re.compile(
    r"\b(senior|sr\.?|staff|principal|lead|manager|mgr|director|head|vp|"
    r"architect|distinguished|expert)\b",
    re.IGNORECASE,
)

_INTERN_TITLE_RE = re.compile(
    r"\b(intern(ship)?|co-?op|fellow(ship)?|apprentice(ship)?)\b",
    re.IGNORECASE,
)


def _internship_reject(job: Job) -> Optional[str]:
    title = job.role
    if _SENIOR_TITLE_RE.search(title):
        return "not_internship_senior_title"
    if not _INTERN_TITLE_RE.search(title):
        return "not_internship_title"
    return None


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def hard_filter(job: Job) -> Optional[str]:
    """Return a reject-reason string, or None if the posting passes all gates.

    Runs on role + company + location + description text. Sources that don't
    supply a description (Simplify, The Muse) are filtered on title/company
    signals plus their pre-set flags — conservative by design.
    """
    text = f"{job.role} {job.company} {job.location} {job.description or ''}"

    # Sponsorship/CPT is deliberately NOT here — it is flag-only.
    for check in (
        lambda: _degree_reject(text),
        lambda: _grad_window_reject(text),
        lambda: _citizenship_reject(job, text),
        lambda: _internship_reject(job),
    ):
        reason = check()
        if reason:
            return reason
    return None

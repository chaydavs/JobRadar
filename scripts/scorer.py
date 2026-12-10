import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from typing import Tuple, List
from profiles import LANE_PROFILES, BONUS_KEYWORDS
from sources.base import Job

# A lane only qualifies if the posting's TITLE fits the lane (title pattern)
# or the text carries at least this many of the lane's distinctive keywords.
# This is what stops generic keyword soup from qualifying a role for a lane
# it doesn't belong to.
MIN_KEYWORD_HITS = 3
TITLE_PATTERN_BONUS = 15


def score(job: Job) -> Tuple[str, int, List[str]]:
    """Return (best_lane_name, score, matched_keywords) for a job.

    Scores role + company + location + description. Returns ("", 0, []) when
    no lane qualifies — the caller treats that as below-bar, not as a match.
    """
    title = job.role.lower()
    company = job.company.lower()
    text = f"{job.role} {job.company} {job.location} {job.description or ''}".lower()

    best_lane = ""
    best_score = 0
    best_matches: List[str] = []

    for name, lane in LANE_PROFILES.items():
        # quant-data requires a trading/finance company context.
        context = lane.get("company_context")
        if context and not any(c in company for c in context):
            continue

        title_hit = any(p in title for p in lane["title_patterns"])
        matches = [kw for kw in lane["keywords"] if kw in text]
        if not title_hit and len(matches) < MIN_KEYWORD_HITS:
            continue

        s = 10 * len(matches)
        if title_hit:
            s += TITLE_PATTERN_BONUS
        for kw in BONUS_KEYWORDS:
            if kw in text:
                s += 3
        if "intern" in title:
            s += 5
        s = round(s * lane["weight"])

        if s > best_score:
            best_score = s
            best_lane = name
            best_matches = matches

    return best_lane, best_score, best_matches

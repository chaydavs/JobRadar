"""
Recruiter outreach helpers.

ATS APIs do not expose recruiter contact info, so we generate:
  1. A LinkedIn people-search deep-link for recruiters/talent at the company
  2. A personalized cold-outreach draft message

Future: plug an email-finder API (Hunter.io / Apollo) into find_recruiter_email().
"""

from urllib.parse import quote


def linkedin_recruiter_search(company: str) -> str:
    """Deep-link to LinkedIn people search for recruiters at a company."""
    query = f'{company} (recruiter OR "talent acquisition" OR "university recruiting")'
    return f"https://www.linkedin.com/search/results/people/?keywords={quote(query)}&origin=GLOBAL_SEARCH_HEADER"


def draft_message(role: str, company: str, matches: list) -> str:
    """Short, personalized cold-outreach note Chay can paste into LinkedIn/email."""
    skills = ", ".join(matches[:3]) if matches else "ML and full-stack engineering"
    return (
        f"Hi! I'm Chay, a Computational Modeling & Data Analytics student at Virginia Tech. "
        f"I just applied to the {role} role at {company} and wanted to reach out directly. "
        f"My background is a strong match — {skills} — and I'd love to share why I think "
        f"I'd be a great fit. Would you have a few minutes to connect? Thanks!"
    )


def find_recruiter_email(company: str):
    """Stub for a future email-finder API integration. Returns None for now."""
    return None


# ---------------------------------------------------------------------------
# v2 — outreach targets (Lane 0 startups, plus VT professors / labs /
# institutes). Reach-outs are a first-class output of the radar, not just
# postings: a founder or professor conversation can create a role that was
# never posted. These helpers turn a list of target organizations/people into
# pitch drafts in Chay's established style:
#   short, simple language; say what he finds interesting about THEM
#   specifically; offer help; show his value prop; do NOT lead with a
#   hiring ask; no mentoring line; no em dashes.
# ---------------------------------------------------------------------------

# One breath, reused across pitches. Keep it factual and short.
VALUE_PROP = (
    "I'm a Product Data Science intern at Shopify R&D, where I built the "
    "metrics framework my team uses to measure performance and impact. "
    "Before that I shipped a production geospatial data pipeline, did NLP "
    "research, and built products with real users, so I can help with "
    "instrumentation, metrics, pipelines, dashboards, or ML end to end."
)

# What kind of help to offer, by target type. Concrete beats generic.
_HELP_OFFERS = {
    "startup": "setting up your first metrics and dashboards, instrumenting the product, or building a data pipeline",
    "professor": "automating the manual parts of your research workflow in Python, cleaning and structuring your data, or building a small tool your students can use",
    "lab": "building data pipelines, running model evaluations, or turning research code into something reusable",
    "institute": "analyzing program data, building dashboards for reporting, or automating recurring data work",
}


def draft_pitch(target: dict) -> str:
    """Draft one short pitch for an outreach target.

    target keys:
      name     — person to address, e.g. "Dr. Midura" (optional)
      org      — organization / lab / company name (required)
      type     — "startup" | "professor" | "lab" | "institute"
      interest — the specific thing he finds interesting about them
                 (required for a good draft; a placeholder is used if absent)
    """
    org = target.get("org", "your team")
    ttype = target.get("type", "startup")
    greeting = f"Hi {target['name']}, " if target.get("name") else "Hi, "
    interest = target.get("interest") or f"what you're building at {org}"
    help_offer = _HELP_OFFERS.get(ttype, _HELP_OFFERS["startup"])
    return (
        f"{greeting}I'm Chay, a data science student at Virginia Tech. "
        f"I've been following {interest}, and it got me thinking about the "
        f"data side of the work. {VALUE_PROP} "
        f"If it would help, I'd be glad to pitch in on {help_offer}. "
        f"Happy to share examples of similar work I've done. Either way, "
        f"keep up the great work."
    )


def build_outreach_targets(targets: list) -> list:
    """Turn raw target dicts into digest-ready outreach target dicts.

    Input items: {org, name?, type, interest?, link?}
    Output items carry everything a later digest/UI needs: who, why them,
    the drafted pitch, a LinkedIn people-search link for finding the right
    person, and status fields for tracking (draft only — nothing is sent).
    """
    out = []
    for t in targets:
        org = t.get("org", "")
        out.append({
            "org": org,
            "person": t.get("name", ""),
            "type": t.get("type", "startup"),
            "interest": t.get("interest", ""),
            "link": t.get("link", ""),
            "pitch": draft_pitch(t),
            "value_prop": VALUE_PROP,
            "find_person_url": linkedin_recruiter_search(org) if org else "",
            "status": "draft",  # draft -> approved -> sent (manual only)
        })
    return out


# One worked example, using the professor pattern from his own history:
# a VT history professor who paid him well to build a Python workflow.
WORKED_EXAMPLE_TARGETS = [
    {
        "org": "Virginia Tech Department of History",
        "name": "Dr. Midura",
        "type": "professor",
        "interest": "your work bringing digital methods into history research",
        "link": "",
    },
    {
        "org": "Example Robotics (placeholder startup)",
        "name": "",
        "type": "startup",
        "interest": "how you're using robot data to improve retail inventory accuracy",
        "link": "",
    },
]

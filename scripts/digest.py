"""Email HTML builder for the Job Radar digest.

The email is a short, high-bar list: at most 5 picks, fresh roles first,
with the headline counting exactly the roles listed (same number as the
subject line). It points at the dashboard for the wider pool. Surfaced
roles go into the seen log, so picks don't repeat day after day.
"""

from typing import List


_SOURCE_LABELS = {
    "simplify": "SimplifyJobs",
    "greenhouse": "Greenhouse",
    "ashby": "Ashby",
    "oracle": "Oracle",
    "jobspy": "Indeed",
    "muse": "The Muse",
}


def _plural(n: int, singular: str, plural: str = None) -> str:
    return f"{n} {singular}" if n == 1 else f"{n} {plural or singular + 's'}"


def _teaser_row(j: dict) -> str:
    source_label = _SOURCE_LABELS.get(j["source"], j["source"])
    # CPT/sponsorship flag: shown, never hidden or auto-rejected — companies
    # that say they won't sponsor often still work out for CPT (Shopify did).
    cpt_badge = ""
    if j.get("cpt_flag"):
        cpt_badge = (
            f'<div style="margin-top:4px;"><span style="background:#F59E0B22;'
            f'color:#F59E0B;padding:2px 8px;border-radius:4px;font-size:11px;'
            f'font-weight:600;">⚠ {j["cpt_flag"]}</span></div>'
        )
    return f"""
        <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #1e1e34;">
                <div style="font-weight:700;color:#e8e8f0;font-size:14px;">{j['role']}</div>
                <div style="color:#a0a0b8;font-size:13px;">{j['company']} · {j['location']}</div>
                <div style="margin-top:3px;">
                    <span style="background:{j['profile_color']}22;color:{j['profile_color']};padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;">{j['profile']}</span>
                    <span style="color:#8B5CF6;font-size:11px;margin-left:6px;">{j['score']}pts</span>
                    <span style="color:#404060;font-size:10px;margin-left:6px;">{source_label}</span>
                </div>
                {cpt_badge}
            </td>
        </tr>"""


def build_html(picks: List[dict], total_matches: int, date_str: str, dashboard_url: str,
               fresh_count: int = None) -> str:
    """Build the daily digest email.

    picks         — the capped, score-sorted roles actually listed in the email
    total_matches — all qualifying roles from the wider backfill window (~past week)
    dashboard_url — where the "Open Dashboard" button points
    fresh_count   — how many of the picks were posted within the fresh window

    Headline counts the picks in the email, matching the subject line. (The
    first v2 digest headlined the uncapped fresh count in the subject while
    listing 5 roles — the v1 slop-count problem in a new costume.)
    """
    if fresh_count is None:
        fresh_count = len(picks)

    headline = f"{_plural(len(picks), 'new match', 'new matches')} picked for you today"
    if fresh_count < len(picks):
        headline += f" ({fresh_count} posted in the last 24h)"
    sub = f"{_plural(total_matches, 'matching role')} on your dashboard right now"

    teaser = ""
    if picks:
        teaser = f"""
        <p style="color:#606078;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;margin:24px 0 6px;">Today's picks</p>
        <table style="width:100%;border-collapse:collapse;">{''.join(_teaser_row(j) for j in picks[:5])}</table>"""

    return f"""
    <div style="font-family:'Segoe UI',Arial,sans-serif;background:#0f0f1a;color:#e8e8f0;padding:28px 24px;max-width:600px;margin:0 auto;">
        <h1 style="font-size:22px;margin:0 0 4px;">🎯 Job Radar — {date_str}</h1>
        <p style="color:#8B5CF6;font-size:16px;font-weight:700;margin:12px 0 2px;">{headline}</p>
        <p style="color:#a0a0b8;font-size:13px;margin:0 0 20px;">{sub}</p>

        <a href="{dashboard_url}" style="display:inline-block;background:#8B5CF6;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-size:15px;font-weight:700;">Open Dashboard →</a>
        {teaser}

        <p style="color:#606078;font-size:11px;margin-top:26px;line-height:1.5;">
            Filter by age, profile, and score on the dashboard — it's always current.<br>
            Sources: SimplifyJobs · Greenhouse · Ashby · Oracle · Indeed · The Muse
        </p>
    </div>
    """

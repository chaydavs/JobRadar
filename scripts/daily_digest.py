#!/usr/bin/env python3
"""
Job Radar — Daily email digest of new internship matches.
Runs via GitHub Actions cron at 8am ET.

v2 pipeline (2026-12-10): hard filters BEFORE scoring (filters.py), lane
scoring instead of the v1 profile soup (profiles.py / scorer.py), dedup
against the persistent seen log (seen_log.py), and a high bar: at most
MAX_DIGEST_ROLES roles per email, and NO email at all when nothing
qualifies. v1 emailed counts of 149-244 low-bar matches a day; v2 would
rather send nothing.

Sources (all return real posting timestamps):
  - SimplifyJobs — Summer2026-Internships GitHub README (high volume)
  - Greenhouse   — public job board API (curated company list, no key)
  - Ashby        — public job board API (curated company list, no key)
  - Oracle       — Recruiting Cloud CE API for enterprise/finance tenants (no key)
  - jobspy       — scrapes Indeed (requires: pip install python-jobspy)
  - The Muse     — free API, no key needed
"""

import os
import re
import subprocess
import sys
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from zoneinfo import ZoneInfo

# Ensure scripts/ is on the path for sibling imports
sys.path.insert(0, os.path.dirname(__file__))

from sources import greenhouse, ashby, muse, simplify, oracle
from sources.jobspy_source import fetch as fetch_jobspy
from scorer import score
from digest import build_html
from profiles import LANE_PROFILES
from filters import hard_filter, sponsorship_flag
import seen_log
from outreach import linkedin_recruiter_search, draft_message


def send_email(html_content: str, recipient: str, subject: str) -> bool:
    sender = os.environ.get("GMAIL_ADDRESS")
    password = os.environ.get("GMAIL_APP_PASSWORD")

    if not sender or not password:
        print("No Gmail credentials — printing to stdout:\n")
        print(html_content)
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = recipient
    msg.attach(MIMEText(html_content, "html"))

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(sender, password)
            server.sendmail(sender, recipient, msg.as_string())
        print(f"Email sent to {recipient}")
        return True
    except Exception as e:
        print(f"Email failed: {e}")
        return False


FRESH_DAYS = 1          # "new in the last 24h" window shown in the email headline
BACKFILL_DAYS = 7       # wider pool counted as "on your dashboard right now"
DEFAULT_DASHBOARD_URL = "https://job-radar-eta.vercel.app"
# v2 bar: v1 shipped at MIN_SCORE=15 and emailed everything. Default is now
# a genuinely high lane score, and the digest is capped.
DEFAULT_MIN_SCORE = 40
MAX_DIGEST_ROLES = 5    # hard cap on roles per digest email
SEND_HOUR_ET = 8        # digest lands at 8 AM America/New_York, year-round


def commit_back_seen_log() -> None:
    """Persist scripts/seen_log.json from a GitHub Actions run.

    Each Actions run starts from a fresh checkout, so without this the seen
    log forgets everything between days and roles repeat. actions/checkout
    leaves push credentials in the local git config, so a plain git push
    works when the workflow token has contents: write. Best-effort only:
    a failed commit-back must never fail the digest itself.
    """
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return
    path = seen_log.seen_log_path()
    try:
        def git(*args):
            return subprocess.run(["git", *args], capture_output=True, text=True, timeout=120)

        git("config", "user.name", "github-actions[bot]")
        git("config", "user.email", "github-actions[bot]@users.noreply.github.com")
        git("add", path)
        if git("diff", "--staged", "--quiet").returncode == 0:
            print("Seen log unchanged; nothing to commit back.")
            return
        git("commit", "-m", "chore: update seen log from daily digest [skip ci]")
        push = git("push")
        if push.returncode != 0:
            # Feed workflow may have pushed in the meantime; rebase and retry once.
            git("pull", "--rebase")
            push = git("push")
        if push.returncode == 0:
            print("Seen log committed back to the repo.")
        else:
            print(f"WARNING: seen-log commit-back failed: {push.stderr.strip()[:300]}")
            print("Surfaced roles may repeat tomorrow until this is fixed "
                  "(workflow token needs contents: write).")
    except Exception as e:
        print(f"WARNING: seen-log commit-back errored: {e}")


def main():
    # Send-time guard: GitHub cron is UTC-only and can't follow DST. The
    # workflow currently fires 12:00 UTC only (7 AM EST in winter, 8 AM EDT
    # in summer) because the GitHub App lacks Workflows permission to edit
    # daily-radar.yml. Accept the 7 or 8 AM ET firing so the digest never
    # silently dies; once the workflow gains the second cron (13:00 UTC)
    # plus contents: write, tighten this to SEND_HOUR_ET only. The
    # last_digest_date check below prevents a double-send if both firings
    # ever run on the same day. Manual workflow_dispatch always proceeds.
    if os.environ.get("GITHUB_EVENT_NAME") == "schedule":
        now_et = datetime.now(ZoneInfo("America/New_York"))
        if now_et.hour not in (SEND_HOUR_ET - 1, SEND_HOUR_ET):
            print(f"Scheduled firing at {now_et:%H:%M} ET is outside the "
                  f"morning slot; skipping.")
            return

    # "New" window (default 1d); we still scan a wider pool to report the dashboard total.
    fresh_days = int(os.environ.get("MAX_AGE_DAYS", str(FRESH_DAYS)))
    recipient = os.environ.get("RECIPIENT_EMAIL", "chay@vt.edu")
    # Clamp to the v2 bar: the workflow still carried v1's MIN_SCORE=15 env
    # at go-live, which let 71 roles "qualify" in the first digest. The env
    # may raise the bar, never lower it below the v2 default.
    min_score = max(int(os.environ.get("MIN_SCORE", str(DEFAULT_MIN_SCORE))),
                    DEFAULT_MIN_SCORE)
    dashboard_url = os.environ.get("DASHBOARD_URL", DEFAULT_DASHBOARD_URL)

    print(f"Job Radar — {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    print(f"Config: new≤{fresh_days}d  pool≤{BACKFILL_DAYS}d  min_score={min_score}  recipient={recipient}")
    print(f"Dashboard: {dashboard_url}\n")

    # --- Fetch a wide pool (up to BACKFILL_DAYS); we prefer fresh but backfill if sparse ---
    print("Fetching sources...")
    all_jobs = []

    print("[1/6] SimplifyJobs")
    all_jobs += simplify.fetch(BACKFILL_DAYS)

    print("[2/6] Greenhouse")
    all_jobs += greenhouse.fetch(BACKFILL_DAYS)

    print("[3/6] Ashby")
    all_jobs += ashby.fetch(BACKFILL_DAYS)

    print("[4/6] Oracle")
    all_jobs += oracle.fetch(BACKFILL_DAYS)

    print("[5/6] jobspy (Indeed)")
    all_jobs += fetch_jobspy(BACKFILL_DAYS)

    print("[6/6] The Muse")
    all_jobs += muse.fetch(BACKFILL_DAYS)

    print(f"\nTotal roles (≤{BACKFILL_DAYS}d): {len(all_jobs)}")

    # --- Stage 1 (v2): hard filters BEFORE scoring ---
    # Degree gates, graduation windows, citizenship/clearance, and
    # non-internship titles are rejected outright — no score can save them.
    # Sponsorship/CPT hostility is FLAG-ONLY (his call, 2026-12-10): those
    # roles still surface, tagged, because "we won't sponsor" often still
    # works out for CPT. Reasons are counted so a run log shows where the
    # pool went.
    reject_counts = {}
    passed = []
    for job in all_jobs:
        reason = hard_filter(job)
        if reason:
            reject_counts[reason] = reject_counts.get(reason, 0) + 1
            continue
        passed.append(job)
    print(f"\nHard filters: {len(passed)}/{len(all_jobs)} passed")
    for reason, n in sorted(reject_counts.items(), key=lambda kv: -kv[1]):
        print(f"  rejected {n:4d}  {reason}")

    # --- Stage 2: dedup within the batch + against the persistent seen log ---
    log = seen_log.load()
    today_et = datetime.now(ZoneInfo("America/New_York")).date().isoformat()
    if (os.environ.get("GITHUB_EVENT_NAME") == "schedule"
            and log.get("last_digest_date") == today_et):
        print(f"Digest already sent today ({today_et} ET); skipping.")
        return
    batch_keys = set()
    deduped_jobs = []
    n_seen = 0
    for job in passed:
        key = seen_log.normalize_key(job.company, job.role)
        if key in batch_keys:
            continue
        batch_keys.add(key)
        if seen_log.is_seen(log, job.company, job.role):
            n_seen += 1
            continue
        deduped_jobs.append(job)
    if n_seen:
        print(f"Seen log: skipped {n_seen} already-surfaced/applied role(s)")

    # --- Stage 3: lane scoring with a high bar ---
    scored = []
    for job in deduped_jobs:
        lane_name, job_score, matches = score(job)
        if not lane_name or job_score < min_score:
            continue

        lane = LANE_PROFILES[lane_name]
        scored.append({
            "role": job.role,
            "company": job.company,
            "location": job.location,
            "link": job.link,
            "age_days": job.age_days,
            "source": job.source,
            "profile": lane_name,
            "profile_color": lane["color"],
            "score": job_score,
            "matches": matches,
            "flag": job.us_citizen_only,
            "cpt_flag": sponsorship_flag(job),
            "recruiter_link": linkedin_recruiter_search(job.company),
            "draft": draft_message(job.role, job.company, matches),
        })

    scored.sort(key=lambda x: x["score"], reverse=True)

    # The digest is a short, high-bar list — fresh roles first, capped at
    # MAX_DIGEST_ROLES. Zero qualifying roles means NO email (v1 emailed a
    # check-in anyway; that was part of the slop).
    fresh = [j for j in scored if j["age_days"] <= fresh_days]
    picks = (fresh + [j for j in scored if j not in fresh])[:MAX_DIGEST_ROLES]

    print(f"\nQualifying (filters + ≥{min_score}pts): {len(scored)} ({len(fresh)} new ≤{fresh_days}d)")
    for j in picks:
        flag_note = f"  ⚠ {j['cpt_flag']}" if j.get("cpt_flag") else ""
        print(f"  [PICK] [{j['score']}pts] [{j['profile']}] [{j['source']}] {j['role']} @ {j['company']}{flag_note}")

    if not picks:
        print("\nNo qualifying roles today. No email sent.")
        return

    date_str = datetime.now(ZoneInfo("America/New_York")).strftime("%b %d, %Y")
    # Subject counts what is actually in the email (the capped picks), not
    # every fresh qualifier — the first v2 digest said "71 new matches" in
    # the subject over a 5-role body, which read like the v1 slop counts.
    plural = "es" if len(picks) != 1 else ""
    subject = f"🎯 Job Radar — {len(picks)} new match{plural} today ({date_str})"
    fresh_picks = sum(1 for j in picks if j["age_days"] <= fresh_days)
    html = build_html(picks, len(scored), date_str, dashboard_url,
                      fresh_count=fresh_picks)
    if send_email(html, recipient, subject):
        # Only record roles that were actually emailed, so a failed send
        # doesn't permanently bury a good role in the seen log.
        for j in picks:
            seen_log.mark_seen(log, j, status="surfaced")
        log["last_digest_date"] = today_et
        seen_log.save(log)
        print(f"Seen log updated with {len(picks)} surfaced role(s).")
        commit_back_seen_log()


if __name__ == "__main__":
    main()

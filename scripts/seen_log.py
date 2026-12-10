"""
Job Radar v2 — seen log.

Persists every role the digest has surfaced (and, when seeded by hand, every
role already applied to) in scripts/seen_log.json, keyed by normalized
company+role — the same normalization v1 used for in-batch dedup. A role in
the log is never surfaced again: v1 re-pitched roles he had already filed
because nothing remembered them across runs.

Entry shape:
    {
      "version": 1,
      "entries": {
        "<company>::<role>": {
          "company": "...", "role": "...", "link": "...",
          "status": "surfaced" | "applied",
          "lane": "product-ds",
          "score": 85,
          "first_seen": "2026-12-10"
        }
      }
    }

To seed applications: add entries with status "applied" (by hand or from an
application log) — the digest checks the same keys either way.

NOTE on persistence: in GitHub Actions each run starts from a fresh checkout,
so save() writes only last within that run unless the workflow commits the
file back. Wiring that commit-back step is a follow-up (the workflow files
can't be edited by the GitHub connector — separate Workflows permission).
Locally / on any persistent runner, the log works as-is.
"""

import json
import os
import re
from datetime import date
from typing import Dict

_DEFAULT_PATH = os.path.join(os.path.dirname(__file__), "seen_log.json")


def seen_log_path() -> str:
    return os.environ.get("SEEN_LOG_PATH", _DEFAULT_PATH)


def normalize_key(company: str, role: str) -> str:
    c_key = re.sub(r"\W+", "", company.lower())
    r_key = re.sub(r"\W+", "", role.lower())[:50]
    return f"{c_key}::{r_key}"


def load() -> Dict:
    path = seen_log_path()
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("entries"), dict):
            return data
    except (FileNotFoundError, json.JSONDecodeError):
        pass
    return {"version": 1, "entries": {}}


def save(data: Dict) -> None:
    path = seen_log_path()
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, sort_keys=True)
        f.write("\n")


def is_seen(data: Dict, company: str, role: str) -> bool:
    return normalize_key(company, role) in data.get("entries", {})


def mark_seen(data: Dict, job_dict: dict, status: str = "surfaced") -> str:
    """Record a surfaced (or applied) role. job_dict uses the digest's keys."""
    key = normalize_key(job_dict["company"], job_dict["role"])
    data.setdefault("entries", {})[key] = {
        "company": job_dict["company"],
        "role": job_dict["role"],
        "link": job_dict.get("link", ""),
        "status": status,
        "lane": job_dict.get("profile", ""),
        "score": job_dict.get("score", 0),
        "first_seen": date.today().isoformat(),
    }
    return key

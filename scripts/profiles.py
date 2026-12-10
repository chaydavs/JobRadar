# Job Radar v2 — lane profiles.
#
# Replaces the v1 five-profile keyword soup (AI/ML, SWE, BI & Ops, ... scored
# against title+company+location only, at MIN_SCORE=15) with the four lanes
# from the v2 target profile. A posting must fit a LANE — matching the lane's
# title patterns and its working language — not just contain generic keywords.
#
#   startup-data : data roles at startups; also used to score outreach-target
#                  companies (funding + hiring + data-relevant product)
#   product-ds   : product data science / product analytics (core lane)
#   data-eng     : data engineering internships
#   quant-data   : data-heavy quant research / DS-on-desk roles
#
# Keep keywords specific. Generic terms ("data", "analysis", "python") are
# deliberately sparse here — lane identity comes from title_patterns plus
# the lane's distinctive vocabulary.

LANE_PROFILES = {
    "startup-data": {
        "color": "#F97316",
        "weight": 1.0,
        # Scored mainly on companies/outreach targets; for postings, a data
        # title at an early-stage company. Title patterns are shared with the
        # other lanes, so this lane wins on startup-context keywords.
        "title_patterns": [
            "data scientist", "data science", "data analyst", "data engineer",
            "analytics", "machine learning", "ml engineer", "ai engineer",
            "founding", "first data",
        ],
        "keywords": [
            "startup", "early-stage", "early stage", "seed", "series a",
            "series b", "founding team", "first data hire", "wear many hats",
            "0 to 1", "0→1", "greenfield", "end to end", "end-to-end",
            "full stack data", "instrumentation", "product analytics",
            "growth analytics", "funnel", "activation", "retention",
        ],
    },
    "product-ds": {
        "color": "#8B5CF6",
        "weight": 1.0,
        "title_patterns": [
            "data scientist, product", "data scientist - product",
            "product data scientist", "product analytics", "product analyst",
            "data scientist", "data science", "growth data", "data analyst",
        ],
        "keywords": [
            "metric systems", "metrics framework", "define success metrics",
            "success metrics", "experimentation", "a/b testing", "ab testing",
            "experiment design", "causal inference", "launch", "product strategy",
            "product decisions", "product development", "deep-dive", "deep dive",
            "data mining", "forecast", "trade-offs", "tradeoffs",
            "cross-functional", "product manager", "stakeholder",
            "hypothesis testing", "regression", "statistical analysis",
            "event tracking", "instrumentation", "data quality", "kpi",
            "dashboards", "storytelling", "insights", "optimisation",
            "optimization",
        ],
    },
    "data-eng": {
        "color": "#06B6D4",
        "weight": 0.95,
        "title_patterns": [
            "data engineer", "data engineering", "analytics engineer",
            "data platform", "etl", "data infrastructure",
        ],
        "keywords": [
            "etl", "elt", "spark", "airflow", "dbt", "kafka", "snowflake",
            "bigquery", "redshift", "databricks", "data pipeline", "pipelines",
            "data warehouse", "data lake", "orchestration", "streaming",
            "batch processing", "ingestion", "dimensional modelling",
            "dimensional modeling", "geospatial", "satellite", "aws",
            "ecs", "fargate", "docker", "postgres", "postgresql", "sql",
        ],
    },
    "quant-data": {
        "color": "#10B981",
        "weight": 1.0,
        "title_patterns": [
            "quantitative researcher", "quantitative research",
            "quant researcher", "quantitative strategy", "quantitative analyst",
            "algorithm development", "quantitative developer",
            "data scientist",  # trading-firm DS roles title themselves this
        ],
        "keywords": [
            "probability", "expected value", "backtesting", "backtest",
            "alpha", "signal", "signals", "systematic", "market data",
            "alternative data", "econometrics", "time series", "stochastic",
            "statistical arbitrage", "pricing risk", "predictive models",
            "predictive modeling", "machine learning", "large datasets",
            "vast datasets", "research project", "model performance",
            "performance monitoring", "trading", "markets", "portfolio",
            "pandas", "numpy",
        ],
        # Quant-data only counts at finance/trading firms — the same words at
        # a consumer-tech company belong to product-ds. Company must match
        # one of these (substring, lowercase) for the lane to qualify.
        "company_context": [
            "trading", "capital", "securities", "hedge", "quant",
            "millennium", "citadel", "hudson river", "hrt", "two sigma",
            "jane street", "susquehanna", "sig", "optiver", "imc", "drw",
            "jump", "akuna", "five rings", "point72", "point 72",
            "tower research", "virtu", "flow traders", "wolverine",
            "geneva trading", "belvedere", "transmarket", "vatic",
        ],
    },
}

# Back-compat alias: v1 code imported RESUME_PROFILES. v2 code should use
# LANE_PROFILES; the alias keeps any other importer working.
RESUME_PROFILES = LANE_PROFILES

# Small cross-lane bonuses (kept from v1, trimmed).
BONUS_KEYWORDS = [
    "remote", "python", "sql", "aws", "startup",
]

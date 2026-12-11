/**
 * Job Radar v2 lane profiles — JS mirror of scripts/profiles.py.
 * Keep in sync with the Python digest: same lanes, title patterns, keywords,
 * weights, and quant company-context gate. CPT/sponsorship is flag-only.
 */
export const LANE_PROFILES = {
  "startup-data": {
    "color": "#F97316",
    "weight": 1.0,
    "title_patterns": [
      "data scientist",
      "data science",
      "data analyst",
      "data engineer",
      "analytics",
      "machine learning",
      "ml engineer",
      "ai engineer",
      "founding",
      "first data"
    ],
    "keywords": [
      "startup",
      "early-stage",
      "early stage",
      "seed",
      "series a",
      "series b",
      "founding team",
      "first data hire",
      "wear many hats",
      "0 to 1",
      "0\u21921",
      "greenfield",
      "end to end",
      "end-to-end",
      "full stack data",
      "instrumentation",
      "product analytics",
      "growth analytics",
      "funnel",
      "activation",
      "retention"
    ]
  },
  "product-ds": {
    "color": "#8B5CF6",
    "weight": 1.0,
    "title_patterns": [
      "data scientist, product",
      "data scientist - product",
      "product data scientist",
      "product analytics",
      "product analyst",
      "data scientist",
      "data science",
      "growth data",
      "data analyst"
    ],
    "keywords": [
      "metric systems",
      "metrics framework",
      "define success metrics",
      "success metrics",
      "experimentation",
      "a/b testing",
      "ab testing",
      "experiment design",
      "causal inference",
      "launch",
      "product strategy",
      "product decisions",
      "product development",
      "deep-dive",
      "deep dive",
      "data mining",
      "forecast",
      "trade-offs",
      "tradeoffs",
      "cross-functional",
      "product manager",
      "stakeholder",
      "hypothesis testing",
      "regression",
      "statistical analysis",
      "event tracking",
      "instrumentation",
      "data quality",
      "kpi",
      "dashboards",
      "storytelling",
      "insights",
      "optimisation",
      "optimization"
    ]
  },
  "data-eng": {
    "color": "#06B6D4",
    "weight": 0.95,
    "title_patterns": [
      "data engineer",
      "data engineering",
      "analytics engineer",
      "data platform",
      "etl",
      "data infrastructure"
    ],
    "keywords": [
      "etl",
      "elt",
      "spark",
      "airflow",
      "dbt",
      "kafka",
      "snowflake",
      "bigquery",
      "redshift",
      "databricks",
      "data pipeline",
      "pipelines",
      "data warehouse",
      "data lake",
      "orchestration",
      "streaming",
      "batch processing",
      "ingestion",
      "dimensional modelling",
      "dimensional modeling",
      "geospatial",
      "satellite",
      "aws",
      "ecs",
      "fargate",
      "docker",
      "postgres",
      "postgresql",
      "sql"
    ]
  },
  "quant-data": {
    "color": "#10B981",
    "weight": 1.0,
    "title_patterns": [
      "quantitative researcher",
      "quantitative research",
      "quant researcher",
      "quantitative strategy",
      "quantitative analyst",
      "algorithm development",
      "quantitative developer",
      "data scientist"
    ],
    "keywords": [
      "probability",
      "expected value",
      "backtesting",
      "backtest",
      "alpha",
      "signal",
      "signals",
      "systematic",
      "market data",
      "alternative data",
      "econometrics",
      "time series",
      "stochastic",
      "statistical arbitrage",
      "pricing risk",
      "predictive models",
      "predictive modeling",
      "machine learning",
      "large datasets",
      "vast datasets",
      "research project",
      "model performance",
      "performance monitoring",
      "trading",
      "markets",
      "portfolio",
      "pandas",
      "numpy"
    ],
    "company_context": [
      "trading",
      "capital",
      "securities",
      "hedge",
      "quant",
      "millennium",
      "citadel",
      "hudson river",
      "hrt",
      "two sigma",
      "jane street",
      "susquehanna",
      "sig",
      "optiver",
      "imc",
      "drw",
      "jump",
      "akuna",
      "five rings",
      "point72",
      "point 72",
      "tower research",
      "virtu",
      "flow traders",
      "wolverine",
      "geneva trading",
      "belvedere",
      "transmarket",
      "vatic"
    ]
  }
};

export const LANE_LABELS = {
  "startup-data": "Startup Data",
  "product-ds": "Product DS",
  "data-eng": "Data Eng",
  "quant-data": "Quant Data"
};

// Display order = his lane priority: startups first, then product DS,
// data engineering, quant-data.
export const LANE_ORDER = ["startup-data", "product-ds", "data-eng", "quant-data"];

export const BONUS_KEYWORDS = ["remote", "python", "sql", "aws", "startup"];

// Back-compat aliases for components written against v1 names.
export const RESUME_PROFILES = LANE_PROFILES;
export const EDU_LABELS = { undergrad: "Undergrad", masters: "Master's", phd: "PhD" };
export const EDU_COLORS = { undergrad: "#10B981", masters: "#3B82F6", phd: "#A855F7" };
export const APPLICATION_STATUSES = [
  { value: "applied", label: "Applied", color: "#8B5CF6" },
  { value: "phone_screen", label: "Phone Screen", color: "#3B82F6" },
  { value: "interview", label: "Interview", color: "#F59E0B" },
  { value: "offer", label: "Offer", color: "#10B981" },
  { value: "rejected", label: "Rejected", color: "#EF4444" },
  { value: "withdrawn", label: "Withdrawn", color: "#606078" },
];

import { useState, useEffect, useCallback } from "react";
import { LANE_PROFILES, LANE_LABELS, LANE_ORDER } from "./config/profiles.js";
import { normalizeAtsJobs, scoreAllJobs, MIN_SCORE } from "./lib/parser.js";
import { loadApplications, toggleApplication, pullFromSupabase } from "./lib/storage.js";
import { getCachedJobs, setCachedJobs, formatCacheTime } from "./lib/cache.js";
import { fetchJobFeed } from "./lib/feed.js";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { JobCard } from "./components/JobCard.jsx";
import { ApplicationDashboard } from "./components/ApplicationDashboard.jsx";
import { T, laneColor } from "./theme.js";

const mono = T.mono;
const sans = T.sans;

function JobMatcher() {
  const [jobs, setJobs] = useState([]);
  const [rejected, setRejected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [maxAge, setMaxAge] = useState("all");
  const [selectedLane, setSelectedLane] = useState("all");
  // Feed rows without descriptions (Simplify) cap around 23pts on title
  // hits alone; the digest bar is 40. Default shows title-qualified roles,
  // slider goes up to digest strength.
  const [minScore, setMinScore] = useState(20);
  const [hideApplied, setHideApplied] = useState(true);
  const [applications, setApplications] = useState(loadApplications);
  const [view, setView] = useState("jobs");
  const [lastFetch, setLastFetch] = useState(null);
  const [cacheStatus, setCacheStatus] = useState(null);

  useEffect(() => {
    pullFromSupabase().then(remote => { if (remote) setApplications(remote); });
  }, []);

  const fetchJobs = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh) {
      const cached = getCachedJobs();
      if (cached) {
        setJobs(cached.jobs);
        setLoading(false);
        setLastFetch(formatCacheTime(cached.cachedAt));
        setCacheStatus(cached.fresh ? "fresh" : "stale");
        if (cached.fresh) return;
      }
    }
    setError(null);
    if (!getCachedJobs()) setLoading(true);
    try {
      const raw = await fetchJobFeed(forceRefresh);
      const { jobs: scored, rejected: rej } = scoreAllJobs(normalizeAtsJobs(raw));
      setJobs(scored);
      setRejected(rej);
      setCachedJobs(scored);
      setLastFetch(new Date().toLocaleString());
      setCacheStatus("fresh");
    } catch (e) {
      if (jobs.length === 0) setError(e.message);
    }
    setLoading(false);
  }, [jobs.length]);

  useEffect(() => { fetchJobs(); }, []); // eslint-disable-line

  const getJobKey = (job) => `${job.company}::${job.role}`;
  const handleToggleApplied = (key) => setApplications(toggleApplication(applications, key));
  const isApplied = (job) => job.seededApplied || !!applications[getJobKey(job)];

  const matched = jobs.filter(j => {
    if (maxAge !== "all" && (j.ageDays ?? 9999) > parseInt(maxAge)) return false;
    if (selectedLane !== "all" && j.lane !== selectedLane) return false;
    if (j.score < minScore) return false;
    if (hideApplied && isApplied(j)) return false;
    return true;
  });

  const appliedCount = Object.keys(applications).length;
  const laneCounts = Object.fromEntries(
    LANE_ORDER.map(l => [l, jobs.filter(j => j.lane === l && j.score >= minScore).length]));

  return (
    <div style={{ color: T.text, minHeight: "100vh", fontFamily: sans }}>
      <div style={{ maxWidth: "1040px", margin: "0 auto", padding: "44px 24px 40px" }}>

        <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "20px", marginBottom: "32px", flexWrap: "wrap" }}>
          <div>
            <h1 style={{ fontFamily: T.display, fontSize: "44px", fontWeight: 800, letterSpacing: "-1.5px", lineHeight: 1, margin: 0, color: T.text }}>
              Job<span style={{ color: T.sunDeep }}>Radar</span>
              <span style={{
                fontFamily: mono, fontSize: "12px", fontWeight: 700, color: T.onSun,
                background: T.sunSoft, border: `1px solid ${T.sunBorder}`,
                borderRadius: "999px", padding: "3px 10px",
                marginLeft: "12px", letterSpacing: "0.06em", verticalAlign: "middle",
              }}>v2 ☀</span>
            </h1>
            <div style={{ fontSize: "13.5px", color: T.muted, marginTop: "10px" }}>
              Startups first · Product DS · Data Eng · Quant-Data · CPT flagged, still apply
              {lastFetch && <span style={{ marginLeft: "14px", color: T.faint }}>↑ {lastFetch}{cacheStatus === "stale" && <span style={{ color: T.sunDeep, marginLeft: "8px", fontWeight: 600 }}>updating…</span>}</span>}
            </div>
          </div>

          <nav style={{ display: "flex", gap: "4px", background: T.surface, border: `1px solid ${T.border}`, borderRadius: "999px", padding: "4px", alignSelf: "center", boxShadow: T.shadow }}>
            {[["jobs", "Feed"], ["dashboard", `Applied${appliedCount > 0 ? ` (${appliedCount})` : ""}`]].map(([val, label]) => (
              <button key={val} onClick={() => setView(val)} style={{
                background: view === val ? T.sun : "transparent",
                color: view === val ? T.onSun : T.muted,
                border: "none", borderRadius: "999px", padding: "8px 24px",
                fontSize: "13.5px", fontWeight: 700, cursor: "pointer",
                fontFamily: sans, transition: "all 0.15s",
              }}>{label}</button>
            ))}
          </nav>
        </header>

        {view === "dashboard" ? (
          <ApplicationDashboard
            applications={applications} jobs={jobs}
            getJobKey={getJobKey} onApplicationsChange={setApplications}
          />
        ) : (<>

          <div style={{
            background: T.surfaceWarm, border: `1px solid ${T.border}`,
            borderRadius: "18px", padding: "18px 22px",
            marginBottom: "18px", display: "flex", flexDirection: "column", gap: "14px",
            boxShadow: T.shadow,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: mono, fontSize: "10.5px", fontWeight: 700, color: T.faint, letterSpacing: "0.12em", minWidth: "54px" }}>LANE</span>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <Chip active={selectedLane === "all"} onClick={() => setSelectedLane("all")} color={T.textSoft}>
                  All ({jobs.filter(j => j.score >= minScore).length})
                </Chip>
                {LANE_ORDER.map(lane => (
                  <Chip key={lane} active={selectedLane === lane}
                    onClick={() => setSelectedLane(lane)} color={laneColor(lane, LANE_PROFILES[lane].color)}>
                    {LANE_LABELS[lane]} ({laneCounts[lane]})
                  </Chip>
                ))}
              </div>
              <div style={{ flex: 1 }} />
              <button onClick={() => fetchJobs(true)} style={{
                background: T.surface, color: T.muted,
                border: `1px solid ${T.border}`, borderRadius: "999px",
                padding: "6px 16px", fontSize: "12.5px", fontWeight: 600, cursor: "pointer",
                fontFamily: sans, whiteSpace: "nowrap",
              }}>↺ Refresh</button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: mono, fontSize: "10.5px", fontWeight: 700, color: T.faint, letterSpacing: "0.12em", minWidth: "54px" }}>AGE</span>
              <div style={{ display: "flex", gap: "6px" }}>
                {["1", "3", "7", "all"].map(v => (
                  <Chip key={v} active={maxAge === v} onClick={() => setMaxAge(v)} color={T.sunDeep}>
                    {v === "all" ? "All" : v + "d"}
                  </Chip>
                ))}
              </div>

              <button onClick={() => setHideApplied(!hideApplied)} style={{
                background: hideApplied ? T.greenSoft : T.surface,
                color: hideApplied ? T.green : T.muted,
                border: `1px solid ${hideApplied ? T.greenBorder : T.border}`,
                borderRadius: "999px", padding: "6px 14px",
                fontSize: "12.5px", fontWeight: 600, cursor: "pointer",
                fontFamily: sans, whiteSpace: "nowrap",
              }}>
                {hideApplied ? "✓ Applied hidden" : "Show applied"}
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginLeft: "auto" }}>
                <span style={{ fontSize: "12px", color: T.faint, fontFamily: mono, fontWeight: 600 }}>MIN SCORE</span>
                <input type="range" min="0" max="80" step="5" value={minScore}
                  onChange={e => setMinScore(parseInt(e.target.value))}
                  style={{ width: "120px", accentColor: T.sun, cursor: "pointer" }} />
                <span style={{ fontSize: "12.5px", color: T.textSoft, fontFamily: mono, minWidth: "70px", fontWeight: 600 }}>
                  {minScore}pts{minScore >= MIN_SCORE ? " · digest bar" : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="stats-grid" style={{ marginBottom: "30px" }}>
            {[
              { value: matched.length, label: "Matches", color: T.text },
              { value: matched.filter(j => j.score >= MIN_SCORE).length, label: `Digest-strength (${MIN_SCORE}+)`, color: T.green },
              { value: matched.filter(j => j.cptFlag).length, label: "⚠ CPT flagged", color: T.sunDeep },
              { value: rejected, label: "Hard-filtered out", color: T.faint },
            ].map(({ value, label, color }) => (
              <div key={label} style={{
                background: T.surfaceWarm, border: `1px solid ${T.borderSoft}`,
                borderRadius: "16px", padding: "18px 20px", boxShadow: T.shadow,
              }}>
                <div style={{ fontSize: "32px", fontWeight: 700, fontFamily: mono, color, lineHeight: 1 }}>{value}</div>
                <div style={{ fontSize: "11px", color: T.muted, fontFamily: mono, marginTop: "7px", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>{label}</div>
              </div>
            ))}
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "90px 0", color: T.faint, fontFamily: mono, fontSize: "13px", letterSpacing: "0.12em" }}>
              SCANNING ☀
            </div>
          ) : error ? (
            <div style={{ textAlign: "center", padding: "70px 0" }}>
              <div style={{ color: T.red, fontFamily: mono, fontSize: "13px", marginBottom: "18px" }}>{error}</div>
              <button onClick={() => fetchJobs(true)} style={{
                background: T.sun, color: T.onSun, border: "none", fontWeight: 700,
                borderRadius: "999px", padding: "11px 28px", cursor: "pointer", fontFamily: sans,
              }}>Retry</button>
            </div>
          ) : matched.length === 0 ? (
            <div style={{ textAlign: "center", padding: "70px 0", color: T.muted, fontSize: "14px" }}>
              No matches at {minScore}pts — lower the min score or widen the age range.
            </div>
          ) : (
            LANE_ORDER
              .filter(lane => selectedLane === "all" || selectedLane === lane)
              .map(lane => {
                const laneJobs = matched.filter(j => j.lane === lane);
                if (laneJobs.length === 0) return null;
                const color = laneColor(lane, LANE_PROFILES[lane].color);
                return (
                  <section key={lane} style={{ marginBottom: "36px" }}>
                    <h2 style={{
                      fontFamily: T.display, fontSize: "17px", fontWeight: 800,
                      letterSpacing: "-0.2px",
                      color: T.text, margin: "0 0 14px 2px",
                      display: "flex", alignItems: "center", gap: "10px",
                    }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: color, flexShrink: 0 }} />
                      {LANE_LABELS[lane]}
                      <span style={{ color: T.faint, fontWeight: 600, fontSize: "14px" }}>{laneJobs.length}</span>
                      <span style={{ flex: 1, height: "1px", background: T.borderSoft }} />
                    </h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {laneJobs.map((job, i) => (
                        <JobCard
                          key={`${job.company}-${job.role}-${i}`}
                          job={job}
                          isApplied={isApplied(job)}
                          applicationStatus={applications[getJobKey(job)]?.status}
                          onToggleApplied={() => handleToggleApplied(getJobKey(job))}
                        />
                      ))}
                    </div>
                  </section>
                );
              })
          )}

          <footer style={{ fontSize: "11.5px", color: T.faint, textAlign: "center", padding: "16px 0 4px" }}>
            Hard filters: BS-only · Dec 2027 window · no citizenship/clearance · interns only — CPT is flagged, never blocked
          </footer>
        </>)}
      </div>
    </div>
  );
}

function Chip({ active, onClick, color, children }) {
  return (
    <button onClick={onClick} style={{
      background: active ? color : T.chipIdle,
      color: active ? "#fff" : T.muted,
      border: "none", borderRadius: "999px",
      padding: "6px 14px", fontSize: "12.5px",
      fontWeight: active ? 700 : 600,
      cursor: "pointer", fontFamily: sans,
      transition: "all 0.12s",
      whiteSpace: "nowrap",
    }}>{children}</button>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JobMatcher />
    </ErrorBoundary>
  );
}

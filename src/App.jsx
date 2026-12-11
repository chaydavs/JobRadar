import { useState, useEffect, useCallback } from "react";
import { LANE_PROFILES, LANE_LABELS, LANE_ORDER } from "./config/profiles.js";
import { normalizeAtsJobs, scoreAllJobs, MIN_SCORE } from "./lib/parser.js";
import { loadApplications, toggleApplication, pullFromSupabase } from "./lib/storage.js";
import { getCachedJobs, setCachedJobs, formatCacheTime } from "./lib/cache.js";
import { fetchJobFeed } from "./lib/feed.js";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { JobCard } from "./components/JobCard.jsx";
import { ApplicationDashboard } from "./components/ApplicationDashboard.jsx";

const mono = "'JetBrains Mono', monospace";
const sans = "'Space Grotesk', sans-serif";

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
    <div style={{ background: "#07070F", color: "#F0F0FA", minHeight: "100vh", fontFamily: sans }}>
      <div style={{ maxWidth: "960px", margin: "0 auto", padding: "32px 24px" }}>

        <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", marginBottom: "28px", flexWrap: "wrap" }}>
          <div>
            <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: "42px", fontWeight: 900, letterSpacing: "-2px", lineHeight: 1, margin: 0 }}>
              Job<span style={{ color: "#7B5CF0" }}>Radar</span>
              <span style={{ fontFamily: mono, fontSize: "13px", fontWeight: 700, color: "#F97316", marginLeft: "10px", letterSpacing: "0.08em" }}>v2</span>
            </h1>
            <div style={{ fontFamily: mono, fontSize: "11px", color: "#383858", marginTop: "8px", letterSpacing: "0.06em" }}>
              STARTUPS FIRST · PRODUCT DS · DATA ENG · QUANT-DATA · CPT FLAGGED, STILL APPLY
              {lastFetch && <span style={{ marginLeft: "14px" }}>↑ {lastFetch}{cacheStatus === "stale" && <span style={{ color: "#F5A500", marginLeft: "8px" }}>UPDATING…</span>}</span>}
            </div>
          </div>

          <nav style={{ display: "flex", gap: "2px", background: "#0C0C1A", border: "1px solid #1A1A2E", borderRadius: "10px", padding: "3px", alignSelf: "center" }}>
            {[["jobs", "Feed"], ["dashboard", `Applied${appliedCount > 0 ? ` (${appliedCount})` : ""}`]].map(([val, label]) => (
              <button key={val} onClick={() => setView(val)} style={{
                background: view === val ? "#7B5CF0" : "transparent",
                color: view === val ? "#fff" : "#606080",
                border: "none", borderRadius: "7px", padding: "8px 22px",
                fontSize: "13px", fontWeight: 600, cursor: "pointer",
                fontFamily: mono, transition: "all 0.15s",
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
            background: "#0C0C1A", border: "1px solid #1A1A2E",
            borderRadius: "14px", padding: "16px 20px",
            marginBottom: "20px", display: "flex", flexDirection: "column", gap: "12px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: mono, fontSize: "10px", color: "#383858", letterSpacing: "0.12em", minWidth: "54px" }}>LANE</span>
              <div style={{ display: "flex", gap: "3px", flexWrap: "wrap" }}>
                <Chip active={selectedLane === "all"} onClick={() => setSelectedLane("all")} color="#50507A">
                  All ({jobs.filter(j => j.score >= minScore).length})
                </Chip>
                {LANE_ORDER.map(lane => (
                  <Chip key={lane} active={selectedLane === lane}
                    onClick={() => setSelectedLane(lane)} color={LANE_PROFILES[lane].color}>
                    {LANE_LABELS[lane]} ({laneCounts[lane]})
                  </Chip>
                ))}
              </div>
              <div style={{ flex: 1 }} />
              <button onClick={() => fetchJobs(true)} style={{
                background: "transparent", color: "#606080",
                border: "1px solid #1A1A2E", borderRadius: "7px",
                padding: "5px 14px", fontSize: "12px", cursor: "pointer",
                fontFamily: mono, whiteSpace: "nowrap",
              }}>↺ Refresh</button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: mono, fontSize: "10px", color: "#383858", letterSpacing: "0.12em", minWidth: "54px" }}>AGE</span>
              <div style={{ display: "flex", gap: "3px" }}>
                {["1", "3", "7", "all"].map(v => (
                  <Chip key={v} active={maxAge === v} onClick={() => setMaxAge(v)} color="#7B5CF0">
                    {v === "all" ? "All" : v + "d"}
                  </Chip>
                ))}
              </div>

              <button onClick={() => setHideApplied(!hideApplied)} style={{
                background: hideApplied ? "rgba(0,212,138,0.12)" : "transparent",
                color: hideApplied ? "#00D48A" : "#606080",
                border: `1px solid ${hideApplied ? "rgba(0,212,138,0.3)" : "#1A1A2E"}`,
                borderRadius: "7px", padding: "5px 12px",
                fontSize: "11px", fontWeight: 600, cursor: "pointer",
                fontFamily: mono, whiteSpace: "nowrap",
              }}>
                {hideApplied ? "✓ Applied hidden" : "Show applied"}
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" }}>
                <span style={{ fontSize: "11px", color: "#383858", fontFamily: mono }}>MIN SCORE</span>
                <input type="range" min="0" max="80" step="5" value={minScore}
                  onChange={e => setMinScore(parseInt(e.target.value))}
                  style={{ width: "110px", accentColor: "#7B5CF0", cursor: "pointer" }} />
                <span style={{ fontSize: "12px", color: "#9090B0", fontFamily: mono, minWidth: "64px" }}>
                  {minScore}pts{minScore >= MIN_SCORE ? " · digest bar" : ""}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1px", background: "#1A1A2E", borderRadius: "12px", overflow: "hidden", marginBottom: "20px" }}>
            {[
              { value: matched.length, label: "Matches", color: "#F0F0FA" },
              { value: matched.filter(j => j.score >= MIN_SCORE).length, label: `Digest-strength (${MIN_SCORE}+)`, color: "#00D48A" },
              { value: matched.filter(j => j.cptFlag).length, label: "⚠ CPT flagged", color: "#F5A500" },
              { value: rejected, label: "Hard-filtered out", color: "#606080" },
            ].map(({ value, label, color }) => (
              <div key={label} style={{ background: "#0C0C1A", padding: "14px 18px" }}>
                <div style={{ fontSize: "28px", fontWeight: 700, fontFamily: mono, color, lineHeight: 1 }}>{value}</div>
                <div style={{ fontSize: "10px", color: "#383858", fontFamily: mono, marginTop: "4px", letterSpacing: "0.08em", textTransform: "uppercase" }}>{label}</div>
              </div>
            ))}
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "80px 0", color: "#383858", fontFamily: mono, fontSize: "13px", letterSpacing: "0.1em" }}>
              SCANNING…
            </div>
          ) : error ? (
            <div style={{ textAlign: "center", padding: "60px 0" }}>
              <div style={{ color: "#FF3A54", fontFamily: mono, fontSize: "13px", marginBottom: "16px" }}>{error}</div>
              <button onClick={() => fetchJobs(true)} style={{
                background: "#7B5CF0", color: "#fff", border: "none",
                borderRadius: "8px", padding: "10px 24px", cursor: "pointer", fontFamily: mono,
              }}>Retry</button>
            </div>
          ) : matched.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 0", color: "#383858", fontFamily: mono, fontSize: "12px" }}>
              No matches at {minScore}pts — lower the min score or widen the age range.
            </div>
          ) : (
            LANE_ORDER
              .filter(lane => selectedLane === "all" || selectedLane === lane)
              .map(lane => {
                const laneJobs = matched.filter(j => j.lane === lane);
                if (laneJobs.length === 0) return null;
                const color = LANE_PROFILES[lane].color;
                return (
                  <section key={lane} style={{ marginBottom: "28px" }}>
                    <h2 style={{
                      fontFamily: mono, fontSize: "12px", fontWeight: 700,
                      letterSpacing: "0.14em", textTransform: "uppercase",
                      color, margin: "0 0 12px 2px",
                      display: "flex", alignItems: "center", gap: "10px",
                    }}>
                      {LANE_LABELS[lane]}
                      <span style={{ color: "#383858", fontWeight: 500 }}>{laneJobs.length}</span>
                      <span style={{ flex: 1, height: "1px", background: "#1A1A2E" }} />
                    </h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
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

          <footer style={{ fontFamily: mono, fontSize: "10px", color: "#2A2A44", textAlign: "center", padding: "12px 0 4px", letterSpacing: "0.06em" }}>
            HARD FILTERS: BS-ONLY · DEC 2027 WINDOW · NO CITIZENSHIP/CLEARANCE · INTERNS ONLY — CPT IS FLAGGED, NEVER BLOCKED
          </footer>
        </>)}
      </div>
    </div>
  );
}

function Chip({ active, onClick, color, children }) {
  return (
    <button onClick={onClick} style={{
      background: active ? color : "transparent",
      color: active ? "#fff" : "#606080",
      border: "none", borderRadius: "6px",
      padding: "5px 10px", fontSize: "12px",
      fontWeight: active ? 700 : 500,
      cursor: "pointer", fontFamily: mono,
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

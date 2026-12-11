import { useState } from "react";
import { LANE_PROFILES, LANE_LABELS } from "../config/profiles.js";
import { linkedinRecruiterSearch, draftMessage } from "../lib/outreach.js";
import { T, laneColor } from "../theme.js";

const mono = T.mono;

export function JobCard({ job, isApplied, applicationStatus, onToggleApplied }) {
  const profile = LANE_PROFILES[job.lane] ?? { color: T.muted };
  const color = laneColor(job.lane, profile.color);
  const [showReach, setShowReach] = useState(false);
  const [hover, setHover] = useState(false);

  const accentColor = applicationStatus === "offer"     ? T.green
    : applicationStatus === "interview" ? T.sunDeep
    : applicationStatus === "rejected"  ? T.red
    : isApplied                         ? T.green
    : color;

  const scoreColor = job.score >= 40 ? T.green
    : job.score >= 25 ? color
    : T.faint;

  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${hover ? T.sunBorder : T.borderSoft}`,
      borderLeft: `4px solid ${accentColor}`,
      borderRadius: "16px",
      padding: "20px 22px",
      opacity: isApplied ? 0.72 : 1,
      boxShadow: hover ? T.shadowHover : T.shadow,
      transition: "border-color 0.15s, box-shadow 0.15s, opacity 0.15s",
    }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="job-card-inner">

        {/* ── Left: job info ── */}
        <div style={{ flex: 1, minWidth: 0 }}>

          {/* Meta row */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "9px", flexWrap: "wrap" }}>
            <span style={{
              fontSize: "11px", fontWeight: 700,
              background: color + "16", color: color,
              padding: "3px 10px", borderRadius: "999px",
            }}>
              {LANE_LABELS[job.lane] ?? job.lane}
            </span>

            <span style={{
              fontFamily: mono, fontSize: "12px", fontWeight: 700,
              color: scoreColor,
            }}>
              {job.score}pts
            </span>

            <span style={{ fontSize: "12px", color: T.faint }}>
              {job.age}
            </span>

            {job.pay && (
              <span style={{ fontFamily: mono, fontSize: "12px", fontWeight: 700, color: T.green }}>
                {job.pay}
              </span>
            )}

            {job.source && (
              <span style={{ fontSize: "11.5px", color: T.faint }}>{job.source}</span>
            )}

            {job.seededApplied && <Flag label="Applied ✓" color={T.green} />}
            {!job.seededApplied && job.appliedCompany && <Flag label="Applied here before" color={T.blue} />}
          </div>

          {job.cptFlag && (
            <div style={{
              fontSize: "12px", fontWeight: 700,
              background: T.sunSoft, color: "#8A5A00",
              border: `1px solid ${T.sunBorder}`,
              padding: "5px 11px", borderRadius: "999px",
              marginBottom: "10px", display: "inline-block",
            }}>
              {job.cptFlag}
            </div>
          )}

          {/* Role title */}
          <div style={{
            fontSize: "17px", fontWeight: 700,
            color: T.text, marginBottom: "4px",
            lineHeight: 1.35,
          }}>
            {job.role}
          </div>

          {/* Company · Location */}
          <div style={{ fontSize: "14px", color: T.muted, marginBottom: "11px" }}>
            <span style={{ fontWeight: 700, color: T.textSoft }}>{job.company}</span>
            {job.location && <>
              <span style={{ margin: "0 7px", color: T.border }}>·</span>
              <span>{job.location}</span>
            </>}
          </div>

          {/* Keyword tags */}
          {job.matches.length > 0 && (
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
              {job.matches.slice(0, 6).map((m, i) => (
                <span key={i} style={{
                  fontSize: "11px", fontWeight: 500,
                  background: T.surfaceSoft, color: T.muted,
                  padding: "3px 9px", borderRadius: "999px",
                  border: `1px solid ${T.borderSoft}`,
                }}>{m}</span>
              ))}
            </div>
          )}
        </div>

        {/* ── Right: actions ── */}
        <div className="job-card-actions">
          {job.link ? (
            <a href={job.link} target="_blank" rel="noopener noreferrer" style={{
              background: T.sun, color: T.onSun,
              padding: "10px 18px", borderRadius: "999px",
              fontSize: "13px", fontWeight: 800,
              fontFamily: T.sans, textAlign: "center",
              display: "block", letterSpacing: "0.02em",
              boxShadow: "0 2px 8px rgba(242,176,30,0.35)",
            }}>
              Apply →
            </a>
          ) : (
            <div style={{ height: "40px" }} />
          )}

          <button onClick={onToggleApplied} style={{
            background: isApplied ? T.greenSoft : T.surface,
            color: isApplied ? T.green : T.muted,
            border: `1px solid ${isApplied ? T.greenBorder : T.border}`,
            borderRadius: "999px", padding: "8px 14px",
            fontSize: "12px", fontWeight: 600,
            cursor: "pointer", fontFamily: T.sans,
            textAlign: "center", whiteSpace: "nowrap",
          }}>
            {isApplied ? "Applied ✓" : "Mark applied"}
          </button>

          <button onClick={() => setShowReach(!showReach)} style={{
            background: showReach ? T.blueSoft : T.surface,
            color: showReach ? T.blue : T.muted,
            border: `1px solid ${showReach ? T.blueBorder : T.border}`,
            borderRadius: "999px", padding: "8px 14px",
            fontSize: "12px", fontWeight: 600,
            cursor: "pointer", fontFamily: T.sans,
            textAlign: "center", whiteSpace: "nowrap",
          }}>
            ✉ Reach out
          </button>
        </div>

      </div>

      {showReach && <RecruiterPanel job={job} />}
    </div>
  );
}

function RecruiterPanel({ job }) {
  const [copied, setCopied] = useState(false);
  const link = job.recruiterSearch || linkedinRecruiterSearch(job.company);
  const msg = draftMessage(job.role, job.company, job.matches);

  const copy = () => {
    navigator.clipboard.writeText(msg).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div style={{
      marginTop: "16px", paddingTop: "16px",
      borderTop: `1px solid ${T.borderSoft}`,
      display: "flex", flexDirection: "column", gap: "12px",
    }}>
      <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
        <a href={link} target="_blank" rel="noopener noreferrer" style={{
          background: T.blue, color: "#fff",
          padding: "8px 16px", borderRadius: "999px",
          fontSize: "12px", fontWeight: 700, fontFamily: T.sans,
          textDecoration: "none",
        }}>
          🔗 Find recruiter on LinkedIn
        </a>
        <span style={{ fontSize: "12px", color: T.faint }}>
          ATS doesn't expose contacts — search + DM
        </span>
      </div>

      <div style={{ position: "relative" }}>
        <textarea readOnly value={msg} rows={4} style={{
          width: "100%", background: T.surfaceWarm,
          border: `1px solid ${T.border}`, borderRadius: "12px",
          color: T.textSoft, fontSize: "13px", lineHeight: 1.55,
          padding: "12px 14px", fontFamily: T.sans, resize: "vertical",
        }} />
        <button onClick={copy} style={{
          position: "absolute", top: "10px", right: "10px",
          background: copied ? T.greenSoft : T.chipIdle,
          color: copied ? T.green : T.muted,
          border: "none", borderRadius: "999px", padding: "5px 12px",
          fontSize: "11px", fontWeight: 700, cursor: "pointer", fontFamily: T.sans,
        }}>
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function Flag({ label, color = T.red }) {
  return (
    <span style={{
      fontSize: "11px", fontWeight: 700,
      background: color + "14", color: color,
      border: `1px solid ${color}30`,
      padding: "3px 9px", borderRadius: "999px",
    }}>{label}</span>
  );
}

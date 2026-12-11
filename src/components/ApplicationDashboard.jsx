import { useState } from "react";
import { RESUME_PROFILES, APPLICATION_STATUSES } from "../config/profiles.js";
import { updateApplicationStatus, updateApplicationNotes, removeApplication } from "../lib/storage.js";
import { exportApplicationsCSV } from "../lib/export.js";
import { T } from "../theme.js";

const mono = T.mono;
const cardStyle = {
  background: T.surface,
  border: `1px solid ${T.borderSoft}`,
  borderRadius: "16px",
  padding: "18px 22px",
  boxShadow: T.shadow,
};

function StatusSelect({ value, onChange }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{
        background: T.surfaceWarm,
        color: T.textSoft,
        border: `1px solid ${T.border}`,
        borderRadius: "999px",
        padding: "6px 12px",
        fontSize: "12px",
        fontWeight: 600,
        fontFamily: T.sans,
        cursor: "pointer",
      }}
    >
      {APPLICATION_STATUSES.map(s => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );
}

function NotesEditor({ notes, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notes);

  if (!editing) {
    return (
      <button
        onClick={() => { setDraft(notes); setEditing(true); }}
        style={{
          background: "transparent",
          color: notes ? T.muted : T.faint,
          border: "none",
          fontSize: "12.5px",
          fontFamily: T.sans,
          cursor: "pointer",
          padding: 0,
          textAlign: "left",
        }}
      >
        {notes || "+ add notes"}
      </button>
    );
  }

  return (
    <div style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "4px" }}>
      <input
        type="text"
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter") { onSave(draft); setEditing(false); }
          if (e.key === "Escape") setEditing(false);
        }}
        autoFocus
        placeholder="Interview date, contact, notes..."
        style={{
          background: T.surfaceWarm,
          color: T.text,
          border: `1px solid ${T.border}`,
          borderRadius: "999px",
          padding: "6px 14px",
          fontSize: "12.5px",
          fontFamily: T.sans,
          flex: 1,
          minWidth: "150px",
        }}
      />
      <button
        onClick={() => { onSave(draft); setEditing(false); }}
        style={{
          background: T.sunSoft,
          color: T.sunDeep,
          border: `1px solid ${T.sunBorder}`,
          borderRadius: "999px",
          padding: "6px 14px",
          fontSize: "11.5px",
          fontWeight: 700,
          cursor: "pointer",
          fontFamily: T.sans,
        }}
      >Save</button>
    </div>
  );
}

export function ApplicationDashboard({ applications, jobs, getJobKey, onApplicationsChange }) {
  const appliedEntries = Object.entries(applications)
    .map(([key, data]) => {
      const job = jobs.find(j => getJobKey(j) === key);
      return { key, ...data, job };
    })
    .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

  const totalApplied = appliedEntries.length;
  const thisWeek = appliedEntries.filter(e => {
    return (Date.now() - new Date(e.appliedAt).getTime()) < 7 * 24 * 60 * 60 * 1000;
  }).length;

  const activeCount = appliedEntries.filter(e =>
    !["rejected", "withdrawn"].includes(e.status)
  ).length;

  const byStatus = {};
  for (const entry of appliedEntries) {
    const s = APPLICATION_STATUSES.find(st => st.value === entry.status);
    const label = s?.label ?? entry.status;
    byStatus[label] = (byStatus[label] || { count: 0, color: s?.color ?? "#888" });
    byStatus[label].count += 1;
  }

  const handleStatusChange = (key, status) => {
    onApplicationsChange(updateApplicationStatus(applications, key, status));
  };

  const handleNotesChange = (key, notes) => {
    onApplicationsChange(updateApplicationNotes(applications, key, notes));
  };

  const handleRemove = (key) => {
    onApplicationsChange(removeApplication(applications, key));
  };

  return (
    <div>
      {/* Summary Cards */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "18px", flexWrap: "wrap" }}>
        {[
          { value: totalApplied, label: "total applied", color: T.sunDeep },
          { value: thisWeek, label: "this week", color: T.green },
          { value: activeCount, label: "active pipeline", color: T.text },
        ].map(({ value, label, color }) => (
          <div key={label} style={{ ...cardStyle, flex: 1, minWidth: "150px" }}>
            <div style={{ fontSize: "36px", fontWeight: 700, fontFamily: mono, color, lineHeight: 1 }}>{value}</div>
            <div style={{ fontSize: "12px", color: T.muted, marginTop: "6px", fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Pipeline Breakdown */}
      {Object.keys(byStatus).length > 0 && (
        <div style={{ ...cardStyle, marginBottom: "26px" }}>
          <div style={{ fontSize: "16px", fontWeight: 800, marginBottom: "14px", fontFamily: T.display }}>Pipeline</div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {Object.entries(byStatus).map(([label, { count, color }]) => (
              <div key={label} style={{
                background: color + "18",
                color: color,
                padding: "6px 14px",
                borderRadius: "999px",
                fontSize: "12.5px",
                fontWeight: 700,
                fontFamily: T.sans
              }}>{label}: {count}</div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
        <div style={{ fontSize: "16px", fontWeight: 800, fontFamily: T.display }}>Application History</div>
        {appliedEntries.length > 0 && (
          <button
            onClick={() => exportApplicationsCSV(applications, jobs, getJobKey)}
            style={{
              background: T.surface,
              color: T.muted,
              border: `1px solid ${T.border}`,
              borderRadius: "999px",
              padding: "7px 16px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: T.sans,
            }}
          >Export CSV</button>
        )}
      </div>

      {/* Application List */}
      {appliedEntries.length === 0 ? (
        <div style={{ textAlign: "center", padding: "48px", color: T.muted, fontSize: "14px" }}>
          No applications yet. Mark jobs as applied from the Job Feed.
        </div>
      ) : (
        appliedEntries.map(({ key, status, notes, appliedAt, job }) => {
          const statusDef = APPLICATION_STATUSES.find(s => s.value === status) ?? APPLICATION_STATUSES[0];
          const profileColor = job ? (RESUME_PROFILES[job.bestProfile]?.color ?? "#888") : "#999";

          return (
            <div key={key} style={{
              ...cardStyle,
              marginBottom: "12px",
              borderLeft: `4px solid ${statusDef.color}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "14px",
              flexWrap: "wrap",
            }}>
              <div style={{ flex: 1, minWidth: "220px" }}>
                <div style={{ fontWeight: 700, fontSize: "16px", marginBottom: "3px", color: T.text }}>
                  {job ? job.role : key.split("::")[1]}
                </div>
                <div style={{ fontSize: "13.5px", color: T.muted }}>
                  <span style={{ fontWeight: 700, color: T.textSoft }}>{job ? job.company : key.split("::")[0]}</span>
                  {job && <><span style={{ margin: "0 7px", color: T.border }}>&middot;</span><span>{job.location}</span></>}
                </div>
                <div style={{ fontSize: "12px", color: T.faint, marginTop: "6px", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <span>Applied {new Date(appliedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  {job && <span style={{ color: profileColor, fontWeight: 600 }}>{job.bestProfile}</span>}
                  {job?.score && <span style={{ color: T.sunDeep, fontFamily: mono, fontWeight: 700 }}>{job.score}pts</span>}
                </div>
                <div style={{ marginTop: "8px" }}>
                  <NotesEditor notes={notes} onSave={(n) => handleNotesChange(key, n)} />
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", flexShrink: 0, alignItems: "flex-end" }}>
                <StatusSelect value={status} onChange={(s) => handleStatusChange(key, s)} />
                {job?.link && (
                  <a href={job.link} target="_blank" rel="noopener noreferrer" style={{
                    background: T.sun, color: T.onSun, padding: "7px 16px",
                    borderRadius: "999px", fontSize: "12px", fontWeight: 800,
                    textDecoration: "none", fontFamily: T.sans, textAlign: "center",
                  }}>View</a>
                )}
                <button onClick={() => handleRemove(key)} style={{
                  background: T.redSoft, color: T.red,
                  border: `1px solid ${T.redBorder}`, borderRadius: "999px",
                  padding: "7px 16px", fontSize: "12px", fontWeight: 600,
                  cursor: "pointer", fontFamily: T.sans,
                }}>Remove</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

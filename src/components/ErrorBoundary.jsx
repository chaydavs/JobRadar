import { Component } from "react";
import { T } from "../theme.js";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          color: T.text, minHeight: "100vh",
          display: "flex", alignItems: "center", justifyContent: "center",
          flexDirection: "column", gap: "16px", padding: "24px", textAlign: "center",
          fontFamily: T.sans
        }}>
          <div style={{ fontSize: "48px" }}>☀</div>
          <h2 style={{ fontSize: "22px", fontWeight: 800, fontFamily: T.display }}>Something broke</h2>
          <p style={{ color: T.muted, fontSize: "14.5px", maxWidth: "400px" }}>
            The job data format may have changed. Try refreshing.
          </p>
          <button onClick={() => window.location.reload()} style={{
            background: T.sun, color: T.onSun, border: "none", borderRadius: "999px",
            padding: "11px 28px", fontSize: "14px", fontWeight: 800, cursor: "pointer",
            fontFamily: T.sans, boxShadow: "0 2px 8px rgba(242,176,30,0.35)"
          }}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}

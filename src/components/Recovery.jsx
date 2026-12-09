import { Component, useEffect, useState } from "react";
import { useT } from "../utils/language.js";

export function LoadError({ message, onRetry, busy = false }) {
  const t = useT();
  return <div className="load-error" role="alert"><p>{message}</p><button type="button" onClick={onRetry} disabled={busy}>{t(busy ? "Loading…" : "Try again")}</button></div>;
}

// Render errors must leave a way back into the application, without exposing a stack trace.
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { if (import.meta.env.DEV) console.error(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="recovery-page"><a href="/" className="recovery-brand">LENNY</a><h1>Let’s get you back on track.</h1><p>This page couldn’t be displayed. Reload it, or return home to continue.</p><div><button type="button" onClick={() => window.location.reload()}>Reload page</button><a href="/">Go to home</a></div></main>;
  }
}

export function NetworkNotice() {
  const t = useT();
  const [state, setState] = useState(() => navigator.onLine === false ? "offline" : "");
  useEffect(() => {
    const offline = () => setState("offline");
    const online = () => setState("");
    const connection = event => setState(navigator.onLine === false ? "offline" : event.detail.available ? "" : "unreachable");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    window.addEventListener("lenny:connection", connection);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener("lenny:connection", connection);
    };
  }, []);
  if (!state) return null;
  return <aside className="network-notice" role="status"><span className="network-notice__dot" aria-hidden="true"/><span>{t(state === "offline" ? "You’re offline. Reconnect before saving changes." : "Connection interrupted. Please try again shortly.")}</span></aside>;
}

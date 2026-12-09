import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles.css";
import "./interaction-polish.css";
import "./theme.css";
import App from "./App.jsx";
import { ErrorBoundary, NetworkNotice } from "./components/Recovery.jsx";
import "./typography.css";
createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
  <BrowserRouter>
    <NetworkNotice />
    <App />
  </BrowserRouter>
  </ErrorBoundary>,
);

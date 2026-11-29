import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource/bangers/400.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "./styles.css";
// iOS Safari only applies :active (our pointer-down press feedback) when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

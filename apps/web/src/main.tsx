import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./features.css";
import "./minimal.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ("serviceWorker" in navigator && window.isSecureContext)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("BAO offline page unavailable"));

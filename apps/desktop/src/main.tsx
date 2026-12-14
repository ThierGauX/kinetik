import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/index.css";
import "./styles/studio.css";

import "./styles/atelier.css";
import "./styles/discovery.css";
import { followCaret } from "./services/cursor";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Élément racine #root introuvable dans index.html");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const disposeCursor = followCaret();
if (import.meta.hot) import.meta.hot.dispose(disposeCursor);

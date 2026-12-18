import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { redirectLegacyHash } from "./app/legacyHash";
import { migrateStorage } from "./hooks/storage";
import { applySavedTheme } from "./hooks/useTheme";
import "./design/tokens.css";
import "./app.css";

redirectLegacyHash();
migrateStorage();
applySavedTheme();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { registerServiceWorker } from "./utils/pwa";
import { applyZoom } from "./utils/zoom";
import "./index.css";

applyZoom();
registerServiceWorker();
createRoot(document.getElementById("root")).render(<App />);

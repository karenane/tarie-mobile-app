import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Light "Governance Intelligence Dashboard" mode — warm parchment canvas.
document.documentElement.classList.remove("dark");

createRoot(document.getElementById("root")!).render(<App />);

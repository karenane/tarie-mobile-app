import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Default to the "Governance Intelligence" dark control-room theme
document.documentElement.classList.add("dark");

createRoot(document.getElementById("root")!).render(<App />);

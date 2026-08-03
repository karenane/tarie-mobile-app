import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Force light mode — no dark theme under any circumstances.
document.documentElement.classList.remove("dark");
document.documentElement.classList.add("light");

createRoot(document.getElementById("root")!).render(<App />);

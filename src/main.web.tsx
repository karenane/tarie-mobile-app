import { createRoot } from "react-dom/client";
import AppWeb from "./AppWeb";
import "./index.css";

// Force light mode for web preview.
document.documentElement.classList.remove("dark");
document.documentElement.classList.add("light");

createRoot(document.getElementById("root")!).render(<AppWeb />);

import { createRoot } from "react-dom/client";
import AppWeb from "./AppWeb";
import "./index.css";

document.documentElement.classList.remove("dark");

createRoot(document.getElementById("root")!).render(<AppWeb />);

import { createRoot } from "react-dom/client";
import "./fonts";
import "./app.css";
import { App } from "./App";
import { load } from "./store";

void load().catch(console.error).finally(() => createRoot(document.getElementById("root")!).render(<App />));

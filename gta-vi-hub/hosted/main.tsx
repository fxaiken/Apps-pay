import "./boot";
import "./backend";
import { createRoot } from "react-dom/client";
import { Shell } from "@/components/shell";
import { usePathname } from "./router";
import Home from "@/app/page";
import Assistant from "@/app/assistant/page";
import Couple from "@/app/couple/page";
import Finance from "@/app/finance/page";
import Garage from "@/app/garage/page";
import MapPage from "@/app/map/page";
import Market from "@/app/market/page";
import Missions from "@/app/missions/page";
import More from "@/app/more/page";
import Operations from "@/app/operations/page";
import Plan from "@/app/plan/page";
import Profile from "@/app/profile/page";
import Secrets from "@/app/secrets/page";
import Sources from "@/app/sources/page";
import Vehicles from "@/app/vehicles/page";

const PAGES: Record<string, React.ComponentType> = { "/": Home, "/assistant": Assistant, "/couple": Couple, "/finance": Finance, "/garage": Garage, "/map": MapPage, "/market": Market, "/missions": Missions, "/more": More, "/operations": Operations, "/plan": Plan, "/profile": Profile, "/secrets": Secrets, "/sources": Sources, "/vehicles": Vehicles };
function App() { const P = PAGES[usePathname()] ?? Home; return <Shell><P /></Shell>; }
createRoot(document.getElementById("root")!).render(<App />);

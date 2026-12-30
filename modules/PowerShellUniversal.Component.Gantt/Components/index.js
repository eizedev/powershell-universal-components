import { withComponentFeatures } from "universal-dashboard";
import "@svar-ui/react-gantt/all.css";
import "./svarIcons.css";
import "./gantt.css";
import Gantt from "./Gantt";

// The string is the `type` New-UDGantt returns.
UniversalDashboard.register("ud-gantt", withComponentFeatures(Gantt));

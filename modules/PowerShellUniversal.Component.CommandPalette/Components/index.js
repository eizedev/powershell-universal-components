import { withComponentFeatures } from "universal-dashboard";
import "./commandpalette.css";
import CommandPalette from "./CommandPalette";

// The string is the `type` New-UDCommandPalette returns.
UniversalDashboard.register("ud-commandpalette", withComponentFeatures(CommandPalette));

import { withComponentFeatures } from "universal-dashboard";
import "driver.js/dist/driver.css";
import "driver.js/dist/hints.css";
import "driver.js/dist/checklist.css";
import "./tour.css";
import Checklist from "./Checklist";
import Highlight from "./Highlight";
import HintGroup from "./HintGroup";
import Tour from "./Tour";

// The strings are the `type` the New-UD* commands return.
UniversalDashboard.register("ud-tour", withComponentFeatures(Tour));
UniversalDashboard.register("ud-highlight", withComponentFeatures(Highlight));
UniversalDashboard.register("ud-hint-group", withComponentFeatures(HintGroup));
UniversalDashboard.register("ud-checklist", withComponentFeatures(Checklist));

import { withComponentFeatures } from "universal-dashboard";
import "./sample.css";
import Sample from "./Sample";

// The string is the `type` New-UDSample returns.
UniversalDashboard.register("ud-sample", withComponentFeatures(Sample));

import { withComponentFeatures } from "universal-dashboard";
import "survey-core/survey-core.css";
import "./survey.css";
import Survey from "./Survey";

// The string is the `type` New-UDSurvey returns.
UniversalDashboard.register("ud-survey", withComponentFeatures(Survey));

import { withComponentFeatures } from "universal-dashboard";
import EChart from "./EChart";
import { withLiveData } from "./withLiveData";

// The string is the `type` New-UDEChart returns. withLiveData merges the rows of
// Set-UDEChartData -Append into the chart's data.
UniversalDashboard.register("ud-echart", withComponentFeatures(withLiveData(EChart)));

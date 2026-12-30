import { withComponentFeatures } from "universal-dashboard";
import "./barcode.css";
import Barcode from "./Barcode";

// The string is the `type` New-UDBarcode returns.
UniversalDashboard.register("ud-barcode", withComponentFeatures(Barcode));

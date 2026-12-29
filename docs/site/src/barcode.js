// The barcode for the documentation site, loaded only on pages that show one (a lazy chunk of charts.js).
// Its stylesheet comes as text (see webpack.config.cjs) and charts.jsx puts it into the page as in PSU.
import moduleStyles from "../../../modules/PowerShellUniversal.Component.Barcode/Components/barcode.css";

export { default } from "../../../modules/PowerShellUniversal.Component.Barcode/Components/Barcode.jsx";
export const pageStyles = [moduleStyles];

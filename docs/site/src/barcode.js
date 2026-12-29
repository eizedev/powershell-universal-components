// The barcode for the documentation site, loaded only on pages that show one (a lazy chunk of charts.js).
// Its stylesheet comes as text (see webpack.config.cjs) and charts.jsx puts it into the page as in PSU.
import { createElement } from "react";
import Barcode from "../../../modules/PowerShellUniversal.Component.Barcode/Components/Barcode.jsx";
import moduleStyles from "../../../modules/PowerShellUniversal.Component.Barcode/Components/barcode.css";

/** The site is English, so the buttons of its examples are too, whatever the language of the browser. */
export default (props) => createElement(Barcode, { locale: "en-GB", ...props });
export const pageStyles = [moduleStyles];

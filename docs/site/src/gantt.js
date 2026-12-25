// The Gantt chart for the documentation site, loaded only on pages that show one (a lazy chunk of
// charts.js). Its stylesheets come as text (see webpack.config.cjs) and charts.jsx puts them into the
// page as in PSU, not into a shadow root: the module's dark values hang on <html data-theme>, which a
// shadow root's selectors cannot see.
import svarStyles from "@svar-ui/react-gantt/all.css";
import iconStyles from "../../../modules/PowerShellUniversal.Component.Gantt/Components/svarIcons.css";
import moduleStyles from "../../../modules/PowerShellUniversal.Component.Gantt/Components/gantt.css";

export { default } from "../../../modules/PowerShellUniversal.Component.Gantt/Components/Gantt.jsx";
export const pageStyles = [svarStyles, iconStyles, moduleStyles];

// The event calendar for the documentation site, loaded only on pages that show one (a lazy chunk of
// charts.js). Its stylesheets go into the page as in PSU, not into a shadow root: the module's dark
// values hang on <html data-theme>, which a shadow root's selectors cannot see.
import "@event-calendar/core/index.css";
import "../../../modules/PowerShellUniversal.Component.EventCalendar/Components/eventcalendar.css";

export { default } from "../../../modules/PowerShellUniversal.Component.EventCalendar/Components/EventCalendar.jsx";

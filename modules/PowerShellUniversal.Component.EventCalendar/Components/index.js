import { withComponentFeatures } from "universal-dashboard";
import "@event-calendar/core/index.css";
import "./eventcalendar.css";
import EventCalendar from "./EventCalendar";

// The string is the `type` New-UDEventCalendar returns.
UniversalDashboard.register("ud-eventcalendar", withComponentFeatures(EventCalendar));

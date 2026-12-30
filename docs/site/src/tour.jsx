// The tour module for the documentation site, loaded only on pages that show it (a lazy chunk of charts.js).
// A tour explains the page around it, so an example here is a small page: the module's own components, and
// plain stand-ins for the PSU components they point at (TourExample.ps1). The windows stand on the page's
// body, so the stylesheets go into the page as the survey form's do.
import React, { useState } from "react";
import driverStyles from "driver.js/dist/driver.css";
import hintStyles from "driver.js/dist/hints.css";
import checklistStyles from "driver.js/dist/checklist.css";
import moduleStyles from "../../../modules/PowerShellUniversal.Component.Tour/Components/tour.css";
import Checklist from "../../../modules/PowerShellUniversal.Component.Tour/Components/Checklist.jsx";
import Highlight from "../../../modules/PowerShellUniversal.Component.Tour/Components/Highlight.jsx";
import HintGroup from "../../../modules/PowerShellUniversal.Component.Tour/Components/HintGroup.jsx";
import Tour from "../../../modules/PowerShellUniversal.Component.Tour/Components/Tour.jsx";

export const pageStyles = [driverStyles, hintStyles, checklistStyles, moduleStyles];

/** PSU's message bus, as far as Start-UDTour and the other commands need it. */
function connectBus() {
    if (window.UniversalDashboard) return;
    const listeners = new Map();
    window.UniversalDashboard = {
        subscribe(id, listener) {
            const token = Symbol(id);
            listeners.set(token, { id, listener });
            return token;
        },
        unsubscribe: (token) => void listeners.delete(token),
        publish: (id, event) => [...listeners.values()].filter((entry) => entry.id === id).forEach(({ listener }) => listener(id, event))
    };
}

const send = (commands) => commands.forEach(({ id, command }) => window.UniversalDashboard.publish(id, { type: "setState", state: { command } }));

function Button({ id, text, variant, commands }) {
    return <button type="button" id={id} className={`psu-part-button psu-part-${variant}`} onClick={() => send(commands)}>{text}</button>;
}

// PSU's fields are MUI form controls: the class by which the module lights the label with the field
function Field({ id, label, children }) {
    return <label className="psu-part-field MuiFormControl-root" htmlFor={id}><span>{label}</span>{children}</label>;
}

function Textbox({ id, label, value }) {
    return <Field id={id} label={label}><input id={id} type="text" autoComplete="off" defaultValue={value} /></Field>;
}

function Select({ id, label, value, options }) {
    const [chosen, choose] = useState(value);
    return <Field id={id} label={label}><select id={id} value={chosen} onChange={(e) => choose(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.name}</option>)}</select></Field>;
}

const Link = ({ text, url }) => <a className="psu-part-link" href={url}>{text}</a>;

const PARTS = {
    "ud-tour": Tour, "ud-highlight": Highlight, "ud-hint-group": HintGroup, "ud-checklist": Checklist,
    "site-button": Button, "site-textbox": Textbox, "site-select": Select, "site-link": Link
};

/** PSU's renderer for what stands in -Content. */
const render = (parts) => [parts].flat().map((part, i) => <Part key={part.id || i} part={part} />);

/** A component with its events: `step0OnCheck` and `onFinish` show what they would send. */
function Part({ part, onEvent }) {
    const Component = PARTS[part.type];
    const events = Object.entries(part).filter(([, value]) => value === "__event__").map(([key]) => {
        const name = key.replace(/^(step|item)\d+/, "");
        return [key, async (data) => onEvent(`-${name[0].toUpperCase()}${name.slice(1)}`, data)];
    });
    return <Component {...part} {...Object.fromEntries(events)} render={render} />;
}

/** The small page of an example. */
export default function TourPage({ parts, onEvent, locale }) {
    connectBus();
    return <div className="psu-parts">{parts.map((part, i) => <Part key={part.id || i} part={{ locale, ...part }} onEvent={onEvent} />)}</div>;
}

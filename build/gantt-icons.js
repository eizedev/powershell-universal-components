// Writes the Gantt module's Components/svarIcons.css from the paths in Components/icons.js: SVAR's
// controls name icons of a font the module does not load. Run it after a change to those paths;
// tests/js/gantt-tokens.test.js fails until then.
import { writeFileSync } from "node:fs";
import { svarIconRules } from "../modules/PowerShellUniversal.Component.Gantt/Components/icons.js";

const HEAD = "/* The icons SVAR's controls name, as masks. Written by `node build/gantt-icons.js` from icons.js. */\n";
export const stylesheet = () => `${HEAD}${svarIconRules()}\n`;

if (process.argv[1] === import.meta.filename) {
    writeFileSync(new URL("../modules/PowerShellUniversal.Component.Gantt/Components/svarIcons.css", import.meta.url), stylesheet());
}

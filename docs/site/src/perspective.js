// The Perspective component for the documentation site, loaded only on pages that show one (a lazy
// chunk of charts.js, about 7 MB with Perspective's WebAssembly). The module's index.js sets the engine
// up the same way inside PSU. Its themes come as text (see webpack.config.cjs), for charts.jsx to put into
// the page: the viewer's light DOM reads them there, as in PSU.
import themes from "@perspective-dev/viewer/dist/css/themes.css";

if (!window.__psuPerspective) {
    window.__psuPerspective = import("../../../modules/PowerShellUniversal.Component.Perspective/Components/engine.js").then((m) => m.default);
}

export { default } from "../../../modules/PowerShellUniversal.Component.Perspective/Components/Perspective.jsx";
export const pageStyles = [themes];

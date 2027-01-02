const path = require("path");
const { IgnorePlugin } = require("webpack");
const playerLanguages = require("../../modules/PowerShellUniversal.Component.Media/playerLanguages.cjs");

/*
 * The live examples of the documentation site: charts.js mounts the modules' own React components (the
 * same files PSU loads) into the Zensical pages, with React and ReactDOM bundled here - in PSU they come
 * from the page. Perspective, the pivot report, the event calendar, the survey form, the Gantt chart, the media components, the tour, the barcode and the command palette are lazy chunks
 * (perspective.js, pivot.js, eventcalendar.js, survey.js, gantt.js, media.js, tour.jsx, barcode.js, commandpalette.js), loaded only by a page that shows them; each carries its stylesheets as text, which charts.jsx puts into the page
 * itself (see there). Packages resolve from this folder first, then from the modules' own
 * node_modules (Perspective, pivotkit, EventCalendar, SurveyJS, SVAR React Gantt, Swiper and the other media libraries, driver.js, bwip-js, kbar), so every package keeps the version pinned in its module's lock
 * file. CSS is webpack's own, configured as in build/webpack.base.cjs.
 */
const repoRoot = path.resolve(__dirname, "..", "..");
const siteModules = path.join(__dirname, "node_modules");
const perspectiveModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Perspective", "node_modules");
const pivotModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Pivot", "node_modules");
const calendarModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.EventCalendar", "node_modules");
const surveyModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Survey", "node_modules");
const mediaModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Media", "node_modules");
const ganttModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Gantt", "node_modules");
const escapeIds = require(path.join(ganttModules, "..", "escapeIds.cjs"));
const tourModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Tour", "node_modules");
const barcodeModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Barcode", "node_modules");
const paletteModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.CommandPalette", "node_modules");
const freeFonts = require(path.join(barcodeModules, "..", "freeFonts.cjs"));

module.exports = {
    mode: "production",
    devtool: false,
    context: __dirname,
    entry: { charts: path.join(__dirname, "src", "charts.jsx") },
    output: {
        path: process.env.SITE_OUT || path.join(repoRoot, "docs", "assets", "charts"),
        filename: "[name].js",
        chunkFilename: "[name].js",
        clean: true
    },
    module: {
        rules: [
            {
                test: /\.(js|jsx|mjs)$/,
                include: [path.join(__dirname, "src"), path.join(repoRoot, "modules"), path.join(repoRoot, "shared", "js")],
                exclude: /node_modules/,
                use: {
                    loader: "babel-loader",
                    options: {
                        babelrc: false,
                        configFile: false,
                        presets: [
                            ["@babel/preset-env", { targets: "> 0.5%, last 2 Chrome versions, last 2 Firefox versions, last 2 Safari versions, not dead" }],
                            ["@babel/preset-react", { runtime: "classic" }]
                        ]
                    }
                }
            },
            { test: /\.(js|jsx|mjs)$/, resolve: { fullySpecified: false } },
            // as in the Gantt module's bundle
            { test: escapeIds.FILES, use: path.join(ganttModules, "..", "escapeIds.cjs") },
            // as in the Barcode module's bundle
            { test: freeFonts.FILES, use: path.join(barcodeModules, "..", "freeFonts.cjs") },
            // Perspective: its WebAssembly inline (Components/engine.js decodes it)
            { test: /\.wasm$/, type: "asset/inline" },
            {
                test: /\.css$/,
                oneOf: [
                    // the pivot report's styles as text: charts.jsx puts them into the report's shadow root
                    // (the module's side-effect imports of them then add nothing to the page). The files
                    // have no @import or url(), so their source is the text. Not exportType "text":
                    // SVAR's stylesheet without the web fonts it would load from its maker, as in the module's bundle
                    {
                        include: [path.join(ganttModules, "@svar-ui", "react-gantt", "dist-full", "index.css")],
                        type: "asset/source",
                        use: path.join(ganttModules, "..", "stripFontFaces.cjs")
                    },
                    // webpack 5.113 writes a CSS module that is not concatenated into its importer
                    // (pivotkit's, in another chunk) as module.exports = "...", while the importer reads
                    // its default export and gets undefined
                    // Perspective's themes and the styles of the event calendar, the survey form, the Gantt chart, the media module, the tour, the barcode and the command palette as text too: charts.jsx keeps
                    // them next to the component, where the site's instant navigation does not remove them
                    // as it does the <style>s webpack injects into <head>
                    {
                        include: [
                            path.join(pivotModules, "pivotkit-react"), path.join(repoRoot, "modules", "PowerShellUniversal.Component.Pivot", "Components"),
                            path.join(perspectiveModules, "@perspective-dev", "viewer", "dist", "css"),
                            path.join(calendarModules, "@event-calendar", "core", "dist"), path.join(repoRoot, "modules", "PowerShellUniversal.Component.EventCalendar", "Components"),
                            path.join(surveyModules, "survey-core", "survey-core.css"), path.join(repoRoot, "modules", "PowerShellUniversal.Component.Survey", "Components"),
                            path.join(repoRoot, "modules", "PowerShellUniversal.Component.Gantt", "Components"),
                            mediaModules, path.join(repoRoot, "modules", "PowerShellUniversal.Component.Media", "Components"),
                            path.join(tourModules, "driver.js", "dist"), path.join(repoRoot, "modules", "PowerShellUniversal.Component.Tour", "Components"),
                            path.join(repoRoot, "modules", "PowerShellUniversal.Component.Barcode", "Components"),
                            path.join(repoRoot, "modules", "PowerShellUniversal.Component.CommandPalette", "Components")
                        ],
                        type: "asset/source"
                    },
                    { parser: { exportType: "style" } }
                ]
            }
        ]
    },
    plugins: [playerLanguages(IgnorePlugin)],
    experiments: { asyncWebAssembly: false, syncWebAssembly: false, css: true },
    optimization: { minimizeOptions: { css: false } },
    resolve: { extensions: [".js", ".jsx", ".mjs"], modules: [siteModules, perspectiveModules, pivotModules, calendarModules, surveyModules, ganttModules, mediaModules, tourModules, barcodeModules, paletteModules, "node_modules"] },
    resolveLoader: { modules: [siteModules, "node_modules"] },
    performance: { hints: false }
};

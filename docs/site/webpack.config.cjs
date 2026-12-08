const path = require("path");

/*
 * The live examples of the documentation site: charts.js mounts the modules' own React components (the
 * same files PSU loads) into the Zensical pages, with React and ReactDOM bundled here - in PSU they come
 * from the page. Perspective and the pivot report are lazy chunks (perspective.js, pivot.js), loaded only
 * by a page that shows them; the pivot chunk carries its stylesheets as text for the shadow root it is
 * drawn in. Packages resolve from this folder first, then from the modules' own
 * node_modules (Perspective, pivotkit), so every package keeps the version pinned in its module's lock
 * file. CSS is webpack's own, configured as in build/webpack.base.cjs.
 */
const repoRoot = path.resolve(__dirname, "..", "..");
const siteModules = path.join(__dirname, "node_modules");
const perspectiveModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Perspective", "node_modules");
const pivotModules = path.join(repoRoot, "modules", "PowerShellUniversal.Component.Pivot", "node_modules");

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
            // Perspective: its WebAssembly inline (Components/engine.js decodes it), its themes as CSS
            { test: /\.wasm$/, type: "asset/inline" },
            {
                test: /\.css$/,
                oneOf: [
                    // the pivot report's styles as text: charts.jsx puts them into the report's shadow root
                    // (the module's side-effect imports of them then add nothing to the page). The files
                    // have no @import or url(), so their source is the text. Not exportType "text":
                    // webpack 5.113 writes a CSS module that is not concatenated into its importer
                    // (pivotkit's, in another chunk) as module.exports = "...", while the importer reads
                    // its default export and gets undefined
                    {
                        include: [path.join(pivotModules, "pivotkit-react"), path.join(repoRoot, "modules", "PowerShellUniversal.Component.Pivot", "Components")],
                        type: "asset/source"
                    },
                    { parser: { exportType: "style" } }
                ]
            }
        ]
    },
    experiments: { asyncWebAssembly: false, syncWebAssembly: false, css: true },
    optimization: { minimizeOptions: { css: false } },
    resolve: { extensions: [".js", ".jsx", ".mjs"], modules: [siteModules, perspectiveModules, pivotModules, "node_modules"] },
    resolveLoader: { modules: [siteModules, "node_modules"] },
    performance: { hints: false }
};

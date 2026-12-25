// Shared configuration of all modules: build/webpack.base.cjs
const path = require("path");
const { NormalModuleReplacementPlugin, SourceMapDevToolPlugin } = require("webpack");
const config = require("../../build/webpack.base.cjs")(__dirname);

// The bundle's source map stays a file next to it, but without `devtool` webpack's CSS generator does
// not also inline a base64 map into each stylesheet it embeds (about a quarter of the bundle for
// survey-core's CSS)
config.devtool = false;

// SurveyJS draws with a React that loads only addresses the form may use (Components/guardedReact.js);
// everything else gets PSU's own. webpack asks for externals by the name before the replacement, so both know it.
const guardedReact = path.join(__dirname, "Components", "guardedReact.js");
const isDrawing = (issuer) => /[\\/]node_modules[\\/]survey-react-ui[\\/]/.test(issuer);
const fromPsu = config.externals;
config.externals = ({ request, contextInfo }, answer) => (request === "react" && isDrawing(contextInfo.issuer) ? answer() : answer(null, fromPsu[request]));
config.plugins = [
    ...(config.plugins || []),
    new NormalModuleReplacementPlugin(/^react$/, (resource) => {
        if (isDrawing(resource.contextInfo.issuer)) resource.request = guardedReact;
    }),
    new SourceMapDevToolPlugin({ filename: "[file].map" })
];

module.exports = config;

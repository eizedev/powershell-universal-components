// Shared configuration of all modules: build/webpack.base.cjs
const path = require("path");
const { SourceMapDevToolPlugin } = require("webpack");
const config = require("../../build/webpack.base.cjs")(__dirname);

// The bundle's source map stays a file next to it, but without `devtool` webpack's CSS generator does
// not also inline a base64 map into each stylesheet it embeds
config.devtool = false;
config.plugins = [...(config.plugins || []), new SourceMapDevToolPlugin({ filename: "[file].map" })];
config.module.rules.push({ test: /[\\/]@svar-ui[\\/].*\.css$/, sideEffects: true, use: path.join(__dirname, "stripFontFaces.cjs") });

module.exports = config;

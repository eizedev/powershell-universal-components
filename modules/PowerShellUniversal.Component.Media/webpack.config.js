// Shared configuration of all modules: build/webpack.base.cjs
const { IgnorePlugin, SourceMapDevToolPlugin } = require("webpack");
const playerLanguages = require("./playerLanguages.cjs");
const config = require("../../build/webpack.base.cjs")(__dirname);

// The bundle's source map stays a file next to it, but without `devtool` webpack's CSS generator does
// not also inline a base64 map into each stylesheet it embeds
config.devtool = false;
config.plugins = [
    ...(config.plugins || []),
    new SourceMapDevToolPlugin({ filename: "[file].map" }),
    playerLanguages(IgnorePlugin)
];
// one file: PSU serves only the bundle, no chunks beside it
config.module.parser.javascript = { dynamicImportMode: "eager" };

module.exports = config;

// Shared configuration of all modules: build/webpack.base.cjs
const { IgnorePlugin, SourceMapDevToolPlugin } = require("webpack");
const config = require("../../build/webpack.base.cjs")(__dirname);

// The bundle's source map stays a file next to it, but without `devtool` webpack's CSS generator does
// not also inline a base64 map into each stylesheet it embeds (about a quarter of the bundle for
// @event-calendar/core's CSS)
config.devtool = false;
config.plugins = [
    ...(config.plugins || []),
    new SourceMapDevToolPlugin({ filename: "[file].map" }),
    // Video.js loads its 50 languages as files of their own, which PSU does not serve; the bundle holds the
    // two of this module's own texts (Components/labels.js), and the player is English in every other
    new IgnorePlugin({ checkResource: (request, context) => /[\\/]@videojs[\\/]/.test(context) && /locales\/(?!(?:de|en)(?:\.js)?$)[\w-]+(?:\.js)?$/.test(request) })
];
// one file: PSU serves only the bundle, no chunks beside it
config.module.parser.javascript = { dynamicImportMode: "eager" };

module.exports = config;

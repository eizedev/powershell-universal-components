// Shared configuration of all modules: build/webpack.base.cjs
const freeFonts = require("./freeFonts.cjs");

const config = require("../../build/webpack.base.cjs")(__dirname);
config.module.rules.push({ test: freeFonts.FILES, use: require.resolve("./freeFonts.cjs") });
module.exports = config;

const fs = require("fs");
const path = require("path");

// the manifest's ModuleVersion, as Build-Module.ps1 names the module folder
function moduleVersion(moduleDir) {
    const manifest = fs.readFileSync(path.join(moduleDir, `${path.basename(moduleDir)}.psd1`), "utf8");
    const versions = [...manifest.matchAll(/^\s*ModuleVersion\s*=\s*'([^']*)'/gm)].map((m) => m[1]);
    if (versions.length !== 1 || !/^\d+\.\d+\.\d+$/.test(versions[0])) throw new Error(`expected one ModuleVersion x.y.z in the manifest, found ${JSON.stringify(versions)}`);
    return versions[0];
}

/*
 * Webpack configuration shared by every module: one bundle index.<hash>.bundle.js, React, ReactDOM
 * and UniversalDashboard taken from PSU at runtime (React 18.3.1 in PSU 2026.3.4; bundling them again
 * breaks hooks), and the repository's shared/js compiled into each bundle, so every module installs
 * on its own.
 *
 * Babel options are inline (not .babelrc): a .babelrc only applies inside its own package, and the
 * shared code lives outside the module folder.
 */
function config(moduleDir) {
    const repoRoot = path.resolve(__dirname, "..");
    return {
        mode: "production",
        devtool: "source-map",
        context: moduleDir,
        entry: { index: path.join(moduleDir, "Components", "index.js") },
        output: {
            path: path.join(moduleDir, "dist"),
            filename: "[name].[contenthash].bundle.js",
            libraryTarget: "umd",
            // module and version: the bundle marks its <style> elements with it (data-webpack), so two
            // installed versions on one page keep their own styles instead of replacing each other's
            uniqueName: `${path.basename(moduleDir)}@${moduleVersion(moduleDir)}`,
            clean: true
        },
        // webpack's own CSS (still an experiment in webpack 5): an imported .css file becomes a module
        // that adds a <style> to the page when the bundle runs (exportType "style"), so the one
        // registered bundle carries the styles; PSU would not serve a separate .css file
        experiments: { css: true },
        // keep the CSS as its packages ship it: the CSS minimizer rewrites rules for the browserslist
        // target (light-dark() in Perspective's themes among them), which changes what the page sees
        optimization: { minimizeOptions: { css: false } },
        module: {
            parser: { css: { exportType: "style" } },
            rules: [
                {
                    test: /\.(js|jsx|mjs)$/,
                    include: [path.join(moduleDir, "Components"), path.join(repoRoot, "shared", "js")],
                    use: {
                        loader: "babel-loader",
                        options: {
                            babelrc: false,
                            configFile: false,
                            presets: [
                                ["@babel/preset-env", { targets: "> 0.5%, last 2 Chrome versions, last 2 Firefox versions, last 2 Safari versions, not dead" }],
                                // classic: JSX becomes React.createElement on PSU's React global (Babel 8 defaults
                                // to the automatic runtime, which imports react/jsx-runtime)
                                ["@babel/preset-react", { runtime: "classic" }]
                            ]
                        }
                    }
                },
                // ESM folders ("type": "module", for node --test) would require file extensions in
                // every import; webpack resolves them like in CommonJS
                { test: /\.(js|jsx|mjs)$/, resolve: { fullySpecified: false } }
            ]
        },
        resolve: {
            extensions: [".js", ".jsx", ".mjs"],
            // files outside the module folder (shared/js) resolve packages from the module's node_modules
            modules: [path.join(moduleDir, "node_modules"), "node_modules"]
        },
        resolveLoader: { modules: [path.join(moduleDir, "node_modules"), "node_modules"] },
        externals: {
            UniversalDashboard: "UniversalDashboard",
            react: "react",
            "react-dom": "reactdom"
        },
        performance: { hints: false }
    };
}

module.exports = config;
module.exports.moduleVersion = moduleVersion;

// The module standard, as far as a script can check it (docs/development/module-standard.md). It reads the
// code of every module and compares what it finds with list.json beside it, so older modules stay green
// and a new gap fails. CI also runs the copy on main, with main's list, on a pull request's code
// (.github/workflows/module-standard.yml). What counts as a gap is decided in this folder.
//
//   npm run standard                        every gap, with file and line
//   npm run standard -- Gantt               one module
//   node build/standard/check.js --new      only gaps that are not in the list
//   node build/standard/check.js --update   lower the list to what is left; it never adds a gap
//   --dir <folder>  --list <file>           other code, another list
//   --known-stale                           a list with closed gaps is fine (main's list on a pull request)
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGE_OPTIONS } from "../javascript-sources.js";
import { offStandard, sharedLook } from "./shared-look.js";
import { declarations, literals } from "./stylesheet-literals.js";

const root = fileURLToPath(new URL("../..", import.meta.url));
const PREFIX = "PowerShellUniversal.Component.";

/** The code to check. Not SOURCES of javascript-sources.js: a change there must not take a module out of this check. */
const CODE = ["modules/*/Components/**/*.{js,jsx,mjs}", "shared/js/**/*.{js,jsx,mjs}"];

/** Files that hold the defaults of the tokens, the one place for fixed values in code. */
const TOKEN_DEFAULTS = /ECharts\/Components\/(themes|fillText|look)\.js$/;

/** The names under which code sets a design value. */
const DESIGN = new RegExp(`^(${[
    "color|fill|stroke|background|bgcolor|(background|border|textBorder|shadow|textShadow|outline|text|label)Color",
    "fontSize|fontWeight|fontFamily|lineHeight|letterSpacing",
    "border|borderWidth|borderRadius|r|rx|ry|outline|outlineWidth|boxShadow|shadowBlur|strokeWidth|lineWidth|opacity",
    "gap|rowGap|columnGap|itemGap|nameGap|distance|(margin|padding)(Top|Right|Bottom|Left|Inline|Block)?",
    "symbolSize|itemWidth|itemHeight|itemSize|barWidth|barMaxWidth",
].join("|")})$`);

/** The names of constants and of a function's defaults that hold one, such as LABEL_SIZE or borderRadius. */
const DESIGN_CONSTANT = /((font|label|text|title|icon|symbol)Size|colou?r|radius|padding|margin|.gap|opacity|alpha|fontWeight|lineHeight|(line|stroke|border|bar|item)Width|itemHeight|shadowBlur)$/i;

/** Words and shapes that are no design value: 0 and 1 switch something off and on. */
const SHAPE = /^(-?[01]|0px|1px|50%|100%|none|auto|normal|inherit|initial|unset|transparent|currentColor|source|self)$/i;
/** A colour or a size inside any string, such as "1px solid #ccc", "var(--x, 12px)" or a style text. */
const IN_TEXT = /(?<![\w&/-])#(?:[\da-f]{8}|[\da-f]{6}|(?=\d*[a-f])[\da-f]{3,4}|(?<=(?:solid|dashed|dotted|:|,)\s*#)\d{3,4})(?![\w-])|\b(?:rgba?|hsla?)\([\d.][^)]*\)|(?<![\w.-])-?\d*\.?\d+(?:px|rem|em|pt)\b/gi;
/** Words a property such as `color` or `fill` also takes, which are no colour; MUI's names for its theme's colours too. */
const NO_COLOUR = /^(category|gradient|forwards|backwards|both|value|series|data|status|color|primary|secondary|error|warning|info|success|default)$/;

/** A parameter's standard name for each name a module may keep only as an alias. */
const RENAMED = Object.freeze({ FileName: "ExportFileName", NoToolbox: "NoToolbar", HideProgress: "NoProgress", Config: "Options" });

const ADVICE = Object.freeze({
    "fixed-value": "Take the value from a CSS token: its default stands in the module's --psu-default-* block (in ECharts, themes.js for colours and look.js for sizes), and the themes page lists it. A constant in code is still a fixed value.",
    "hidden-value": "A number in a composed colour, in an argument such as fade(color, 0.75) or inside a function of a file of defaults is a fixed value too. Declare it once with the defaults, under a name; a value several modules need goes into shared/css/base-values.css.",
    "off-standard": "Take a shared value: shared/css/base-values.css has the colours, font sizes, corners, distances and control heights of every module. A comment beside the value is no permission.",
    "page-tokens": "Read tokens from the component's own element, so a class or -Style on one component works.",
    touch: "On a touch screen a finger needs 44 px: under @media (pointer: coarse) give the control that size, or an invisible area of it (docs/development/shared-look.md, Touch screens).",
    parameters: "Use the shared name (docs/development/module-standard.md, Parameters) and keep the old one as [Alias()].",
});

/**
 * The rules of a list without "rules". A list names the rules it was made with, because main's list cannot hold
 * the known gaps of a rule that a change brings in: such a rule counts against the change's own list only, until
 * it is merged.
 */
const FIRST_RULES = Object.freeze(["fixed-value", "page-tokens", "parameters"]);
export const RULES = Object.freeze(Object.keys(ADVICE));
const ruleOf = ({ gap }) => gap.slice(0, gap.indexOf(":"));

/** The colours and sizes in a string; a condition on the window's width is none. */
const inText = (text) => (/\((min|max)-(width|height)/.test(text) ? [] : (text.match(IN_TEXT) ?? []).filter((found) => !SHAPE.test(found)));

/** "border-radius" and BORDER_RADIUS as borderRadius. */
const camel = (name) => (/^[A-Z\d_]+$/.test(name) ? name.toLowerCase() : name).replace(/[-_](\w)/g, (_, letter) => letter.toUpperCase());

/** The fixed values an expression can give: "#fff", 12, and both sides of `wide ? 12 : 10`. */
function fixed(node) {
    switch (node?.type) {
        case "Literal": {
            if (typeof node.value === "string" && /^--|var\(/.test(node.value)) return inText(node.value);
            return ["number", "string"].includes(typeof node.value) && node.value !== "" && !SHAPE.test(node.value) && !NO_COLOUR.test(node.value) ? [String(node.value)] : [];
        }
        case "TemplateLiteral": return node.expressions.length === 0 ? fixed({ type: "Literal", value: node.quasis[0].value.cooked }) : [];
        case "UnaryExpression": return fixed(node.argument);
        case "ConditionalExpression": return [...fixed(node.consequent), ...fixed(node.alternate)];
        case "LogicalExpression": return [...fixed(node.left), ...fixed(node.right)];
        case "ArrayExpression": return node.elements.flatMap(fixed);
        case "JSXExpressionContainer": return fixed(node.expression);
        case "CallExpression": return node.callee.object?.name === "Math" ? node.arguments.flatMap(fixed) : [];
        default: return [];
    }
}

/** The list in `[a, b].join(",")`, or nothing. */
const joined = (node) => (node.type === "CallExpression" && node.callee.property?.name === "join" && node.callee.object.type === "ArrayExpression" ? node.callee.object.elements : undefined);

/** The text of a template, of strings added up or of a joined list, with "\0" for each computed part: "rgba(\0,0.75)". */
function composed(node) {
    if (node?.type === "TemplateLiteral") return node.quasis.map((part, i) => (part.value.cooked ?? "") + (i < node.expressions.length ? composed(node.expressions[i]) : "")).join("");
    if (node?.type === "BinaryExpression" && node.operator === "+") return composed(node.left) + composed(node.right);
    if (node && joined(node)) return joined(node).map(composed).join(node.arguments[0] ? composed(node.arguments[0]) : ",");
    if (node?.type === "ConditionalExpression") return `${composed(node.consequent)} ${composed(node.alternate)}`;
    if (node?.type === "LogicalExpression") return `${composed(node.left)} ${composed(node.right)}`;
    return node?.type === "Literal" ? String(node.value) : "\0";
}

/** The colour functions in a text, each with what its parentheses hold: "rgba(\0,0.75)", "color-mix(in srgb, var(--x) 75%, \0)". */
function colourFunctions(text) {
    return [...text.matchAll(/\b(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color|color-mix)\(/gi)].map(({ index }) => {
        let open = 0;
        for (let at = index; at < text.length; at++) {
            if (text[at] === "(") open++;
            if (text[at] === ")" && --open === 0) return text.slice(index, at + 1);
        }
        return text.slice(index);
    });
}

/** The numbers written into colours that are computed otherwise: "0.75" in "rgba(\0,0.75)". */
const inComposedColour = (text) => colourFunctions(text).filter((colour) => colour.includes("\0")).flatMap((colour) => colour.match(/(?<![\w.#-])\d*\.?\d+%?/g) ?? []).filter((n) => !SHAPE.test(n));

/** Collects the parameters of every function by its name and file, so a value given to one is known by its job. A method stands as ".name". */
const collectorFor = (parameters) => ({
    create({ filename }) {
        const keep = (name, { params }) => parameters.set(name, [...(parameters.get(name) ?? []), { filename, names: params.map((p) => p.left?.name ?? p.name) }]);
        return {
            FunctionDeclaration: (n) => { if (n.id) keep(n.id.name, n); },
            VariableDeclarator: (n) => { if (/Function/.test(n.init?.type)) keep(n.id.name, n.init); },
            // h = { fade(color, opacity) {}, dim: (color, opacity) => ... } and the methods of a class
            "Property, MethodDefinition": (n) => { if (/Function/.test(n.value?.type)) keep(`.${n.key.name ?? n.key.value}`, n.value); },
        };
    },
});

const inFunction = (node) => { for (let at = node.parent; at; at = at.parent) if (/Function/.test(at.type)) return true; return false; };

/** The names a value stands under, from its constant down to its key: "FONT_SIZES.small". */
function pathOf(node) {
    const names = [];
    for (let at = node; at; at = at.parent) {
        if (at.type === "Property") names.unshift(at.key.name ?? at.key.value);
        if (at.type === "VariableDeclarator") names.unshift(at.id.name);
    }
    return names.join(".");
}

/** The ESLint rule that reports a gap as "<check>: <what>". The defaults of the tokens are held against the shared look. */
const ruleFor = (look, parameters) => ({
    create(context) {
        const defaults = TOKEN_DEFAULTS.test(context.filename.replaceAll("\\", "/"));
        const hidden = (node, name, values) => { if (values.length > 0) context.report({ node, message: `hidden-value: ${name}: ${values.join(", ")}` }); };
        /** A whole composed text, not its parts. */
        const colour = (node) => {
            let whole = node;
            while (["BinaryExpression", "TemplateLiteral", "ConditionalExpression", "LogicalExpression"].includes(whole.parent.type)) whole = whole.parent;
            const inList = whole.parent.type === "ArrayExpression" && joined(whole.parent.parent.parent ?? whole);
            if (whole === node && !inList) hidden(node, "colour", inComposedColour(composed(node)));
        };
        const reported = [];
        const report = (node, name, value, names = DESIGN) => {
            const values = names.test(camel(String(name ?? ""))) ? fixed(value) : [];
            if (values.length === 0) return;
            if (defaults) return inFunction(node) ? hidden(node, name, values) : undefined;
            reported.push(value.range);
            context.report({ node, message: `fixed-value: ${name}: ${values.join(", ")}` });
        };
        /** Any other string with a colour or a size in it, wherever it stands. */
        const text = (node, value) => {
            const values = defaults || node.parent.type === "ImportDeclaration" || reported.some(([from, to]) => from <= node.range[0] && node.range[1] <= to) ? [] : inText(value);
            if (values.length > 0) context.report({ node, message: `fixed-value: text: ${values.join(", ")}` });
        };
        const nameOf = (key) => key?.name ?? key?.value;
        const imported = new Set();
        return {
            ImportDeclaration: (n) => { if (n.source.value.startsWith(".")) n.specifiers.forEach(({ local }) => imported.add(local.name)); },
            Property: (n) => report(n, nameOf(n.key), n.value),
            JSXAttribute: (n) => report(n, nameOf(n.name), n.value),
            VariableDeclarator: (n) => report(n, n.id.name, n.init, DESIGN_CONSTANT),
            AssignmentPattern: (n) => report(n, n.left.name, n.right, DESIGN_CONSTANT),
            Literal(n) {
                if (typeof n.value === "string") text(n, n.value);
                if (!defaults || n.parent.type === "ImportDeclaration" || !["string", "number"].includes(typeof n.value)) return;
                const name = pathOf(n);
                const off = name ? offStandard(look, name, n.value) : [];
                if (off.length > 0) context.report({ node: n, message: `off-standard: ${name}: ${off.join(", ")}` });
            },
            "TemplateLiteral, BinaryExpression, ConditionalExpression": colour,
            TemplateElement: (n) => text(n, n.value.cooked ?? ""),
            AssignmentExpression: (n) => report(n, nameOf(n.left.property) ?? n.left.name, n.right),
            // s.label.fontSize || 12
            LogicalExpression: (n) => { colour(n); if (n.left.type === "MemberExpression" && !["Property", "VariableDeclarator"].includes(n.parent.type)) report(n, nameOf(n.left.property), n.right); },
            CallExpression(n) {
                if (joined(n)) colour(n);
                const called = n.callee.name ?? n.callee.property?.name;
                const kept = (name) => parameters.get(name) ?? [];
                const here = ({ filename }) => filename === context.filename;
                // fade() is the function of this file, or every one of that name elsewhere. h.fade() is a method of this
                // file, or what the imported h can hold; the method of anything else, such as map.set(), is not known
                const all = n.callee.type === "Identifier" ? kept(called) : [...kept(`.${called}`), ...(imported.has(n.callee.object?.name) ? kept(called) : [])];
                const own = imported.has(n.callee.object?.name) ? [] : all.filter(here);
                const meant = own.length > 0 || (n.callee.type !== "Identifier" && !imported.has(n.callee.object?.name)) ? own : all;
                n.arguments.forEach((value, i) => {
                    const name = meant.map(({ names }) => names[i]).find((one) => DESIGN_CONSTANT.test(one ?? ""));
                    // a word such as "font-size" is no value: another function of that name takes it
                    if (name) hidden(value, `${called}(${name})`, fixed(value).filter((v) => /^[-.\d#]|\(/.test(v)));
                });
                const text = n.arguments[0] && context.sourceCode.getText(n.arguments[0]);
                const page = text === "document.documentElement" || (n.arguments[0]?.type === "Identifier" && /(const|let) \w+ = document\.documentElement\b/.test(context.sourceCode.text) && new RegExp(`(const|let) ${text} = document\\.documentElement\\b`).test(context.sourceCode.text));
                if ((n.callee.name ?? n.callee.property?.name) === "getComputedStyle" && page) context.report({ node: n, message: "page-tokens: getComputedStyle(<html>)" });
            },
        };
    },
});

const posix = (dir, file) => relative(dir, file).replaceAll("\\", "/");
/** "Gantt" for a file of modules/PowerShellUniversal.Component.Gantt/, "shared" for shared/. */
const moduleOf = (path) => (path.startsWith("modules/") ? path.split("/")[1].replace(PREFIX, "") : "shared");

async function scriptGaps(dir, look) {
    const { ESLint } = await import("eslint");
    const linter = (rule) => new ESLint({ cwd: dir, overrideConfigFile: true, allowInlineConfig: false, errorOnUnmatchedPattern: false, overrideConfig: { files: ["**/*.{js,jsx,mjs}"], languageOptions: LANGUAGE_OPTIONS, plugins: { standard: { rules: { gaps: rule } } }, rules: { "standard/gaps": "error" } } });
    const parameters = new Map();
    await linter(collectorFor(parameters)).lintFiles(CODE);
    const results = await linter(ruleFor(look, parameters)).lintFiles(CODE);
    return results.flatMap(({ filePath, messages }) => messages.map((m) => {
        if (m.fatal) throw new Error(`standard: ${posix(dir, filePath)}: ${m.message}`);
        return { file: posix(dir, filePath), line: m.line, gap: m.message };
    }));
}

function stylesheetGaps(dir, modules) {
    return [...modules.map((module) => join(dir, "modules", module, "Components")), join(dir, "shared")].flatMap((folder) => {
        if (!existsSync(folder)) return [];
        return readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(".css")).flatMap((name) => {
            const file = posix(dir, join(folder, name));
            // an icon drawn in a url() has no value an app sets; a fallback in a fallback becomes one var()
            let text = readFileSync(join(folder, name), "utf8").replace(/url\("[^"]*"\)/g, "url()");
            for (let before = ""; before !== text;) [before, text] = [text, text.replace(/var\((--[\w-]+),\s*var\([^()]*\)\)/g, "var($1)")];
            return literals(text, "--psu-default-", "-sr").map((found) => {
                const [, line, prop, bad] = /^line (\d+): .*\{ ([\w-]+): .*\((.*)\)$/s.exec(found);
                return { file, line: Number(line), gap: `fixed-value: ${prop}: ${bad}` };
            });
        });
    });
}

/** Defaults of a stylesheet that are not in the shared look. Its block of shared values is read like the rest. */
function defaultGaps(dir, modules, look) {
    return modules.map((module) => join(dir, "modules", module, "Components")).filter((folder) => existsSync(folder)).flatMap((folder) =>
        readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(".css")).flatMap((name) => {
            const text = readFileSync(join(folder, name), "utf8");
            return declarations(text).filter(({ prop }) => prop.startsWith("--psu-default-")).flatMap(({ prop, value, line }) => {
                const own = prop.replace("--psu-default-", "");
                const off = offStandard(look, own, value);
                return off.length > 0 ? [{ file: posix(dir, join(folder, name)), line, gap: `off-standard: ${own}: ${off.join(", ")}` }] : [];
            });
        }));
}

/** The last class of each selector in a list, ".a .b:hover, .a :is(.c, .d)" as .b, .c and .d; a pseudo-element counts for its element. */
const controlsOf = (selector) => selector.replace(/:not\([^()]*\)/g, "").split(/,/).map((one) => one.match(/\.[\w-]+/g)?.at(-1)).filter(Boolean);

/** What makes the place for a finger larger: a size, an area around it, its padding, or the shared height itself. */
const SIZES = /^(--[\w-]+-control-height|(min-)?(height|width|block-size|inline-size)|inset(-block|-inline)?|padding(-block|-top|-bottom)?)$/;

/**
 * Controls of a module that have the shared height but no rule for a touch screen with the touch size. Such a rule names
 * the control, or it raises the height of all of them at their token.
 */
function touchGaps(dir, modules) {
    return modules.map((module) => join(dir, "modules", module, "Components")).filter((folder) => existsSync(folder)).flatMap((folder) =>
        readdirSync(folder, { recursive: true }).filter((name) => name.endsWith(".css")).flatMap((name) => {
            const all = declarations(readFileSync(join(folder, name), "utf8"));
            const forFinger = all.filter(({ around, prop, value }) => around.some((rule) => /^@media.*\(pointer:\s*coarse\)/.test(rule) && !/\bnot\b/.test(rule)) && /var\(--[\w-]*touch-/.test(value) && SIZES.test(prop));
            if (forFinger.some(({ prop }) => /^--[\w-]+-control-height$/.test(prop))) return [];
            const covered = new Set(forFinger.flatMap(({ selector }) => controlsOf(selector)));
            const seen = new Set();
            return all.filter(({ selector, prop, value }) => !/::(before|after)/.test(selector) && /^(min-)?(height|block-size)$/.test(prop) && /^var\(--[\w-]+-control-height\)$/.test(value))
                .flatMap(({ selector, line }) => controlsOf(selector).map((control) => ({ control, line })))
                .filter(({ control }) => !covered.has(control) && !seen.has(control) && seen.add(control))
                .map(({ control, line }) => ({ file: posix(dir, join(folder, name)), line, gap: `touch: ${control}` }));
        }));
}

/** The parameters of a function's param block, by the line they stand on. */
function parametersOf(source, start) {
    const open = source.indexOf("(", source.slice(start).search(/\bparam\s*\(/i) + start);
    const found = [];
    for (let i = open + 1, depth = 1; i < source.length && depth > 0; i++) {
        const ch = source[i];
        if (ch === "'" || ch === '"') i = source.indexOf(ch, i + 1);
        else if (ch === "#") i = source.indexOf("\n", i);
        else if ("([{".includes(ch)) depth++;
        else if (")]}".includes(ch)) depth--;
        else if (ch === "$" && depth === 1) {
            const name = /^\$(\w+)/.exec(source.slice(i))[1];
            if (/[\](,\s]/.test(source[i - 1]) && !/=\s*$/.test(source.slice(open, i))) found.push({ name, line: source.slice(0, i).split("\n").length });
        }
    }
    return found;
}

function parameterGaps(dir, modules) {
    return modules.filter((module) => !module.endsWith(".Demo")).flatMap((module) => {
        const folder = join(dir, "modules", module);
        const shared = existsSync(join(folder, "Public")) ? readdirSync(join(folder, "Public")).map((name) => join(folder, "Public", name)) : [];
        return [...shared, join(folder, `${module}.psm1`)].filter((file) => /\.psm?1$/.test(file) && existsSync(file)).flatMap((file) => {
            const source = readFileSync(file, "utf8").replace(/<#[\s\S]*?#>/g, (c) => c.replace(/[^\n]/g, " "));
            return [...source.matchAll(/^\s*function (New-UD\w+)/gim)].flatMap((match) => {
                const parameters = parametersOf(source, match.index);
                const has = (name) => parameters.some((p) => p.name.toLowerCase() === name.toLowerCase());
                const at = (line, gap) => ({ file: posix(dir, file), line, gap: `parameters: ${match[1]} ${gap}` });
                const line = source.slice(0, match.index).split("\n").length;
                // a command with -Id draws something of its own
                const missing = has("Id") ? ["ClassName", "Style"].filter((name) => !has(name)).map((name) => at(line, `without -${name}`)) : [];
                return [...missing, ...Object.keys(RENAMED).flatMap((old) => parameters.filter((p) => p.name.toLowerCase() === old.toLowerCase()).map((p) => at(p.line, `-${old} instead of -${RENAMED[old]}`)))];
            });
        });
    });
}

/** Every gap of the code in a folder: { module, file, line, gap }. */
export async function measure(dir = root) {
    const modules = readdirSync(join(dir, "modules")).filter((name) => name.startsWith(PREFIX));
    const look = sharedLook(dir);
    const gaps = [...await scriptGaps(dir, look), ...stylesheetGaps(dir, modules), ...defaultGaps(dir, modules, look), ...touchGaps(dir, modules), ...parameterGaps(dir, modules)];
    return gaps.map((gap) => ({ module: moduleOf(gap.file), ...gap }));
}

/** How often each gap is there, per module. */
export function count(gaps) {
    const counts = {};
    for (const { module, gap } of gaps) (counts[module] ??= {})[gap] = (counts[module][gap] ?? 0) + 1;
    return counts;
}

/** How often each gap is there over all modules. */
function totals(modules, amount = (n) => n) {
    const sums = Object.create(null);
    for (const gaps of Object.values(modules ?? {})) for (const [gap, n] of Object.entries(gaps)) sums[gap] = (sums[gap] ?? 0) + amount(n);
    return sums;
}

/**
 * Compares the gaps with the list. `gaps` in the list may only shrink, counted over all modules, so code can
 * move to another file, to shared/ or to another module. `exceptions` are values that stay, each with its
 * reason; they come on top of the listed gaps and may be more than there are.
 * @returns {{ added: string[], stale: string[] }} "Gantt: fixed-value: fontSize: 11 (2, listed 1)"
 */
export function compare(list, counts) {
    const added = [];
    const stale = [];
    const now = totals(counts);
    const listed = totals(list.gaps);
    const allowed = totals(list.exceptions, (exception) => exception.count);
    for (const module of new Set([...Object.keys(counts), ...Object.keys(list.gaps ?? {})])) {
        for (const gap of new Set([...Object.keys(counts[module] ?? {}), ...Object.keys(list.gaps?.[module] ?? {})])) {
            const here = counts[module]?.[gap] ?? 0;
            const was = list.gaps?.[module]?.[gap] ?? 0;
            const line = `${module}: ${gap} (${here}, listed ${was})`;
            if (here > was + (list.exceptions?.[module]?.[gap]?.count ?? 0) && now[gap] > (listed[gap] ?? 0) + (allowed[gap] ?? 0)) added.push(line);
            if (here < was && (now[gap] ?? 0) < listed[gap]) stale.push(line);
        }
    }
    return { added, stale };
}

const sorted = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o);

/** The list with each gap lowered to what is left, under the module it is in now; one that grew stays as it was. */
export function lowered(list, counts) {
    const gaps = {};
    const now = totals(counts);
    for (const [gap, was] of Object.entries(totals(list.gaps))) {
        const source = (now[gap] ?? 0) <= was ? counts : list.gaps;
        for (const [module, found] of Object.entries(source)) if (found[gap] > 0) (gaps[module] ??= {})[gap] = found[gap];
    }
    return sorted({ ...(list.rules && { rules: list.rules }), gaps, exceptions: list.exceptions ?? {} });
}

const option = (argv, name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);

/** Runs the check and returns the exit code: 1 for a new gap, or a list that is not lowered yet. */
export async function main(argv, log = console.log) {
    const dir = resolve(option(argv, "--dir") ?? root);
    const listFile = resolve(option(argv, "--list") ?? join(dir, "build", "standard", "list.json"));
    const only = argv.find((a, i) => !a.startsWith("--") && !["--dir", "--list"].includes(argv[i - 1]));
    const list = JSON.parse(readFileSync(listFile, "utf8"));
    const found = await measure(dir);
    const rules = list.rules ?? FIRST_RULES;
    const gaps = found.filter((gap) => rules.includes(ruleOf(gap)));
    const later = [...new Set(found.map(ruleOf))].filter((rule) => !rules.includes(rule));
    if (only && !found.some((g) => g.module === only) && !existsSync(join(dir, "modules", PREFIX + only))) throw new Error(`standard: no module "${only}"`);
    const { added, stale } = compare(list, count(gaps));
    const mine = (line) => !only || line.startsWith(`${only}: `);
    const isNew = ({ module, gap }) => added.some((line) => line.startsWith(`${module}: ${gap} (`));
    const shown = gaps.filter((g) => (!only || g.module === only) && (!argv.includes("--new") || isNew(g)));
    for (const g of shown) log(`${isNew(g) ? "NEW   " : "listed"} ${g.module}  ${g.file}:${g.line}  ${g.gap}`);
    if (later.length > 0) log(`Not checked, because this list does not know the rule yet: ${later.join(", ")}. The list of the change that brings it in does.`);
    if (argv.includes("--update")) {
        writeFileSync(listFile, `${JSON.stringify(lowered(list, count(gaps)), null, 4)}\n`);
        log(`\nLowered ${posix(dir, listFile)}.`);
    }
    if (added.some(mine)) {
        log(`\nNew gaps against the module standard:\n  ${added.filter(mine).join("\n  ")}`);
        for (const [check, advice] of Object.entries(ADVICE)) if (added.filter(mine).some((line) => line.includes(`: ${check}: `))) log(`${check}: ${advice}`);
        log("A value that has to stay fixed is an exception with a reason in build/standard/list.json. It goes first, in a pull request of its own, which a maintainer merges.");
        return 1;
    }
    if (stale.some(mine) && !argv.includes("--update") && !argv.includes("--known-stale")) {
        log(`\nClosed gaps are still in the list:\n  ${stale.filter(mine).join("\n  ")}\nLower it in this change: node build/standard/check.js --update`);
        return 1;
    }
    log(`\nNo new gap. ${gaps.filter((g) => !only || g.module === only).length} known ones are listed.`);
    return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exitCode = await main(process.argv.slice(2));

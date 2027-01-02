// Writes modules/PowerShellUniversal.Component.Survey/definition-keys.json: the element types, keys and
// expression functions a survey definition may use, read from the metadata of the survey-core version
// the module bundles. Get-UDSurveyDefinitionInfo.ps1 checks a definition against it on the server.
//   node build/survey-definition-keys.js     after a new survey-core version (npm ci in the module first)
// tests/js/survey-upstream.test.js fails while the file does not match the installed version.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const moduleRoot = new URL("../modules/PowerShellUniversal.Component.Survey/", import.meta.url);
export const keysFile = new URL("definition-keys.json", moduleRoot);

// What a key holds, as the walker in PowerShell reads it:
//   ""           a value (text, number, ...)
//   "?"          an expression
//   "=class"     an object of this class, or a list of them
//   "*class/x"   objects whose class is their "type" (+ x), below this base class
//   "~"          a text SurveyJS fills answers into ({name}): every translatable one, the texts of a
//                matrix's cells, and the address of a list
const FILLED = new Set(["matrix.cells", "choicesbyurl.url", "choicesbyurl.path"]);

function kindOf(property, classes, owner) {
  if (property.type === "condition" || property.type === "expression") return "?";
  if (property.baseClassName) return `*${property.baseClassName}/${property.classNamePart ?? ""}`;
  const name = String(property.className ?? "").toLowerCase();
  if (classes.has(name)) return `=${name}`;
  return property.isLocalizable || FILLED.has(`${owner}.${property.name}`) ? "~" : "";
}

// The types an element can have: what is a question or a panel, without the classes others only build on.
const ABSTRACT = new Set(["question", "nonvalue", "empty", "flowpanel", "page", "matrixdropdownbase", "selectbase", "checkboxbase", "textbase"]);

function elementTypes(types) {
  const isElement = (name) => name === "question" || name === "panelbase" || (name !== undefined && isElement(types[name]?.parent));
  return Object.keys(types).filter((name) => isElement(name) && name !== "panelbase" && !ABSTRACT.has(name));
}

export function definitionKeys() {
  const require = createRequire(new URL("package.json", moduleRoot));
  const { Serializer, FunctionFactory } = require("survey-core");
  const version = JSON.parse(readFileSync(new URL("node_modules/survey-core/package.json", moduleRoot), "utf8")).version;
  const types = {};
  for (const [name, definition] of [...Serializer.classes].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const keys = {};
    for (const property of definition.properties ?? []) {
      const names = [property.name, property.alternativeName, property.oldName, ...(property.alternativeNames ?? [])].filter(Boolean);
      for (const key of names) keys[key] = kindOf(property, Serializer.classes, name);
    }
    // some name a parent without metadata, such as "base"
    types[name] = { parent: Serializer.classes.has(definition.parentName) ? definition.parentName : undefined, keys };
  }
  // "maskSettings" takes the keys of the mask its neighbour "maskType" names; the check takes any of them
  const isMask = (name) => name !== undefined && (name === "masksettings" || isMask(types[name]?.parent));
  for (const [name, { keys }] of Object.entries(types)) if (isMask(name)) Object.assign(types.masksettings.keys, keys);
  return { version, functions: FunctionFactory.Instance.getAll().sort(), elements: elementTypes(types), types };
}

export const definitionKeysText = () => `${JSON.stringify(definitionKeys(), null, 1)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(keysFile, definitionKeysText());

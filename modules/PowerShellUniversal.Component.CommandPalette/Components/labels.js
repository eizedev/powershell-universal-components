import { createLabels } from "../../../shared/js/labels.js";

/** The component's own texts; -Labels replaces any of them. */
export const commandpaletteLabels = createLabels(
    {
        name: "Command palette", button: "Search", placeholder: "Search pages and actions", placeholderIn: "Search in {source}", placeholderInside: "Type to narrow the list", recent: "Used last", found: "Found", searchIn: "Search in",
        empty: "Nothing found", searching: "Searching …", failed: "{source} does not answer", searchFailed: "The search does not answer", retry: "Try again", count: "{count} found", all: "Show all", allOf: "Show all {count}",
        force: "Search for \"{text}\"", expired: "These results are out of date. Please search again.", details: "Details", back: "Back", cancel: "Cancel", confirm: "Yes, go on",
        move: "move", choose: "choose", newTab: "new tab", close: "close", tip: "Type to search everything, or only in:"
    },
    {
        name: "Befehlspalette", button: "Suchen", placeholder: "Seiten und Aktionen suchen", placeholderIn: "In {source} suchen", placeholderInside: "Tippen grenzt die Liste ein", recent: "Zuletzt benutzt", found: "Gefunden", searchIn: "Suchen in",
        empty: "Nichts gefunden", searching: "Suche läuft …", failed: "{source} antwortet nicht", searchFailed: "Die Suche antwortet nicht", retry: "Erneut versuchen", count: "{count} Treffer", all: "Alle anzeigen", allOf: "Alle {count} anzeigen",
        force: "Nach „{text}“ suchen", expired: "Diese Treffer sind veraltet. Bitte neu suchen.", details: "Details", back: "Zurück", cancel: "Abbrechen", confirm: "Ja, ausführen",
        move: "bewegen", choose: "wählen", newTab: "neuer Tab", close: "schließen", tip: "Tippen durchsucht alles, oder nur:"
    }
);

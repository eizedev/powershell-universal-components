import { createLabels } from "../../../shared/js/labels.js";

/** The component's own texts; -Labels replaces any of them. */
export const commandpaletteLabels = createLabels(
    {
        name: "Command palette", button: "Search", placeholder: "Search pages and actions", placeholderIn: "Search in {source}", placeholderInside: "Type to narrow the list", recent: "Used last", found: "Found", notSearched: "Not searched yet", searchHere: "Search \"{text}\" here", onChoice: "Searches only when you choose it",
        empty: "Nothing found", emptyIn: "Nothing found in:", searchingIn: "Still searching:", searching: "Searching …", failed: "{source} does not answer", searchFailed: "The search does not answer", retry: "Try again", count: "{count} found", all: "Show all", allOf: "Show all {count}",
        force: "Search for \"{text}\"", expired: "These results are out of date. Please search again.", details: "Details", back: "Back", cancel: "Cancel", confirm: "Yes, go on",
        move: "move", choose: "choose", newTab: "new tab", close: "close", tip: "Type to search everything, or only in:", examples: "For example:",
        copied: "\"{text}\" is in the clipboard.", copyFailed: "The browser does not allow copying: {text}",
        help: "Help", helpSources: "What you can search", helpShortcuts: "Shortcuts of this app, while the palette is closed", helpKeys: "Keys in the palette", helpMore: "More help", namesMore: "{names} and {count} more", then: "then",
        keyOpen: "Open and close the palette", keyMove: "Up and down the list", keyChoose: "Choose", keyNewTab: "Open in a new tab, the palette stays open", keyNewTabClose: "Open in a new tab", keyInto: "Into an entry, and back", keyScroll: "Scroll the details", keyClose: "Close the palette", keyHelp: "This help, in the empty field"
    },
    {
        name: "Befehlspalette", button: "Suchen", placeholder: "Seiten und Aktionen suchen", placeholderIn: "In {source} suchen", placeholderInside: "Tippen grenzt die Liste ein", recent: "Zuletzt benutzt", found: "Gefunden", notSearched: "Noch nicht durchsucht", searchHere: "Hier nach „{text}“ suchen", onChoice: "Sucht erst, wenn du es auswählst",
        empty: "Nichts gefunden", emptyIn: "Nichts gefunden in:", searchingIn: "Sucht noch:", searching: "Suche läuft …", failed: "{source} antwortet nicht", searchFailed: "Die Suche antwortet nicht", retry: "Erneut versuchen", count: "{count} Treffer", all: "Alle anzeigen", allOf: "Alle {count} anzeigen",
        force: "Nach „{text}“ suchen", expired: "Diese Treffer sind veraltet. Bitte neu suchen.", details: "Details", back: "Zurück", cancel: "Abbrechen", confirm: "Ja, ausführen",
        move: "bewegen", choose: "wählen", newTab: "neuer Tab", close: "schließen", tip: "Tippen durchsucht alles, oder nur:", examples: "Zum Beispiel:",
        copied: "„{text}“ ist in der Zwischenablage.", copyFailed: "Der Browser erlaubt das Kopieren nicht: {text}",
        help: "Hilfe", helpSources: "Was du durchsuchen kannst", helpShortcuts: "Tastenkürzel dieser App, bei geschlossener Palette", helpKeys: "Tasten in der Palette", helpMore: "Weitere Hilfe", namesMore: "{names} und {count} weitere", then: "dann",
        keyOpen: "Palette öffnen und schließen", keyMove: "In der Liste nach oben und unten", keyChoose: "Auswählen", keyNewTab: "In neuem Tab öffnen, die Palette bleibt offen", keyNewTabClose: "In neuem Tab öffnen", keyInto: "In einen Eintrag und zurück", keyScroll: "In den Details blättern", keyClose: "Palette schließen", keyHelp: "Diese Hilfe, im leeren Feld"
    }
);

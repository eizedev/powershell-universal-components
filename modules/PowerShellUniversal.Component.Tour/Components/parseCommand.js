/** The command of Start-UDTour, Set-UDChecklist and the others: JSON text, so PSU keeps the case of names. */
export function parseCommand(text) {
    try {
        const command = JSON.parse(text);
        return command && typeof command === "object" ? command : null;
    } catch {
        return null;
    }
}

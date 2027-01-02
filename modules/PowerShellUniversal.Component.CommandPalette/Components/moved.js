/**
 * When each row last came to stand where another one stood, or went to another place. Rows that only follow below move
 * nothing above them.
 * @param {string[]} before the ids in their order
 * @param {string[]} after
 * @param {Map<string, number>} moved what was known before
 * @param {number} now
 */
export function movedRows(before, after, moved, now) {
    return new Map(after.flatMap((id, index) => {
        if (before[index] === id) return moved.has(id) ? [[id, moved.get(id)]] : [];
        return index < before.length || before.includes(id) ? [[id, now]] : [];
    }));
}

/*
 * webpack loader: escapes the ids SVAR puts into its CSS selectors. An id with an apostrophe or a backslash
 * makes such a selector invalid or finds nothing, and an error in one takes the whole chart from the page.
 */
const SELECTOR = /(\[data-[a-z-]+=(["']))\$\{([^}]+)\}(?=\2\])/g;
// how many each file has; another number means a new version of SVAR: look at its selectors again
const EXPECTED = { "react-gantt": 3, "react-grid": 2 };

module.exports = function escapeIds(code) {
    const [, name] = /[\\/]@svar-ui[\\/]([\w-]+)[\\/]/.exec(this.resourcePath);
    let found = 0;
    const escaped = code.replace(SELECTOR, (_, start, quote, id) => {
        found++;
        return `${start}\${CSS.escape(${id})}`;
    });
    if (found !== EXPECTED[name]) throw new Error(`@svar-ui/${name} has ${found} selectors with an id, not ${EXPECTED[name]}: check them and escapeIds.cjs.`);
    return escaped;
};
module.exports.FILES = /[\\/]@svar-ui[\\/]react-(gantt|grid)[\\/]dist[\\/]index\.es\.js$/;

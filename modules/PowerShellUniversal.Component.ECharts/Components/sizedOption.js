import { alignVolume, fitNames } from "./axisNames.js";
import { fitCalendars } from "./calendarRoom.js";
import { fitCells, fitHeaders, fitMatrixValues } from "./cellText.js";
import { sizeText } from "./fonts.js";
import { fitPlot } from "./layout.js";
import { optionForWidth, rulesAt } from "./responsive.js";
import { chartSizes } from "./themes.js";
import { fitTree } from "./treeRoom.js";

/*
 * The option for a chart of this size: the width rules, then the size of every text, then the plot placed
 * clear of title, toolbox and legend as these texts need it, and last the names and values fitted to their room.
 * size: { width, height } in px; tokens: the chart's --psu-chart-* values; theme: -LightTheme or -DarkTheme;
 * user: -Options.
 */
export function sizedOption(option, rules, size, { tokens, theme, user }) {
    const narrow = rulesAt(rules, size.width).length > 0;
    const sized = sizeText(optionForWidth(option, rules, size.width), { narrow, size: tokens.fontSize, theme });
    const placed = fitTree(fitPlot(sized, size, user, chartSizes(tokens)), size, user, theme);
    return fitNames(fitCells(alignVolume(fitMatrixValues(fitHeaders(fitCalendars(placed, size, user), size, user, theme), size, user, theme)), size), size, user);
}

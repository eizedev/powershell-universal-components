/*
 * The sizes of the look the modules share (shared/css/base-values.css), in px, for what a canvas draws: a
 * stylesheet cannot reach it. The check of the module standard compares them (build/standard/).
 */

// text by its job. normal is the app's text size: --psu-chart-font-size replaces it, and all others keep
// their ratio to it. Up to the narrow width a chart takes narrow, one that packs its names closely dense.
// figure: the value in a gauge. cell: the smallest value in the cells of a heatmap, where all of them stay, and of a matrix
export const FONT_SIZES = Object.freeze({ normal: 14, small: 13, narrow: 12, dense: 11, title: 18, titleNarrow: 16, figure: 24, figureNarrow: 18, cell: 8 });

// the distances between parts of a chart
export const SPACES = Object.freeze({ hairline: 2, tight: 6, half: 4, normal: 8, wide: 12, wider: 16, section: 24, row: 32 });

export const RADII = Object.freeze({ small: 4 });

// the toolbox's icons: with SPACES.normal between them, 24 px from one to the next
export const ICONS = Object.freeze({ size: 16 });

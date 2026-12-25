/*
 * Video.js loads its more than 50 languages as files of their own, which PSU does not serve. The bundle holds the
 * two of this module's own texts (Components/labels.js), and the player is English in every other. Used by the
 * module's webpack.config.js and the documentation site's, each with its own webpack.
 */
const PLAYER = /[\\/]@videojs[\\/]/;
const OTHER_LANGUAGE = /locales\/(?!(?:de|en)(?:\.js)?$)[\w-]+(?:\.js)?$/;
module.exports = (IgnorePlugin) => new IgnorePlugin({ checkResource: (request, context) => PLAYER.test(context) && OTHER_LANGUAGE.test(request) });

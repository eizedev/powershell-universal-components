# The report's help "How do I...?" (pivotkit-react's help, helpTopics and docsUrl).
# the built-in questions of pivotkit-react (its HELP_TOPICS, in its spelling), in its order.
# tests/powershell/PivotHelp.Tests.ps1 compares this list with the installed pivotkit-react.
$Script:HelpTopicIds = @(
    'add-field', 'find-field', 'move-field', 'remove-field',
    'filter', 'date-range', 'top-n', 'sort-value', 'group-dates', 'filter-rule', 'number-ranges',
    'drill-down', 'subtotals', 'grand-totals', 'expand-collapse', 'swap',
    'chart', 'chart-type', 'value-labels', 'legend', 'chart-title', 'reference-line', 'chart-image',
    'percent', 'summarize', 'number-format', 'highlight', 'rename',
    'export', 'export-csv', 'print', 'share', 'load-data', 'undo', 'start-over', 'full-screen'
)
# Left out unless -HelpTopics names them: "How do I save or share a view?" goes on to pivotkit's Copy
# link, which the module leaves off (it keeps the view in the page address), and without it tells the
# reader that the app offers no link.
$Script:HelpTopicsLeftOut = @('share')
# the keys of an own question in -HelpQuestions: Show and ShowText become pivotkit-react's show.target and show.text
$Script:HelpQuestionKeys = @('Id', 'Question', 'Answer', 'Group', 'Docs', 'Show', 'ShowText')
# an own question's id and the id of the page's element its Show me rings (pivotkit-react's own rule:
# letters, digits, "-" or "_", at most 64)
$Script:HelpIdPattern = '^[A-Za-z0-9_-]{1,64}$'
# -HelpQuestions and -HelpDocs as JSON: 50 questions of at most 2,000 characters each fit
$Script:MaxHelpLength = 256KB

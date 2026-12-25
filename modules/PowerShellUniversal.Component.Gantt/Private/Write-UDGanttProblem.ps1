function Write-UDGanttProblem {
    <#
    .SYNOPSIS
        Warns once per kind about what ConvertTo-UDGanttData left out over all rows.
    .PARAMETER Problems
        The counts Id, Start, End, Progress and Twice, and the labels in Unshown and Unlinked.
    .EXAMPLE
        Write-UDGanttProblem -Problems $problems
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][hashtable]$Problems)
    $texts = @(
        if ($Problems.Id) { '{0} row(s) without an id left out.' -f $Problems.Id }
        if ($Problems.Start) { '{0} row(s) left out whose start is missing or neither a date nor ISO 8601 text (2026-12-14T22:00).' -f $Problems.Start }
        if ($Problems.End) { '{0} end(s) dropped that are neither a date nor ISO 8601 text; those tasks show as milestones.' -f $Problems.End }
        if ($Problems.Progress) { '{0} progress value(s) read as 0 that are no number from 0 to 100.' -f $Problems.Progress }
        if ($Problems.Twice) { '{0} row(s) with an id another row has; the chart shows the first row of each id.' -f $Problems.Twice }
        if ($Problems.Unshown.Count) { '-Details values left out that the panel cannot show (a script block, or a hashtable without url or action), under: {0}.' -f ($Problems.Unshown -join ', ') }
        if ($Problems.Unlinked.Count) { 'links in -Details shown as text, because the panel does not open their address, under: {0}. Give an app path such as /changes/1, an http(s) address or mailto:, without control characters, or an action.' -f ($Problems.Unlinked -join ', ') }
    )
    foreach ($text in $texts) { Write-Warning "ConvertTo-UDGanttData: $text" }
}

function Write-UDGanttProblem {
    <#
    .SYNOPSIS
        Warns once per kind about what ConvertTo-UDGanttData left out over all rows.
    .PARAMETER Problems
        The counts Id, Start, End, Early, Far, Progress, Outside, Kind and Twice, the ids of phases in
        Unloaded, the columns no row has in Missing, and the labels in Unshown and Unlinked.
    .EXAMPLE
        Write-UDGanttProblem -Problems $problems
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][hashtable]$Problems)
    $short = { (@($args[0] | Select-Object -First 5) -join ', ') + ($args[0].Count -gt 5 ? ', ...' : '') }
    $texts = @(
        if ($Problems.Missing) { 'no row has the column(s): {0}.' -f ($Problems.Missing -join ', ') }
        if ($Problems.Id) { '{0} row(s) without an id left out.' -f $Problems.Id }
        if ($Problems.Start) { '{0} row(s) left out whose start is missing or neither a date nor ISO 8601 text (2026-12-14T22:00). A phase without a start and without its tasks beside it needs the -Kind summary.' -f $Problems.Start }
        if ($Problems.Unloaded.Count) { 'phases left out that load their tasks on demand and have no start: {0}. Give them a start and an end of their own.' -f (& $short $Problems.Unloaded) }
        if ($Problems.End) { '{0} end(s) dropped that are neither a date nor ISO 8601 text; those tasks show as milestones.' -f $Problems.End }
        if ($Problems.Early) { '{0} row(s) whose end lies before the start; those tasks show as one day.' -f $Problems.Early }
        if ($Problems.Far) { '{0} row(s) with a year before 1901 or after 2199. The time scale covers them, so the plan looks small and has no fine scales: leave out dates that stand for "no date".' -f $Problems.Far }
        if ($Problems.Progress) { '{0} progress value(s) read as 0 that are no number.' -f $Problems.Progress }
        if ($Problems.Outside) { '{0} progress value(s) outside 0 to 100, shown as 0 or 100.' -f $Problems.Outside }
        if ($Problems.Kind) { '{0} row(s) with another -Kind than task, summary or milestone; the chart chooses one from the dates and the tasks below.' -f $Problems.Kind }
        if ($Problems.Twice) { '{0} row(s) with an id another row has; the chart shows the first row of each id.' -f $Problems.Twice }
        if ($Problems.Unshown.Count) { '-Details values left out that the panel cannot show (a script block, or a hashtable without url or action), under: {0}.' -f ($Problems.Unshown -join ', ') }
        if ($Problems.Unlinked.Count) { 'links in -Details shown as text, because the panel does not open their address, under: {0}. Give an app path such as /changes/1, an http(s) address or mailto:, without control characters, or an action.' -f ($Problems.Unlinked -join ', ') }
    )
    foreach ($text in $texts) { Write-Warning "ConvertTo-UDGanttData: $text" }
}

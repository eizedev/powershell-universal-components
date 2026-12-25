<#
    What the Migration page of the showcase does with a reader's changes. Every function checks what it
    gets: $EventData comes from the browser. A plan is @{ Tasks; Links }, both dictionaries by id; a task
    has Id, Title, Kind, Type, Parent, Start, End, Progress, Owner, About and Order (its place in the list),
    and Issue when it came from the table of issues.
    The functions throw when a change is not allowed: the chart then takes it back, and PowerShell Universal
    shows the text of the error. So the texts are fixed and written for the reader.
#>
# the functions change a plan in memory, nothing on the system, so no ShouldProcess
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
param()

$MaxTasks = 100
$TaskTypes = 'plan', 'work', 'test'

function Read-MigrationDate([object]$Value) {
    # dates arrive as yyyy-MM-dd; anything else, and years far away, is refused
    $date = [datetime]::MinValue
    if (-not [datetime]::TryParseExact([string]$Value, 'yyyy-MM-dd', [cultureinfo]::InvariantCulture, 'None', [ref]$date)) { throw 'That is no date.' }
    if ([math]::Abs(($date - (Get-Date)).TotalDays) -gt 3650) { throw 'That date is too far away.' }
    $date
}

function Read-MigrationNumber([object]$Value, [int]$Most) {
    # a whole number from 0 to $Most
    $number = 0.0
    if (-not [double]::TryParse([string]$Value, 'Float', [cultureinfo]::InvariantCulture, [ref]$number) -or [double]::IsNaN($number)) { throw 'That is no number.' }
    [int][math]::Clamp($number, 0.0, [double]$Most)
}

function Get-MigrationBranch([hashtable]$Plan, [string]$Id) {
    # the ids of a task and of all tasks below it
    $Id
    foreach ($child in @($Plan.Tasks.Values | Where-Object Parent -EQ $Id)) { Get-MigrationBranch -Plan $Plan -Id $child.Id }
}

function Set-MigrationTask([hashtable]$Plan, [object]$Data) {
    # one task of $EventData.changes: moved, resized, edited or put below another one
    $task = $Plan.Tasks[[string]$Data.id]
    if (-not $task) { throw 'That task is gone.' }
    $title = ([string]$Data.title).Trim()
    if (-not $title -or $title.Length -gt 100) { throw 'A title has 1 to 100 characters.' }
    if ($Data.type -and $Data.type -notin $TaskTypes) { throw 'That type is unknown.' }
    if ($Data.kind -notin 'task', 'summary', 'milestone') { throw 'That kind is unknown.' }
    $parent = [string]$Data.parent
    if ($parent -and (-not $Plan.Tasks.Contains($parent) -or $parent -in @(Get-MigrationBranch -Plan $Plan -Id $task.Id))) { throw 'A task cannot stand there.' }
    $start = Read-MigrationDate $Data.start
    $end = if ($Data.end) { Read-MigrationDate $Data.end }
    if ($end -and $end -lt $start) { throw 'The end lies before the start.' }
    $task.Title = $title; $task.Type = [string]$Data.type; $task.Kind = [string]$Data.kind
    $task.Start = $start; $task.End = $end
    # a summary without a progress of its own shows that of the tasks below it
    $task.Progress = $null -eq $Data.progress ? $null : (Read-MigrationNumber $Data.progress -Most 100)
    $task.Parent = $parent
}

function Set-MigrationPlace([hashtable]$Plan, [object]$Data) {
    # the place of $EventData.index among the tasks with the same parent
    $task = $Plan.Tasks[[string]$Data.id]
    if (-not $task) { throw 'That task is gone.' }
    $siblings = @($Plan.Tasks.Values | Where-Object { $_.Parent -eq $task.Parent -and $_.Id -ne $task.Id } | Sort-Object Order)
    $index = Read-MigrationNumber $Data.index -Most $siblings.Count
    $place = 0
    foreach ($sibling in $siblings) {
        if ($place -eq $index) { $place++ }
        $sibling.Order = $place++
    }
    $task.Order = $index
}

function Set-MigrationChange([hashtable]$Plan, [object]$Data) {
    # $EventData of -OnChange: all tasks of the change or none. They are applied to a copy, which then takes the plan's place
    $copy = @{ Tasks = [ordered]@{}; Links = $Plan.Links }
    foreach ($task in $Plan.Tasks.Values) { $copy.Tasks[$task.Id] = $task.PSObject.Copy() }
    $changes = @($Data.changes | Where-Object { $_ })
    if ($changes.Count -gt $MaxTasks) { throw 'Too many changes at once.' }
    foreach ($change in $changes) { Set-MigrationTask -Plan $copy -Data $change }
    if ($Data.change -eq 'order') { Set-MigrationPlace -Plan $copy -Data $Data }
    $Plan.Tasks = $copy.Tasks
}

function Add-MigrationTask([hashtable]$Plan, [object]$Data) {
    # a new task or a copy; returns its id
    $source = if ($Data.copyOf) { $Plan.Tasks[[string]$Data.copyOf] }
    # a copied phase brings the tasks below it; read before the copy is there, which can stand among them
    $below = @(if ($source) { Get-MigrationBranch -Plan $Plan -Id $source.Id | Select-Object -Skip 1 | ForEach-Object { $Plan.Tasks[$_] } })
    if ($Plan.Tasks.Count + $below.Count -ge $MaxTasks) { throw "The demo keeps at most $MaxTasks tasks; delete one first." }
    $links = @(if ($below) { $branch = @($source.Id) + $below.Id; $Plan.Links.Values | Where-Object { $_.Source -in $branch -and $_.Target -in $branch } })
    if ($Plan.Links.Count + $links.Count -gt 3 * $MaxTasks) { throw 'The demo keeps no more dependencies.' }
    if (($Data.copyOf -and -not $source) -or ($Data.target -and -not $Plan.Tasks.Contains([string]$Data.target))) { throw 'That task is gone.' }
    $title = ([string]$Data.title).Trim()
    if (-not $title -or $title.Length -gt 100) { throw 'A title has 1 to 100 characters.' }
    $start = Read-MigrationDate $Data.start
    $end = if ($Data.end) { Read-MigrationDate $Data.end } else { $start }
    if ($end -lt $start) { throw 'The end lies before the start.' }
    $parent = [string]$Data.parent
    if ($parent -and -not $Plan.Tasks.Contains($parent)) { throw 'That task is gone.' }
    $kind = [string]($source ? $source.Kind : $Data.kind)
    if ($kind -notin 'task', 'summary', 'milestone') { throw 'That kind is unknown.' }
    $type = [string]($source ? $source.Type : $Data.type)
    if ($type -notin $TaskTypes) { $type = 'work' }
    $target = if ($Data.target) { $Plan.Tasks[[string]$Data.target] }
    $id = [guid]::NewGuid().ToString('n')
    # a parent with its first task below it is drawn as a summary
    if ($parent -and $Plan.Tasks[$parent].Kind -ne 'summary') { $Plan.Tasks[$parent].Kind = 'summary'; $Plan.Tasks[$parent].Progress = $null }
    $Plan.Tasks[$id] = [pscustomobject]@{
        Id = $id; Title = $title; Kind = $kind; Type = $type; Parent = $parent; Start = $start; End = ($kind -eq 'milestone' ? $null : $end); Progress = ($kind -eq 'summary' ? $null : 0)
        Owner = ($source ? $source.Owner : 'You'); About = $source.About; Order = $Data.place -eq 'before' ? $target.Order - 0.5 : ($Data.place -eq 'after' -and $target ? $target.Order + 0.5 : $MaxTasks)
    }
    $place = 0
    foreach ($sibling in @($Plan.Tasks.Values | Where-Object Parent -EQ $parent | Sort-Object Order)) { $sibling.Order = $place++ }
    if ($below) { Copy-MigrationBranch -Plan $Plan -Tasks $below -Links $links -Ids @{ $source.Id = $id } -Shift ($start - $source.Start) }
    $id
}

function Copy-MigrationBranch([hashtable]$Plan, [object[]]$Tasks, [object[]]$Links, [hashtable]$Ids, [timespan]$Shift) {
    # the tasks below a copied phase and the dependencies between them; $Ids holds the new id of each task copied so far
    foreach ($task in $Tasks) {
        $copy = $task.PSObject.Copy()
        $copy.PSObject.Properties.Remove('Issue')    # the copy did not come from the issue
        $copy.Id = $Ids[$task.Id] = [guid]::NewGuid().ToString('n')
        $copy.Parent = $Ids[$task.Parent]
        $copy.Start = $task.Start + $Shift
        if ($task.End) { $copy.End = $task.End + $Shift }
        if ($null -ne $task.Progress) { $copy.Progress = 0 }
        $Plan.Tasks[$copy.Id] = $copy
    }
    foreach ($link in $Links) {
        $id = [guid]::NewGuid().ToString('n')
        $Plan.Links[$id] = [pscustomobject]@{ Id = $id; Source = $Ids[$link.Source]; Target = $Ids[$link.Target]; Type = $link.Type }
    }
}

function Get-MigrationWorkday([datetime]$Date, [int]$Count = 1) {
    # the last of $Count working days from a date on; with one, the date itself or the Monday after a weekend
    for ($day = $Date; ; $day = $day.AddDays(1)) {
        if ($day.DayOfWeek -notin 'Saturday', 'Sunday' -and --$Count -le 0) { return $day }
    }
}

function Get-MigrationIssue([hashtable]$Plan, [object[]]$Issues) {
    # the rows of the table of issues, each with the dates it would get; Planned says whether a task of the plan came from it
    $culture = [cultureinfo]'en-GB'
    $today = (Get-Date).Date
    foreach ($issue in $Issues) {
        # an issue has an estimate in working days and no dates: it begins today, or with its phase when that comes later
        $phase = $Plan.Tasks[$issue.Phase]
        $start = Get-MigrationWorkday -Date ($phase -and $phase.Start -gt $today ? $phase.Start : $today)
        $end = Get-MigrationWorkday -Date $start -Count $issue.Days
        [pscustomobject]@{
            Id = $issue.Id; Title = $issue.Title; Label = $issue.Label; Estimate = "$($issue.Days) working days"; Owner = $issue.Owner; Phase = $phase ? $phase.Title : 'None'
            Start = $start; End = $end; Dates = '{0} - {1}' -f $start.ToString('d MMM yyyy', $culture), $end.ToString('d MMM yyyy', $culture)
            Planned = $issue.Id -in @($Plan.Tasks.Values.Issue)
        }
    }
}

function Add-MigrationIssue([hashtable]$Plan, [object]$Issue, [string]$About) {
    # an issue becomes a task of its phase, once; without the phase it stands at the end of the plan. Returns its row
    if (-not $Issue) { throw 'That issue is gone.' }
    $row = Get-MigrationIssue -Plan $Plan -Issues $Issue
    if ($row.Planned) { throw 'That issue is in the plan already.' }
    $task = @{ kind = 'task'; type = 'work'; title = $row.Title; start = $row.Start.ToString('yyyy-MM-dd'); end = $row.End.ToString('yyyy-MM-dd') }
    if ($Plan.Tasks.Contains($Issue.Phase)) { $task.parent = $Issue.Phase }
    $added = $Plan.Tasks[(Add-MigrationTask -Plan $Plan -Data $task)]
    $added.Owner = $row.Owner; $added.About = $About
    $added | Add-Member -NotePropertyName Issue -NotePropertyValue $row.Id
    # the phases above it reach at least to its end
    for ($phase = $Plan.Tasks[$added.Parent]; $phase; $phase = $Plan.Tasks[$phase.Parent]) { if ($phase.End -lt $added.End) { $phase.End = $added.End } }
    $row
}

function Remove-MigrationTask([hashtable]$Plan, [string]$Id) {
    # the task with the tasks below it and the links to them
    if (-not $Plan.Tasks.Contains($Id)) { return }
    foreach ($gone in @(Get-MigrationBranch -Plan $Plan -Id $Id)) {
        $Plan.Tasks.Remove($gone)
        foreach ($link in @($Plan.Links.Values | Where-Object { $_.Source -eq $gone -or $_.Target -eq $gone })) { $Plan.Links.Remove($link.Id) }
    }
}

function Set-MigrationLink([hashtable]$Plan, [object]$Data) {
    # one dependency added, changed or deleted
    $id = [string]$Data.id
    if (-not $id -or $id.Length -gt 200) { throw 'That dependency is unknown.' }
    if ($Data.change -eq 'delete') { $Plan.Links.Remove($id); return }
    $source = [string]$Data.source; $target = [string]$Data.target
    if ($source -eq $target -or -not $Plan.Tasks.Contains($source) -or -not $Plan.Tasks.Contains($target)) { throw 'That task is gone.' }
    if ($Data.type -notin 'FinishToStart', 'StartToStart', 'FinishToFinish', 'StartToFinish') { throw 'That dependency is unknown.' }
    if ($Data.change -eq 'add' -and $Plan.Links.Contains($id)) { throw 'That dependency is there already.' }
    if (-not $Plan.Links.Contains($id) -and $Plan.Links.Count -ge 3 * $MaxTasks) { throw 'The demo keeps no more dependencies.' }
    $Plan.Links[$id] = [pscustomobject]@{ Id = $id; Source = $source; Target = $target; Type = [string]$Data.type }
}

function Send-MigrationPlan([hashtable]$Plan) {
    # the stored plan back to the chart
    Set-UDGanttData -Id 'migration' -Tasks (ConvertTo-MigrationTask -Plan $Plan) -Links @($Plan.Links.Values)
}

function ConvertTo-MigrationTask([hashtable]$Plan) {
    $Plan.Tasks.Values | Sort-Object Order | ConvertTo-UDGanttData -Fields Owner -Details {
        # an issue that has an address in the tracker could be a link: @{ text = '#214'; url = 'https://...' }
        [ordered]@{ About = $_.About; Owner = $_.Owner; Issue = $_.Issue; Description = $_.Issue ? @{ text = 'Show the issue'; action = 'issue' } : $null; Note = $_.Progress -ge 100 ? 'Done.' : $null }
    }
}

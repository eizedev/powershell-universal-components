function ConvertTo-UDGanttData {
    <#
    .SYNOPSIS
        Turns rows from SQL, REST or PowerShell into tasks for New-UDGantt.
    .DESCRIPTION
        Accepts a DataTable, objects (Invoke-RestMethod, Select-Object, Import-Csv), hashtables or a
        script block returning them. Each mapping parameter names a column, matched without regard to
        case, or is a script block that computes the value from the row ($_). A date in $_ is ISO 8601 text:
        [datetime]$_.Due makes a date of it.

        Dates are shown as written: an offset in a text is dropped, not applied. Invoke-RestMethod and
        ConvertFrom-Json turn such a text into the server's time before this command sees it; ConvertFrom-Json
        -DateKind String (PowerShell 7.5) keeps the text. Midnight means a whole day, and the
        end is the last day of the task, as in a date column of SQL; next to a start with a time of day,
        midnight is the moment. -ExclusiveEnd takes ends that name the first moment after the task.

        Rows without an id are left out with a warning, and so are rows whose start is neither a date nor
        ISO 8601 text (2026-12-14, 2026-12-14T22:00). A row without a start stays when other rows name it
        as their parent: it takes the dates of the tasks below it.

        The tasks come back as one list, so a single task stays a list in the browser; a command behind it in the
        pipeline gets them one by one. In a script of -LoadTasks or -LoadChildren, filter the rows before this
        command: PowerShell Universal loses tasks that come from a command behind it. -Tasks also takes several of
        these lists: -Tasks $servers, $clients. An id must be unique over all of them.
    .PARAMETER InputObject
        The rows, or a script block returning them.
    .PARAMETER Id
        Unique id of a task. Default: the column Id.
    .PARAMETER Title
        Title. Default: the column Title.
    .PARAMETER Start
        Start. Default: the column Start.
    .PARAMETER End
        End. A task without an end is a milestone. Default: the column End.
    .PARAMETER ExclusiveEnd
        The ends name the first moment after the task, as in iCalendar: 2026-12-15 for a task that lasts
        until the evening of 14 December.
    .PARAMETER Parent
        The id of the task this one stands below. Default: the column Parent.
    .PARAMETER Progress
        How much is done, 0 to 100. A summary without a value shows that of the tasks below it, weighted by
        their length. $null means no value. Default: the column Progress.
    .PARAMETER Type
        The app's type of the task, which gives its colour and the type filter. Default: the column Type.
    .PARAMETER Kind
        How the task is drawn: task, summary or milestone. Default: the column Kind; without a value, a
        task with others below it is a summary, one without an end a milestone.
    .PARAMETER DependsOn
        The ids of the tasks that must end before this one starts: several values, or one text with commas.
        New-UDGantt leaves out an id without a task and warns, unless the task may load later
        (-LoadTasks, -LoadChildren).
        Other kinds of dependencies: New-UDGantt -Links. Default: the column DependsOn.
    .PARAMETER HasChildren
        $true for a task whose tasks New-UDGantt -LoadChildren loads when a reader opens it. Default: the
        column HasChildren.
    .PARAMETER Fields
        Further columns of the rows for New-UDGantt -Columns, the search and the export: names, or a
        dictionary with a name and its column or script block: [ordered]@{ Owner = 'AssignedTo' }.
        Everything named here reaches the browser.
    .PARAMETER Details
        A script block that returns the detail panel's dictionary for the row in $_: each key is a label.
        A text, number or date (2027-02-01) shows as text, several values as a list, objects as a small table,
        @{ text = 'CHG41'; url = '/changes/41' } as a link and @{ text = 'Restart'; action = 'restart' }
        as a button that calls New-UDGantt -OnAction. Only data goes to the browser, never markup or code.
    .EXAMPLE
        $tasks = Invoke-Sqlcmd -Query 'SELECT * FROM Steps' | ConvertTo-UDGanttData -Title Name -Start Begins -End Ends -Parent Phase -Fields Owner -Details {
            [ordered]@{
                Owner  = $_.Owner
                Ticket = @{ text = $_.Change; url = "/changes/$([uri]::EscapeDataString($_.Change))" }
            }
        }
    .OUTPUTS
        System.Management.Automation.PSCustomObject[] (type name UDGantt.Task)
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param(
        [Parameter(Mandatory, ValueFromPipeline)][AllowNull()][object]$InputObject,
        [object]$Id = 'Id',
        [object]$Title = 'Title',
        [object]$Start = 'Start',
        [object]$End = 'End',
        [switch]$ExclusiveEnd,
        [object]$Parent = 'Parent',
        [object]$Progress = 'Progress',
        [object]$Type = 'Type',
        [object]$Kind = 'Kind',
        [object]$DependsOn = 'DependsOn',
        [object]$HasChildren = 'HasChildren',
        [object]$Fields,
        [scriptblock]$Details
    )
    begin { $collected = [System.Collections.Generic.List[object]]::new() }
    process {
        # a DataTable or a script block arrives whole, an array passed to -InputObject too; objects from the
        # pipeline one by one
        if ($InputObject -is [System.Data.DataTable] -or $InputObject -is [System.Data.DataView] -or $InputObject -is [scriptblock]) {
            $collected.AddRange([object[]](ConvertTo-PSUComponentData -InputObject $InputObject))
        }
        elseif ($InputObject -is [System.Collections.IList]) { $collected.AddRange([object[]]@($InputObject)) }
        elseif ($null -ne $InputObject) { $collected.Add($InputObject) }
    }
    end {
        $fieldMap = [ordered]@{}
        if ($Fields -is [System.Collections.IDictionary]) { foreach ($name in $Fields.Keys) { $fieldMap[[string]$name] = $Fields[$name] } }
        else { foreach ($name in $Fields) { $fieldMap[[string]$name] = $name } }
        $map = @{ Id = $Id; Title = $Title; Start = $Start; End = $End; Parent = $Parent; Progress = $Progress; Type = $Type; Kind = $Kind; DependsOn = $DependsOn; HasChildren = $HasChildren }
        $problems = @{
            Id = 0; Start = 0; End = 0; Early = 0; Far = 0; Progress = 0; Outside = 0; Kind = 0
            Unshown = [System.Collections.Generic.SortedSet[string]]::new(); Unlinked = [System.Collections.Generic.SortedSet[string]]::new()
        }
        # rows of a DataTable were converted above; converting them again changes nothing
        $rows = ConvertTo-PSUComponentData -InputObject $collected.ToArray()
        # only names the caller gave: a default column may be missing
        $named = @($map.Keys | Where-Object { $PSBoundParameters.ContainsKey($_) } | ForEach-Object { $map[$_] }) + @($fieldMap.Values) | Where-Object { $_ -is [string] }
        $problems.Missing = @($named | Where-Object { $name = $_; $rows.Count -and -not $rows.Where({ $_.PSObject.Properties[$name] }, 'First').Count } | Sort-Object -Unique)
        $tasks = foreach ($row in $rows) {
            $task = ConvertTo-UDGanttTask -Row $row -Map $map -Fields $fieldMap -Problems $problems -ExclusiveEnd:$ExclusiveEnd
            if (-not $task) { continue }
            if ($Details) { $task.details = ConvertTo-UDGanttBlock -Details (ForEach-Object -InputObject $row -Process $Details) -Unshown $problems.Unshown -Unlinked $problems.Unlinked }
            $task
        }
        $placed = Select-UDGanttDatedTask -Tasks @($tasks) -Problems $problems
        $twice = @($placed | Group-Object -Property id -CaseSensitive | Where-Object Count -GT 1)
        $problems.Twice = ($twice | Measure-Object -Property Count -Sum).Sum - $twice.Count
        # New-UDGantt and Set-UDGanttData look for ids that several lists share, and need not name these again
        foreach ($task in $twice.Group) { $task.PSObject.TypeNames.Add('UDGantt.Twice') }
        Write-UDGanttProblem -Problems $problems
        # one list where the command ends the pipeline: PSU empties objects that a script such as -LoadTasks returns
        # one by one. A command behind it gets the tasks one by one: a filter would let the whole list through
        if ($MyInvocation.PipelinePosition -lt $MyInvocation.PipelineLength) { $placed } else { , $placed }
    }
}

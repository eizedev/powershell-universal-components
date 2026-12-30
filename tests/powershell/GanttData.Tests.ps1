#Requires -Version 7.4
# Pester tests for ConvertTo-UDGanttData, outside PSU as in Gantt.Tests.ps1.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'PowerShellUniversal.Component.Gantt.psm1') -Force -PassThru
    # the browser reads the JSON PSU sends; a nested list would arrive as [[...]]
    function script:ToJson($Value) { ConvertTo-Json -InputObject $Value -Depth 10 -Compress }
    function script:Row([hashtable]$Values) { [pscustomobject]$Values }
}

Describe 'ConvertTo-UDGanttData' {
    It 'maps the default columns without regard to case, from objects, hashtables and a script block' {
        $expected = '[{"id":"1","title":"Copy","start":"2027-01-04","end":"2027-01-08","parent":"0","progress":40.0,"type":"work","kind":null,"dependsOn":["a","b"],"hasChildren":false,"fields":{},"details":[]}]'
        $row = @{ ID = 1; title = 'Copy'; START = '2027-01-04'; End = [datetime]'2027-01-08'; Parent = '0'; Progress = '40'; Type = 'work'; DependsOn = 'a, b' }
        (ToJson @((Row $row) | ConvertTo-UDGanttData)) | Should -Be $expected
        (ToJson @(ConvertTo-UDGanttData -InputObject $row)) | Should -Be $expected
        (ToJson @(ConvertTo-UDGanttData -InputObject { [pscustomobject]$row }.GetNewClosure())) | Should -Be $expected
    }
    It 'gives a filter behind it the tasks one by one, also behind a function, a script block and brackets' {
        $rows = 'Kim', 'Sam', 'Noa' | ForEach-Object { Row @{ Id = $_; Start = '2027-01-04'; Owner = $_ } }
        ($rows | ConvertTo-UDGanttData -Fields Owner | Where-Object { $_.fields.owner -eq 'Sam' }).id | Should -Be 'Sam'
        ($rows | ConvertTo-UDGanttData | Where-Object id -NE 'Sam').id | Should -Be 'Kim', 'Noa'
        function Get-Plan { $rows | ConvertTo-UDGanttData -Fields Owner }
        (Get-Plan | Where-Object { $_.fields.owner -eq 'Sam' }).id | Should -Be 'Sam'
        (& { $rows | ConvertTo-UDGanttData } | Where-Object id -EQ 'Sam').id | Should -Be 'Sam'
        (@($rows | ConvertTo-UDGanttData) | Where-Object id -EQ 'Sam').id | Should -Be 'Sam'
        @($rows | ConvertTo-UDGanttData) | Should -HaveCount 3
        @($rows | ConvertTo-UDGanttData -Fields Owner).Where({ $_.fields.owner -eq 'Sam' }).id | Should -Be 'Sam'
        (Get-Plan | Sort-Object id -Descending).id | Should -Be 'Sam', 'Noa', 'Kim'
        (Get-Plan | Group-Object { $_.fields.owner }).Name | Should -Be 'Kim', 'Noa', 'Sam'
        (Get-Plan)[1].id, (Get-Plan)[1].fields.owner | Should -Be 'Sam', 'Sam'
    }
    It 'keeps the day of a date with an offset the way docs/gantt/sources.md shows, and every other date' {
        $page = Get-Content -LiteralPath (Join-Path $PSScriptRoot '../../docs/gantt/sources.md') -Raw
        $page -match '(?m)^(\$inZone = .+)\n(\$tasks = .+)$' | Should -BeTrue
        # a zone nobody's machine is in, with +10:30 in winter and +11:00 in summer
        $json = '[{"Id":1,"Kind":"summary"},{"Id":2,"Parent":1,"Start":"2026-07-14T00:00:00+10:30","End":"2026-12-16T00:00:00+11:00"},{"Id":3,"Start":"2026-12-14","End":"2026-12-15"},{"Id":4,"Start":"2026-12-14T09:00:00","End":null},{"Id":5,"Start":"2026-12-13T13:00:00Z","End":null}]'
        $code = ($Matches[1], $Matches[2] -join "`n").Replace('Invoke-RestMethod $uri', "'$json' | ConvertFrom-Json").Replace('Europe/Berlin', 'Australia/Lord_Howe')
        $ErrorActionPreference = 'Stop'
        . ([scriptblock]::Create($code))
        $tasks | ForEach-Object { "$($_.start) $($_.end)" } | Should -Be ' ', '2026-07-14 2026-12-16', '2026-12-14 2026-12-15', '2026-12-14T09:00:00 ', '2026-12-14 '
    }
    It 'makes tasks of a class: PowerShell Universal empties PSCustomObjects a script returns one by one' {
        $task = Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData
        $task.PSObject.BaseObject.GetType().FullName | Should -BeLike 'UDGantt.Task_*'
        $copy = $task.PSObject.Copy(); $copy.title = 'changed'
        $task.title | Should -Not -Be 'changed'
        $copy.PSObject.TypeNames | Should -Contain 'UDGantt.Task'
        $null -eq $task.end -and $null -eq $task.parent -and $null -eq $task.progress | Should -BeTrue
    }
    It 'writes a date of the rows in the details and the further columns without its decimals' {
        $table = [System.Data.DataTable]::new()
        [void]$table.Columns.Add('Id', [int]); [void]$table.Columns.Add('Start', [datetime]); [void]$table.Columns.Add('Due', [datetime]); [void]$table.Columns.Add('Call', [datetime])
        [void]$table.Rows.Add(1, [datetime]'2027-01-04', [datetime]'2027-02-01', [datetime]'2027-02-01T14:30')
        $task = ConvertTo-UDGanttData -InputObject $table -Fields Due, Call -Details {
            [ordered]@{ Due = $_.Due; Call = $_.Call; Both = $_.Due, $_.Call; Table = [pscustomobject]@{ Day = [datetime]'2027-02-01' }; Own = '2027-02-01T00:00:00'; Weekday = "$(([datetime]$_.Due).DayOfWeek)" }
        }
        $task.fields.due, $task.fields.call | Should -Be '2027-02-01', '2027-02-01T14:30:00'
        $task.details[0].value, $task.details[1].value | Should -Be '2027-02-01', '2027-02-01 14:30'
        $task.details[2].items | Should -Be '2027-02-01', '2027-02-01 14:30'
        $task.details[3].rows[0][0] | Should -Be '2027-02-01'
        $task.details[4].value, $task.details[5].value | Should -Be '2027-02-01T00:00:00', 'Monday'
    }
    It 'takes a DateOnly, also from a DataTable' {
        $table = [System.Data.DataTable]::new()
        [void]$table.Columns.Add('Id', [int]); [void]$table.Columns.Add('Start', [DateOnly]); [void]$table.Columns.Add('End', [DateOnly])
        [void]$table.Rows.Add(1, [DateOnly]'2027-01-04', [DateOnly]'2027-01-05')
        foreach ($task in (ConvertTo-UDGanttData -InputObject $table), (Row @{ Id = 1; Start = [DateOnly]'2027-01-04'; End = [DateOnly]'2027-01-05' } | ConvertTo-UDGanttData)) {
            $task.start, $task.end | Should -Be '2027-01-04', '2027-01-05'
        }
        (Row @{ Id = 1; Start = '2027-01-04T08:00'; End = [DateOnly]'2027-01-05' } | ConvertTo-UDGanttData).end | Should -Be '2027-01-05'
    }
    It 'takes a DataTable with DBNull' {
        $table = [System.Data.DataTable]::new()
        [void]$table.Columns.Add('Id', [int]); [void]$table.Columns.Add('Title'); [void]$table.Columns.Add('Start', [datetime]); [void]$table.Columns.Add('End', [datetime]); [void]$table.Columns.Add('Parent', [int])
        [void]$table.Rows.Add(1, 'Phase', [DBNull]::Value, [DBNull]::Value, [DBNull]::Value)
        [void]$table.Rows.Add(2, 'Step', [datetime]'2027-01-04', [datetime]'2027-01-05', 1)
        $tasks = ConvertTo-UDGanttData -InputObject $table
        $tasks.id | Should -Be '1', '2'
        $tasks[0].start | Should -BeNullOrEmpty
        $tasks[1].start, $tasks[1].end, $tasks[1].parent | Should -Be '2027-01-04', '2027-01-05', '1'
    }
    It 'reads <start> to <end> as <from> to <to>' -ForEach @(
        @{ start = '2027-01-04'; end = '2027-01-05'; from = '2027-01-04'; to = '2027-01-05' }
        @{ start = '2027-01-04T00:00:00+01:00'; end = '2027-01-05 00:00'; from = '2027-01-04'; to = '2027-01-05' }
        @{ start = '2027-01-04T22:00:00.1234567Z'; end = '2027-01-05T00:00:00Z'; from = '2027-01-04T22:00:00'; to = '2027-01-05T00:00:00' }
        @{ start = '2027-01-04T22:00'; end = '2027-01-05'; from = '2027-01-04T22:00:00'; to = '2027-01-05' }
    ) {
        $task = (Row @{ Id = 1; Start = $start; End = $end } | ConvertTo-UDGanttData)[0]
        $task.start | Should -Be $from
        $task.end | Should -Be $to
    }
    It 'takes the day before an exclusive end, and leaves a moment and a one-day task as they are' {
        $ends = @(
            Row @{ Id = 1; Start = '2027-01-04'; End = '2027-01-06' }
            Row @{ Id = 2; Start = '2027-01-04'; End = '2027-01-04' }
            Row @{ Id = 3; Start = '2027-01-04T20:00'; End = '2027-01-05T00:00' }
        ) | ConvertTo-UDGanttData -ExclusiveEnd
        $ends.end | Should -Be '2027-01-05', '2027-01-04', '2027-01-05T00:00:00'
    }
    It 'leaves out rows it cannot place and says why' {
        $tasks = @(
            Row @{ Title = 'no id'; Start = '2027-01-04' }
            Row @{ Id = 2; Start = '04.01.2027' }
            Row @{ Id = 3; Start = '2027-02-31' }
            Row @{ Id = 4; Start = '2027-01-04'; End = 'soon' }
        ) | ConvertTo-UDGanttData -WarningVariable warnings -WarningAction SilentlyContinue
        $tasks.id | Should -Be '4'
        $warnings | Should -HaveCount 3
        "$warnings" | Should -BeLike '*1 row(s) without an id*2 row(s) left out whose start*1 end(s) dropped*'
    }
    It 'names a phase that has no dates, and keeps one with a dated task below it' {
        $given = @(
            [pscustomobject]@{ Id = 'p'; Title = 'Spans' }
            [pscustomobject]@{ Id = 'q'; Parent = 'p' }
            [pscustomobject]@{ Id = 'a'; Parent = 'q'; Start = '2027-01-04'; End = '2027-01-05' }
            [pscustomobject]@{ Id = 'none' }
            [pscustomobject]@{ Id = 'below'; Parent = 'none' }
            [pscustomobject]@{ Id = 'lost'; Parent = 'below' }
            [pscustomobject]@{ Id = 'empty'; Kind = 'summary' }
            [pscustomobject]@{ Id = 'lazy'; HasChildren = $true }
            [pscustomobject]@{ Id = 'dated'; HasChildren = $true; Start = '2027-01-04'; End = '2027-01-08'; DependsOn = 'none' }
        )
        $tasks = $given | ConvertTo-UDGanttData -WarningVariable warnings -WarningAction SilentlyContinue
        $tasks.id | Should -Be 'p', 'q', 'a', 'none', 'below', 'empty', 'dated'
        $warnings | Should -HaveCount 2
        "$warnings" | Should -BeLike '*1 row(s) left out*on demand and have no start: lazy. Give them*'
        $chart = New-UDGantt -Tasks $given -WarningVariable once -WarningAction SilentlyContinue
        $chart.tasks.id | Should -Be 'p', 'q', 'a', 'dated'
        "$once" | Should -BeLike '*no task with a start below them: none, below, empty.*'
        @("$once" | Select-String 'lazy' -AllMatches).Matches | Should -HaveCount 1
        "$once" | Should -Match 'no task with the id: none\.'
    }
    It 'takes phases and their tasks from lists of their own' {
        $phases = @([pscustomobject]@{ Id = 'p'; Kind = 'summary' }, [pscustomobject]@{ Id = 'none'; Kind = 'summary' }) | ConvertTo-UDGanttData
        $steps = @([pscustomobject]@{ Id = 'a'; Parent = 'p'; Start = '2027-01-04'; End = '2027-01-05' }) | ConvertTo-UDGanttData
        foreach ($tasks in @(, @($phases, $steps); , @($steps, $phases))) {
            $chart = New-UDGantt -Tasks $tasks -WarningVariable warnings -WarningAction SilentlyContinue
            $chart.tasks.id | Sort-Object | Should -Be 'a', 'p'
            $warnings | Should -HaveCount 1
            "$warnings" | Should -BeLike '*below them: none.'
        }
    }
    It 'warns about an end before the start, a progress outside 0 to 100 and an unknown kind' {
        $null = @(
            Row @{ Id = 1; Start = '2027-01-08'; End = '2027-01-04' }
            Row @{ Id = 2; Start = '2027-01-08T10:00'; End = '2027-01-08T09:00' }
            Row @{ Id = 3; Start = '2027-01-08T10:00'; End = '2027-01-08'; Progress = 150 }
            Row @{ Id = 4; Start = '2027-01-08'; End = '2027-01-08'; Progress = -5; Kind = 'phase' }
            Row @{ Id = 5; Start = '2027-01-08'; End = '2027-01-09'; Progress = 100; Kind = 'Task' }
        ) | ConvertTo-UDGanttData -WarningVariable warnings -WarningAction SilentlyContinue
        $warnings | Should -HaveCount 3
        "$warnings" | Should -BeLike '*2 row(s) whose end*2 progress value(s) outside*1 row(s) with another -Kind*'
    }
    It 'warns about a progress that is no number, and about an id that comes twice' {
        $tasks = @(
            Row @{ Id = 1; Start = '2027-01-04'; Progress = '50%' }
            Row @{ Id = 1; Start = '2027-01-05'; Progress = '50' }
        ) | ConvertTo-UDGanttData -WarningVariable warnings -WarningAction SilentlyContinue
        $tasks.progress | Should -Be 0, 50
        "$warnings" | Should -BeLike '*1 progress value(s) read as 0*1 row(s) with an id another row has*'
    }
    It 'reads the progress <given> as <read>' -ForEach @(
        @{ given = 33.5; read = 33.5 }, @{ given = '33.5'; read = 33.5 }, @{ given = '1,5'; read = 0 }, @{ given = ''; read = $null }, @{ given = $null; read = $null }, @{ given = 0; read = 0 }
    ) {
        $task = (Row @{ Id = 1; Start = '2027-01-04'; Progress = $given } | ConvertTo-UDGanttData -WarningVariable warnings -WarningAction SilentlyContinue)[0]
        $task.progress | Should -Be $read
        @($warnings).Count | Should -Be ($given -eq '1,5' ? 1 : 0)
    }
    It 'warns about a column that no row has' {
        $rows = @((Row @{ Id = 1; Start = '2027-01-04'; Owner = 'Kim' }), (Row @{ Id = 2; Start = '2027-01-04'; Team = 'x' }))
        $null = $rows | ConvertTo-UDGanttData -Title Name -Fields ([ordered]@{ Owner = 'owner'; Team = 'Team'; Cost = 'Costs'; Sum = { 1 } }) -WarningVariable warnings -WarningAction SilentlyContinue
        $warnings | Should -Be 'ConvertTo-UDGanttData: no row has the column(s): Costs, Name.'
        $null = ConvertTo-UDGanttData -InputObject @() -Title Name -WarningVariable quiet
        $quiet | Should -BeNullOrEmpty
    }
    It 'sends only the fields it was asked for, from columns and script blocks' {
        $task = (Row @{ Id = 1; Start = '2027-01-04'; AssignedTo = 'Kim'; Hours = 3; Tags = @('a', 'b') } | ConvertTo-UDGanttData -Fields ([ordered]@{ Owner = 'AssignedTo'; Cost = { $_.Hours * 80 }; Tags = 'Tags' }))[0]
        (ToJson $task.fields) | Should -Be '{"Owner":"Kim","Cost":240,"Tags":"a, b"}'
    }
    It 'keeps ids with a comma when they come as a list' {
        (Row @{ Id = 1; Start = '2027-01-04'; DependsOn = @('a,b', 'c') } | ConvertTo-UDGanttData)[0].dependsOn | Should -Be 'a,b', 'c'
    }
    It 'builds the detail blocks from plain data' {
        $task = (Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Details {
                [ordered]@{
                    Owner   = 'Kim'
                    Steps   = 'Copy', 'Check'
                    Ticket  = @{ text = 'CHG41'; url = '/changes/41' }
                    Actions = @(@{ text = 'Restart'; action = 'restart' }, 'by hand')
                    Servers = @([pscustomobject]@{ Name = 'fs1'; Size = 4 }, [pscustomobject]@{ Name = 'fs2'; Size = 2 })
                    One     = [pscustomobject]@{ Name = 'fs1' }
                    Empty   = $null
                }
            })[0]
        (ToJson $task.details) | Should -Be ('[{"label":"Owner","kind":"text","value":"Kim"},{"label":"Steps","kind":"list","items":["Copy","Check"]},' +
            '{"label":"Ticket","kind":"links","items":[{"text":"CHG41","url":"/changes/41"}]},' +
            '{"label":"Actions","kind":"links","items":[{"text":"Restart","action":"restart"},{"text":"by hand"}]},' +
            '{"label":"Servers","kind":"table","columns":["Name","Size"],"rows":[["fs1","4"],["fs2","2"]]},{"label":"One","kind":"table","columns":["Name"],"rows":[["fs1"]]}]')
    }
    It 'shows a link with the address <url> as text, with a warning' -ForEach @(
        @{ url = 'javascript:alert(1)' }, @{ url = '//evil.example' }, @{ url = "/`t/evil.example" }, @{ url = 'data:text/html,x' }
    ) {
        $address = $url
        $task = (Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Details { @{ Link = @{ text = 'x'; url = $address } } } -WarningVariable warnings -WarningAction SilentlyContinue)[0]
        (ToJson $task.details) | Should -Be '[{"label":"Link","kind":"links","items":[{"text":"x"}]}]'
        "$warnings" | Should -BeLike '*links in -Details shown as text*under: Link.*'
    }
    It 'warns about a value the panel cannot show, and refuses details that are no dictionary' {
        $null = Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Details { @{ Odd = @{ name = 'x' } } } -WarningVariable warnings -WarningAction SilentlyContinue
        "$warnings" | Should -BeLike '*under: Odd.*'
        $task = (Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -WarningAction SilentlyContinue -Details {
                @{ Code = { 'hidden source' }; Run = @{ text = 'Run'; action = { 'hidden source' } }; Rows = [pscustomobject]@{ Name = 'a'; Do = { 'hidden source' }; All = @({ 'hidden source' }) }
                    Named = @{ text = { 'hidden source' }; url = '/a' }; Several = @{ text = 'Run'; action = @({ 'hidden source' }) } }
            })[0]
        $task.details.label | Should -Be 'Rows'
        (Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Fields @{ Run = { { 'hidden source' } }; All = { , @({ 'hidden source' }) } })[0].fields.PSObject.Properties.Value | Should -Not -Match 'hidden source'
        ConvertTo-Json $task -Depth 9 | Should -Not -Match 'hidden source' -Because 'code never goes to the browser'
        { Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Details { 'text' } } | Should -Throw '*must return a dictionary*'
    }
    It 'keeps a date far away and warns about it, and takes the years before 100 as no date' {
        $rows = @((Row @{ Id = 1; Start = '2027-01-01'; End = [datetime]::MaxValue }), (Row @{ Id = 2; Start = '1900-01-01'; End = '2027-01-01' }), (Row @{ Id = 3; Start = [datetime]::MinValue }), (Row @{ Id = 4; Start = '1901-01-01'; End = '2199-12-31' }))
        $tasks = $rows | ConvertTo-UDGanttData -WarningVariable warned -WarningAction SilentlyContinue
        $tasks.id | Should -Be '1', '2', '4'
        $tasks[0].end | Should -BeLike '9999-12-31*'
        "$warned" | Should -BeLike '*1 row(s) left out whose start*2 row(s) with a year before 1901 or after 2199*'
    }
    It 'returns nothing for no rows' {
        (ToJson @(ConvertTo-UDGanttData -InputObject $null)) | Should -Be '[]'
        (ToJson @(ConvertTo-UDGanttData -InputObject @())) | Should -Be '[]'
    }
}

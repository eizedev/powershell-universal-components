#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Gantt outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs, the asset id is set by hand.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'PowerShellUniversal.Component.Gantt.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    # the browser reads the JSON PSU sends; a nested list would arrive as [[...]]
    function script:ToJson($Value) { ConvertTo-Json -InputObject $Value -Depth 10 -Compress }
    function script:Row([hashtable]$Values) { [pscustomobject]$Values }
}

Describe 'New-UDGantt' {
    It 'returns the plugin hashtable for ud-gantt, read only and with every control on' {
        $c = New-UDGantt -Id 'plan'
        $c.type | Should -Be 'ud-gantt'
        $c.isPlugin | Should -BeTrue
        $c.assetId | Should -Be 'asset-under-test'
        $c.view | Should -Be 'plan'
        (ToJson $c.views) | Should -Be '["plan","roadmap"]'
        foreach ($list in 'tasks', 'links', 'types', 'columns', 'markers', 'holidays', 'export', 'actions') { (ToJson $c[$list]) | Should -Be '[]' -Because $list }
        foreach ($on in 'panel', 'toolbar', 'tooltip', 'contextMenu', 'editor', 'confirmDelete', 'today', 'zoom') { $c[$on] | Should -BeTrue -Because $on }
        foreach ($key in 'start', 'date', 'scale', 'height', 'labels', 'onChange', 'loadTasks') { $c.ContainsKey($key) | Should -BeFalse -Because $key }
    }
    It 'turns each control off' {
        $c = New-UDGantt -NoPanel -NoToolbar -NoTooltip -NoContextMenu -NoToday -NoZoom -OnChange ([Endpoint]::new({ })) -NoEditor -OnDelete ([Endpoint]::new({ })) -NoDeleteQuestion
        foreach ($off in 'panel', 'toolbar', 'tooltip', 'contextMenu', 'editor', 'confirmDelete', 'today', 'zoom') { $c[$off] | Should -BeFalse -Because $off }
    }
    It 'sends dates as text and names in lower case' {
        $c = New-UDGantt -Start '2027-01-01' -End '2027-03-31' -Date '2027-02-01 08:00' -Views Roadmap, Plan -Export Xlsx, Json -Scale Week -RoadmapDepth 2
        $c.start, $c.end, $c.date | Should -Be '2027-01-01', '2027-03-31', '2027-02-01T08:00:00'
        $c.view | Should -Be 'roadmap'
        (ToJson $c.export) | Should -Be '["xlsx","json"]'
        $c.roadmapDepth | Should -Be 2
    }
    It 'registers each endpoint under an id of its own' {
        $c = New-UDGantt -Id 'plan' -LoadTasks ([Endpoint]::new({ })) -OnChange ([Endpoint]::new({ }))
        $c.loadTasks | Should -Not -BeNullOrEmpty
        $c.onChange | Should -Not -BeNullOrEmpty
    }
    It 'refuses <why>' -ForEach @(
        @{ why = '-NoEditor without -OnChange or -OnCreate'; call = { New-UDGantt -NoEditor }; message = '-NoEditor needs -OnChange or -OnCreate.*' }
        @{ why = '-NoDeleteQuestion without -OnDelete'; call = { New-UDGantt -NoDeleteQuestion }; message = '-NoDeleteQuestion needs -OnDelete or -OnLinkChange.*' }
        @{ why = '-Actions without -OnAction'; call = { New-UDGantt -Actions open }; message = '-Actions needs -OnAction.*' }
        @{ why = '-ExportFileName without -Export'; call = { New-UDGantt -ExportFileName x }; message = '-ExportFileName needs -Export.*' }
        @{ why = '-DetailContent without a panel'; call = { New-UDGantt -NoPanel -DetailContent ([Endpoint]::new({ })) }; message = '-DetailContent shows in the detail panel*' }
        @{ why = 'a view that is not offered'; call = { New-UDGantt -Views Plan -View Roadmap }; message = '-View Roadmap is not one of -Views.*' }
        @{ why = '-RoadmapDepth without the roadmap'; call = { New-UDGantt -Views Plan -RoadmapDepth 2 }; message = '-RoadmapDepth needs Roadmap in -Views.*' }
        @{ why = 'an end before the start'; call = { New-UDGantt -Start '2027-02-01' -End '2027-01-01' }; message = '-End lies before -Start.*' }
        @{ why = 'a marker that is no date'; call = { New-UDGantt -Markers @{ soon = 'x' } }; message = '-Markers: "soon" is no date*' }
        @{ why = 'a link without a target'; call = { New-UDGantt -Links @{ Source = 'a' } }; message = '-Links: every link needs a Source and a Target*' }
        @{ why = 'an unknown kind of link'; call = { New-UDGantt -Links @{ Source = 'a'; Target = 'b'; Type = 'Later' } }; message = '-Links: the type "Later" is unknown*' }
        @{ why = 'an unknown key of a column'; call = { New-UDGantt -Columns @{ title = @{ colour = 'red' } } }; message = '-Columns: colour of the column title is unknown*' }
    ) {
        $call | Should -Throw $message
    }
    It 'takes the labels of labels.js and no other' {
        $file = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Gantt' 'Components' 'labels.js'
        $english = [regex]::Match((Get-Content -LiteralPath $file -Raw), '(?s)ENGLISH = Object\.freeze\(\{(.*?)\}\);').Groups[1].Value
        $keys = [regex]::Matches($english, '(?m)^\s+(\w+):').ForEach({ $_.Groups[1].Value })
        $keys.Count | Should -BeGreaterThan 90
        $labels = @{}
        foreach ($key in $keys) { $labels[$key] = 'x' }
        (New-UDGantt -Labels $labels).labels.Count | Should -Be $keys.Count
        $problem = { New-UDGantt -Labels @{ ad = 'x' } } | Should -Throw '-Labels has no text ad.*' -PassThru
        foreach ($key in $keys) { $problem.Exception.Message | Should -Match "\b$key\b" }
    }
    It 'takes several lists of ConvertTo-UDGanttData as one' {
        $lists = @(1, 2 | ForEach-Object { , (Row @{ Id = $_; Start = '2027-01-04' } | ConvertTo-UDGanttData) })
        (New-UDGantt -Tasks $lists).tasks.id | Should -Be '1', '2'
    }
    It 'takes -Tasks or -LoadTasks, not both' {
        { New-UDGantt -Tasks @() -LoadTasks ([Endpoint]::new({ })) } | Should -Throw -ErrorId 'AmbiguousParameterSet,New-UDGantt'
    }
    It 'sends columns with label, width, align and format, in their order' {
        $c = New-UDGantt -Columns ([ordered]@{ title = 'Step'; cost = @{ width = 110; align = 'End'; format = 'currency:EUR' } })
        (ToJson $c.columns) | Should -Be '[{"name":"title","label":"Step"},{"name":"cost","width":110,"align":"end","format":"currency:EUR"}]'
        (ToJson (New-UDGantt -Columns title, owner).columns) | Should -Be '[{"name":"title"},{"name":"owner"}]'
    }
    It 'keeps a further column of -Columns for rows it converts itself' {
        $c = New-UDGantt -Tasks (Row @{ Id = 1; Title = 'x'; Start = '2027-01-04'; Owner = 'Kim'; Secret = 'no' }) -Columns title, owner
        (ToJson $c.tasks) | Should -Match '"fields":\{"owner":"Kim"\}'
        (ToJson $c.tasks) | Should -Not -Match 'no"'
    }
    It 'sends markers and holidays from a dictionary, dates and rows' {
        (ToJson (New-UDGantt -Markers ([ordered]@{ '2026-12-18' = 'Freeze' })).markers) | Should -Be '[{"date":"2026-12-18","text":"Freeze"}]'
        (ToJson (New-UDGantt -Holidays ([datetime]'2026-12-25'), '2026-12-26').holidays) | Should -Be '[{"date":"2026-12-25","text":""},{"date":"2026-12-26","text":""}]'
        (ToJson (New-UDGantt -Markers (Row @{ Date = [datetime]'2026-12-18'; Text = 'Freeze' })).markers) | Should -Be '[{"date":"2026-12-18","text":"Freeze"}]'
    }
    It 'sends links with the kind in its own spelling' {
        (ToJson (New-UDGantt -Links @{ Source = 1; Target = 2; Type = 'starttostart' }).links) | Should -Be '[{"id":"","source":"1","target":"2","type":"StartToStart"}]'
        (New-UDGantt -Links @(@{ Source = 1; Target = 2 }, @{ Source = 2; Target = 3 })).links.type | Should -Be 'FinishToStart', 'FinishToStart'
    }
    It 'takes an id of a link only once' {
        $links = @{ Id = 1; Source = 'a'; Target = 'b' }, @{ Id = 1; Source = 'c'; Target = 'd' }
        $gantt = New-UDGantt -Links $links -WarningVariable warned -WarningAction SilentlyContinue
        $gantt.links.id | Should -Be '1', ''
        @($warned) | Should -Be '-Links: 1 row(s) with an Id another row has; they get an id made of Source, Target and Type.'
    }
    It 'warns about a dependency on a task that cannot come any more' {
        $rows = @((Row @{ Id = 'a'; Start = '2027-01-01' }), (Row @{ Id = 'b'; Start = '2027-01-02'; DependsOn = 'a, gone' }))
        New-UDGantt -Tasks $rows -Links @{ Source = 'a'; Target = 'A' } -WarningVariable warned -WarningAction SilentlyContinue | Out-Null
        "$warned" | Should -Match 'no task with the id: A, gone\.$'
        New-UDGantt -Tasks $rows -LoadChildren ([Endpoint]::new({ })) -WarningVariable quiet -WarningAction SilentlyContinue | Out-Null
        $quiet | Should -BeNullOrEmpty
    }
    It 'warns about a column that no task has' {
        $tasks = Row @{ Id = 'a'; Start = '2027-01-01'; Owner = 'Kim' } | ConvertTo-UDGanttData -Fields Owner
        New-UDGantt -Tasks $tasks -Columns title, OWNER, cost -WarningVariable warned -WarningAction SilentlyContinue | Out-Null
        $warned | Should -Be 'New-UDGantt: -Columns names cost, which no task has. Pass it on with ConvertTo-UDGanttData -Fields.'
    }
    It 'warns about a parent the chart does not have, and about parents in a circle' {
        $rows = @((Row @{ Id = 'a'; Start = '2027-01-01'; Parent = 'gone' }), (Row @{ Id = 'b'; Start = '2027-01-02'; Parent = 'c' }), (Row @{ Id = 'c'; Start = '2027-01-02'; Parent = 'b' }), (Row @{ Id = 'd'; Start = '2027-01-02'; Parent = 'c' }))
        New-UDGantt -Tasks $rows -WarningVariable warned -WarningAction SilentlyContinue | Out-Null
        $warned | Should -HaveCount 2
        "$warned" | Should -BeLike '*id of their parent: gone.*lead back to themselves: b, c.'
    }
}

Describe 'ConvertTo-UDGanttData' {
    It 'maps the default columns without regard to case, from objects, hashtables and a script block' {
        $expected = '[{"id":"1","title":"Copy","start":"2027-01-04","end":"2027-01-08","parent":"0","progress":40.0,"type":"work","kind":null,"dependsOn":["a","b"],"hasChildren":false,"fields":{},"details":[]}]'
        $row = @{ ID = 1; title = 'Copy'; START = '2027-01-04'; End = [datetime]'2027-01-08'; Parent = '0'; Progress = '40'; Type = 'work'; DependsOn = 'a, b' }
        (ToJson ((Row $row) | ConvertTo-UDGanttData)) | Should -Be $expected
        (ToJson (ConvertTo-UDGanttData -InputObject $row)) | Should -Be $expected
        (ToJson (ConvertTo-UDGanttData -InputObject { [pscustomobject]$row }.GetNewClosure())) | Should -Be $expected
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
        { Row @{ Id = 1; Start = '2027-01-04' } | ConvertTo-UDGanttData -Details { 'text' } } | Should -Throw '*must return a dictionary*'
    }
    It 'returns an empty list for no rows' {
        (ToJson (ConvertTo-UDGanttData -InputObject $null)) | Should -Be '[]'
        (ToJson (ConvertTo-UDGanttData -InputObject @())) | Should -Be '[]'
    }
}

Describe 'Set-UDGanttData' {
    BeforeAll {
        & $script:module { function script:Set-UDElement { param($Id, $Properties) $Script:Sent = @{ id = $Id; properties = $Properties } } }
        function script:Sent { & $script:module { $Script:Sent } }
    }
    It 'sends only what was given' {
        Set-UDGanttData -Id 'plan' -Tasks (Row @{ Id = 1; Title = 'x'; Start = '2027-01-04' })
        $sent = Sent
        $sent.id | Should -Be 'plan'
        @($sent.properties.Keys) | Should -Be 'tasks'
        (ToJson $sent.properties.tasks) | Should -Match '^\[\{"id":"1"'
        Set-UDGanttData -Id 'plan' -Links @() -Markers @{ '2026-12-18' = 'Freeze' }
        (Sent).properties.Keys | Sort-Object | Should -Be 'links', 'markers'
    }
    It 'sends a new value with each -Reload' {
        Set-UDGanttData -Id 'plan' -Reload; $first = (Sent).properties.reload
        Set-UDGanttData -Id 'plan' -Reload; (Sent).properties.reload | Should -Not -Be $first
    }
    It 'refuses a call without data' {
        { Set-UDGanttData -Id 'plan' } | Should -Throw 'Give -Tasks, -Links, -Markers or -Reload.'
    }
}

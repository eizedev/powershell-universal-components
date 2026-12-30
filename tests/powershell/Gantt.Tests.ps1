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
    function script:One { Row @{ Id = 1; Start = '2027-01-01' } }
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
        $c.panelCollapsed | Should -BeFalse
        (New-UDGantt -PanelCollapsed).panelCollapsed | Should -BeTrue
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
        (ToJson (New-UDGantt -Views plan, PLAN).views) | Should -Be '["plan"]'
        (ToJson (New-UDGantt -Export csv, CSV).export) | Should -Be '["csv"]'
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
        @{ why = '-PanelCollapsed without a panel'; call = { New-UDGantt -NoPanel -PanelCollapsed }; message = '-PanelCollapsed needs the detail panel*' }
        @{ why = '-DetailContent without a panel'; call = { New-UDGantt -NoPanel -DetailContent ([Endpoint]::new({ })) }; message = '-DetailContent shows in the detail panel*' }
        @{ why = 'no view at all'; call = { New-UDGantt -Views @() }; message = '*Views*' }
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
    It 'names the column whose width is no number above 0' {
        { New-UDGantt -Columns @{ cost = @{ width = -5 } } } | Should -Throw '-Columns: width of the column cost*'
        { New-UDGantt -Columns @{ cost = @{ width = 'wide' } } } | Should -Throw '-Columns: width of the column cost is a number of pixels above 0.*'
    }
    It 'keeps a further column of -Columns for rows it converts itself' {
        $c = New-UDGantt -Tasks (Row @{ Id = 1; Title = 'x'; Start = '2027-01-04'; Owner = 'Kim'; Secret = 'no' }) -Columns title, owner
        (ToJson $c.tasks) | Should -Match '"fields":\{"owner":"Kim"\}'
        (ToJson $c.tasks) | Should -Not -Match 'no"'
    }
    It 'sends markers and holidays from a dictionary, dates and rows' {
        (ToJson (New-UDGantt -Markers ([ordered]@{ '2026-12-18' = 'Freeze' })).markers) | Should -Be '[{"date":"2026-12-18","text":"Freeze"}]'
        (ToJson (New-UDGantt -Holidays ([datetime]'2026-12-25'), ([DateOnly]'2026-12-26')).holidays) | Should -Be '[{"date":"2026-12-25","text":""},{"date":"2026-12-26","text":""}]'
        (ToJson (New-UDGantt -Markers (Row @{ Date = [datetime]'2026-12-18'; Text = 'Freeze' })).markers) | Should -Be '[{"date":"2026-12-18","text":"Freeze"}]'
    }
    It 'sends links with the kind in its own spelling' {
        (ToJson (New-UDGantt -Links @{ Source = 1; Target = 2; Type = 'starttostart' }).links) | Should -Be '[{"id":"","source":"1","target":"2","type":"StartToStart"}]'
        (New-UDGantt -Links @(@{ Source = 1; Target = 2 }, @{ Source = 2; Target = 3 })).links.type | Should -Be 'FinishToStart', 'FinishToStart'
    }
    It 'names a wrong value in the error, without angle brackets' {
        $text = '<Later>'
        foreach ($call in { New-UDGantt -Links @{ Source = 'a'; Target = 'b'; Type = $text } }, { New-UDGantt -Markers @{ $text = 'x' } }, { New-UDGantt -Columns @{ title = @{ $text = 1 } } },
            { New-UDGantt -Columns @{ $text = @{ align = 'top' } } }, { New-UDGantt -Labels @{ $text = 'x' } }) {
            $problem = try { & $call; $null } catch { $_.Exception.Message }
            $problem | Should -BeLike '*Later*'
            $problem | Should -Not -Match '[<>]'
        }
    }
    It 'makes every error of an argument with New-UDGanttError' {
        Get-ChildItem -Path (Join-Path $PSScriptRoot '../../modules/PowerShellUniversal.Component.Gantt') -Directory -Filter 'P*' | Get-ChildItem -Filter '*.ps1' |
            Where-Object Name -NE 'New-UDGanttError.ps1' | Select-String -Pattern 'Exception\]::new' | Should -BeNullOrEmpty
    }
    It 'warns about an id that rows of <name> have, once' -ForEach @(
        @{ name = 'two lists'; tasks = { (One | ConvertTo-UDGanttData), (One | ConvertTo-UDGanttData) }; warning = '-Tasks: rows of different lists have the same id*: 1. *' }
        @{ name = 'two lists with an empty one between them'; tasks = { (One | ConvertTo-UDGanttData), (@() | ConvertTo-UDGanttData), (One | ConvertTo-UDGanttData) }; warning = '-Tasks: rows of different lists have the same id*: 1. *' }
        @{ name = 'a filtered list and another'; tasks = { @(One | ConvertTo-UDGanttData | Where-Object id -EQ '1') + (One | ConvertTo-UDGanttData) }; warning = '-Tasks: rows of different lists have the same id*: 1. *' }
        @{ name = 'two lists joined'; tasks = { @(One | ConvertTo-UDGanttData) + @(One | ConvertTo-UDGanttData) }; warning = '-Tasks: rows of different lists have the same id*: 1. *' }
        @{ name = 'a list and plain rows'; tasks = { @(One | ConvertTo-UDGanttData) + (One) }; warning = '-Tasks: rows of different lists have the same id*: 1. *' }
        @{ name = 'one list'; tasks = { (One), (One) | ConvertTo-UDGanttData }; warning = 'ConvertTo-UDGanttData: 1 row(s) with an id another row has*' }
        @{ name = 'plain rows'; tasks = { (One), (One) }; warning = 'ConvertTo-UDGanttData: 1 row(s) with an id another row has*' }
    ) {
        $warned = & { $rows = & $tasks; $null = New-UDGantt -Tasks $rows } 3>&1
        @($warned) | Should -HaveCount 1
        "$warned" | Should -BeLike $warning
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

Describe 'New-UDGantt -ColorMap' {
    It 'sends a list of name, light and dark colour, and nothing without it' {
        $c = New-UDGantt -Types 'Backup', 'Failed' -ColorMap ([ordered]@{ Failed = '#c62828'; backup = '#1771be', '#71b7ff' }) -WarningVariable w
        (ToJson $c.colorMap) | Should -Be '[{"name":"Failed","light":"#c62828","dark":"#c62828"},{"name":"backup","light":"#1771be","dark":"#71b7ff"}]'
        $w.Count | Should -Be 0
        (New-UDGantt).ContainsKey('colorMap') | Should -BeFalse
    }
    It 'refuses a value that is no colour, and warns about a name no type has unless tasks load later' {
        { New-UDGantt -ColorMap @{ Failed = 'red; background: url(x)' } } | Should -Throw '*New-UDGantt*Failed*'
        $tasks = [pscustomobject]@{ Id = 1; Title = 'a'; Start = '2026-12-14'; Type = 'Backup' } | ConvertTo-UDGanttData
        $map = @{ backup = 'red'; Pacth = 'blue' }
        $null = New-UDGantt -Tasks $tasks -ColorMap $map -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*names Pacth, which no type of the data has. Types: Backup'
        $null = New-UDGantt -Tasks $tasks -LoadChildren ([Endpoint]::new({ })) -ColorMap $map -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Not -BeLike '*Pacth*'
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
    It 'sends <name> as a list of <count> to the chart and to -Tasks of Set-UDGanttData' -ForEach @(
        @{ name = 'no task'; count = 0; tasks = { @() | ConvertTo-UDGanttData } }
        @{ name = 'one task'; count = 1; tasks = { Row @{ Id = 1; Start = '2027-01-01' } | ConvertTo-UDGanttData } }
        @{ name = 'several tasks'; count = 2; tasks = { (Row @{ Id = 1; Start = '2027-01-01' }), (Row @{ Id = 2; Start = '2027-01-01' }) | ConvertTo-UDGanttData } }
        @{ name = 'one plain row'; count = 1; tasks = { Row @{ Id = 1; Start = '2027-01-01' } } }
        @{ name = 'no task behind a filter'; count = 0; tasks = { Row @{ Id = 1; Start = '2027-01-01' } | ConvertTo-UDGanttData | Where-Object id -EQ 'x' } }
        @{ name = 'one task behind a filter'; count = 1; tasks = { (Row @{ Id = 1; Start = '2027-01-01' }), (Row @{ Id = 2; Start = '2027-01-01' }) | ConvertTo-UDGanttData | Where-Object id -EQ '2' } }
        @{ name = 'an empty list between others'; count = 2; tasks = { (Row @{ Id = 1; Start = '2027-01-01' } | ConvertTo-UDGanttData), (@() | ConvertTo-UDGanttData), (Row @{ Id = 2; Start = '2027-01-01' } | ConvertTo-UDGanttData) } }
    ) {
        $given = & $tasks
        $sent = (New-UDGantt -Tasks $given).tasks
        , $sent | Should -BeOfType [array]
        $sent | Should -HaveCount $count
        Set-UDGanttData -Id 'plan' -Tasks $given
        $new = (Sent).properties.tasks
        , $new | Should -BeOfType [array]
        $new | Should -HaveCount $count
    }
    It 'refuses a call without data' {
        { Set-UDGanttData -Id 'plan' } | Should -Throw 'Give -Tasks, -Links, -Markers or -Reload.'
    }
}

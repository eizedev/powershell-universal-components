#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.EventCalendar outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs, the asset id is set by hand.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.EventCalendar' 'PowerShellUniversal.Component.EventCalendar.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    # the browser reads the JSON PSU sends; a nested list would arrive as [[...]]
    function script:ToJson($Value) { ConvertTo-Json -InputObject $Value -Depth 10 -Compress }
}

Describe 'New-UDEventCalendar' {
    It 'returns the plugin hashtable for ud-eventcalendar' {
        $c = New-UDEventCalendar -Id 'cal' -Events @()
        $c.type | Should -Be 'ud-eventcalendar'
        $c.isPlugin | Should -BeTrue
        $c.assetId | Should -Be 'asset-under-test'
        $c.id | Should -Be 'cal'
        $c.firstDay | Should -Be 1
        $c.panel | Should -BeTrue
        (ToJson $c.events) | Should -Be '[]'
        (ToJson $c.export) | Should -Be '[]'
    }
    It 'sends only the optional parameters that were given, view names as the browser reads them' {
        $c = New-UDEventCalendar -Events @()
        foreach ($key in 'view', 'views', 'date', 'locale', 'timeZone', 'slotDuration', 'scrollTime', 'labels', 'height', 'onChange') { $c.ContainsKey($key) | Should -BeFalse -Because $key }
        $c = New-UDEventCalendar -Events @() -View ResourceTimelineWeek -Views TimeGridWeek, ListMonth -Date '2026-12-14' -SlotDuration '01:00' -ScrollTime '07:30' -TimeZone 'Europe/Berlin' -FirstDay Sunday -Export Json, Ics -NoPanel
        $c.view | Should -Be 'resourceTimelineWeek'
        (ToJson $c.views) | Should -Be '["timeGridWeek","listMonth"]'
        $c.date | Should -Be '2026-12-14'
        $c.slotDuration | Should -Be 60
        $c.scrollTime | Should -Be 450
        $c.timeZone | Should -Be 'Europe/Berlin'
        $c.firstDay | Should -Be 0
        (ToJson $c.export) | Should -Be '["json","ics"]'
        $c.panel | Should -BeFalse
    }
    It 'refuses a time zone that is not local, an offset or a zone name, and takes names without a slash' {
        { New-UDEventCalendar -Events @() -TimeZone 'not a zone' } | Should -Throw '*is not a time zone: give local, UTC*'
        { New-UDEventCalendar -Events @() -TimeZone '+02:00' } | Should -Not -Throw
        foreach ($zone in 'GMT', 'cet', 'UTC', 'Etc/GMT+1') { { New-UDEventCalendar -Events @() -TimeZone $zone } | Should -Not -Throw -Because $zone }
    }
    It 'converts raw rows with the default columns and sends one flat list, also for a single row' {
        $one = New-UDEventCalendar -Events ([pscustomobject]@{ Id = 1; Title = 'x'; Start = '2026-12-14' })
        (ToJson $one.events) | Should -Match '^\[\{"id":"1","title":"x",.*\}\]$'
        $two = New-UDEventCalendar -Events @([pscustomobject]@{ Id = 1; Start = '2026-12-14' }, [pscustomobject]@{ Id = 2; Start = '2026-12-15' })
        @($two.events).Count | Should -Be 2
        (ToJson $two.events) | Should -Match '^\[\{"id":"1".*\},\{"id":"2".*\}\]$'
    }
    It 'takes ConvertTo-UDEventCalendarData output as it is' {
        $events = [pscustomobject]@{ Ref = 'a'; Name = 'Patch'; Begins = [datetime]'2026-12-14 22:00' } | ConvertTo-UDEventCalendarData -Id Ref -Title Name -Start Begins
        (ToJson (New-UDEventCalendar -Events $events).events) | Should -Match '^\[\{"id":"a","title":"Patch","start":"2026-12-14T22:00:00'
    }
    It 'sends -Types and -Actions in their order as name and label' {
        $c = New-UDEventCalendar -Events @() -Types ([ordered]@{ patch = 'Patch window'; backup = 'Backup' }) -Actions 'open'
        (ToJson $c.types) | Should -Be '[{"name":"patch","label":"Patch window"},{"name":"backup","label":"Backup"}]'
        (ToJson $c.actions) | Should -Be '[{"name":"open","text":"open"}]'
        (ToJson (New-UDEventCalendar -Events @() -Types ([ordered]@{ patch = 'Patch' })).types) | Should -Be '[{"name":"patch","label":"Patch"}]'
    }
    It 'sends -ColorMap as a list of name, light and dark colour, and nothing without it' {
        $c = New-UDEventCalendar -Events @() -Types 'Backup', 'Failed' -ColorMap ([ordered]@{ Failed = '#c62828'; backup = '#1771be', '#71b7ff' }) -WarningVariable w
        (ToJson $c.colorMap) | Should -Be '[{"name":"Failed","light":"#c62828","dark":"#c62828"},{"name":"backup","light":"#1771be","dark":"#71b7ff"}]'
        $w.Count | Should -Be 0
        (ToJson (New-UDEventCalendar -Events @() -ColorMap @{ Failed = 'red' }).colorMap) | Should -Be '[{"name":"Failed","light":"red","dark":"red"}]'
        (New-UDEventCalendar -Events @()).ContainsKey('colorMap') | Should -BeFalse
    }
    It 'refuses a -ColorMap value that is no colour, and warns about a name no type has' {
        { New-UDEventCalendar -Events @() -ColorMap @{ Failed = 'red; background: url(x)' } } | Should -Throw '*New-UDEventCalendar*Failed*'
        $null = New-UDEventCalendar -Events @([pscustomobject]@{ Id = 1; Start = '2026-12-14'; Type = 'Backup' }) -Types 'Patch' -ColorMap @{ backup = 'red'; Pacth = 'blue' } -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -BeLike '*names Pacth, which no type of the data has. Types: Backup, Patch'
    }
    It 'sends the icon of an action whose label is a dictionary' {
        $c = New-UDEventCalendar -Events @() -Actions ([ordered]@{ open = @{ text = 'Open in a modal'; icon = 'open' }; note = 'Note' })
        (ToJson $c.actions) | Should -Be '[{"name":"open","text":"Open in a modal","icon":"open"},{"name":"note","text":"Note"}]'
    }
    It 'groups resources and gives a resource without title its id' {
        $c = New-UDEventCalendar -Events @() -Resources @(@{ Id = 'r0'; Title = 'Ring 0'; Group = 'Patching' }, 'solo', [pscustomobject]@{ Id = 'r1' })
        (ToJson $c.resources) | Should -Be '[{"id":"r0","title":"Ring 0","group":"Patching"},{"id":"solo","title":"solo","group":""},{"id":"r1","title":"r1","group":""}]'
    }
    It 'takes resources from a DataTable' {
        $t = [System.Data.DataTable]::new()
        [void]$t.Columns.Add('Id'); [void]$t.Columns.Add('Title')
        [void]$t.Rows.Add('r0', 'Ring 0')
        (ToJson (New-UDEventCalendar -Events @() -Resources $t).resources) | Should -Be '[{"id":"r0","title":"Ring 0","group":""}]'
    }
    It 'registers each endpoint under its own id and sends it under its camelCase name' {
        $c = New-UDEventCalendar -Id 'cal' -Events @() -Types 'patch' -OnEventClick { 1 } -OnChange { 1 } -LoadEvents { 1 } -DetailContent { 1 }
        foreach ($prop in 'onEventClick', 'onChange', 'loadEvents', 'detailContent') {
            $c[$prop] | Should -BeOfType ([Endpoint])
            $c[$prop].RegisteredId | Should -Be "cal-$prop"
        }
    }
    It 'warns when -LoadEvents comes without -Types, and only then' {
        $null = New-UDEventCalendar -Events @() -LoadEvents { 1 } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match '-LoadEvents without -Types'
        $null = New-UDEventCalendar -Events @() -Types 'patch' -LoadEvents { 1 } -WarningVariable quiet -WarningAction SilentlyContinue
        $quiet | Should -BeNullOrEmpty
    }
    It 'converts the rows of a mixed -Events list that are not events yet, and keeps the events' {
        $ready = [pscustomobject]@{ Id = 1; Start = '2026-12-14' } | ConvertTo-UDEventCalendarData
        $c = New-UDEventCalendar -Events (@($ready) + [pscustomobject]@{ Id = 2; Start = '2026-12-15'; Title = 'Raw' })
        @($c.events.id) | Should -Be @('1', '2')
        $c.events[1].title | Should -Be 'Raw'
    }
}

Describe 'ConvertTo-UDEventCalendarData' {
    It 'converts a DataTable with DBNull and dates, and maps columns and script blocks' {
        $t = [System.Data.DataTable]::new()
        [void]$t.Columns.Add('Ref'); [void]$t.Columns.Add('Name'); [void]$t.Columns.Add('Begins', [datetime]); [void]$t.Columns.Add('Ends', [datetime]); [void]$t.Columns.Add('Ring')
        [void]$t.Rows.Add('1', 'Patch', [datetime]'2026-12-14 22:00', [datetime]'2026-12-15 01:00', 'r0')
        [void]$t.Rows.Add('2', 'Backup', [datetime]'2026-12-15 02:00', [DBNull]::Value, 'r1')
        $events = ConvertTo-UDEventCalendarData -InputObject $t -Id Ref -Title Name -Start Begins -End Ends -Resource Ring -Type { 'patch' } -Subtitle { "on $($_.Ring)" }
        @($events).Count | Should -Be 2
        $events[0].PSObject.TypeNames | Should -Contain 'UDEventCalendar.Event'
        $events[0].start | Should -BeLike '2026-12-14T22:00:00*'
        $events[1].end | Should -BeNullOrEmpty
        (ToJson $events[0].resourceIds) | Should -Be '["r0"]'
        $events[0].type | Should -Be 'patch'
        $events[1].subtitle | Should -Be 'on r1'
    }
    It 'takes objects from the pipeline one by one and hashtables' {
        $events = @(@{ Id = 1; Start = '2026-12-14' }, [pscustomobject]@{ Id = 2; Start = '2026-12-15'; AllDay = $true }) | ConvertTo-UDEventCalendarData
        @($events).Count | Should -Be 2
        $events[1].allDay | Should -BeTrue
    }
    It 'leaves out rows without id or start, with a warning' {
        $events = @([pscustomobject]@{ Id = 1 }, [pscustomobject]@{ Start = '2026-12-14' }, [pscustomobject]@{ Id = 3; Start = '2026-12-14' }) |
            ConvertTo-UDEventCalendarData -WarningVariable warned -WarningAction SilentlyContinue
        @($events).Count | Should -Be 1
        "$warned" | Should -Match '2 row'
    }
    It 'leaves out a start and drops an end that are neither a date nor ISO text, with a warning each' {
        $rows = @(
            [pscustomobject]@{ Id = 1; Start = '14.12.2026' }
            [pscustomobject]@{ Id = 2; Start = [datetime]'2026-12-14 22:00'; End = 'tomorrow' }
            [pscustomobject]@{ Id = 3; Start = '2026-12-14T22:00'; End = '2026-12-15' }
        )
        $events = $rows | ConvertTo-UDEventCalendarData -WarningVariable warned -WarningAction SilentlyContinue
        @($events.id) | Should -Be @('2', '3')
        $events[0].end | Should -BeNullOrEmpty
        $events[1].end | Should -Be '2026-12-15'
        @($warned).Count | Should -Be 2
        "$warned" | Should -Match '1 row\(s\) left out whose start'
        "$warned" | Should -Match '1 end\(s\) dropped'
    }
    It 'builds the detail blocks from -Details in their order' {
        $events = [pscustomobject]@{ Id = 1; Start = '2026-12-14'; Hosts = 'web01,web02' } | ConvertTo-UDEventCalendarData -Details {
            [ordered]@{
                Owner    = 'Team Windows'
                Empty    = ''
                Steps    = 'Snapshot', 'Patch'
                Machines = $_.Hosts -split ',' | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
                Ticket   = New-UDEventCalendarLink -Text 'CHG-1' -Url '/ops/changes/1'
                VMs      = New-UDEventCalendarTable -Data ([pscustomobject]@{ Name = 'vm1'; GB = 40 })
                Runs     = New-UDEventCalendarHistory -Runs @(50, 70, [pscustomobject]@{ Value = 10; Failed = $true }) -Planned 60 -Unit min
            }
        }
        $details = $events[0].details
        ($details | ForEach-Object label) -join ',' | Should -Be 'Owner,Steps,Machines,Ticket,VMs,Runs'
        ($details | ForEach-Object kind) -join ',' | Should -Be 'text,list,links,links,table,history'
        (ToJson $details[2].items) | Should -Be '[{"text":"web01","action":"machine:web01"},{"text":"web02","action":"machine:web02"}]'
        (ToJson $details[4].rows) | Should -Be '[["vm1","40"]]'
        ($details[5].runs | ForEach-Object state) -join ',' | Should -Be 'ok,slow,failed'
    }
    It 'refuses -Details that do not return a dictionary' {
        { [pscustomobject]@{ Id = 1; Start = '2026-12-14' } | ConvertTo-UDEventCalendarData -Details { 'text' } } | Should -Throw '*dictionary*'
    }
    It 'leaves out detail values the panel cannot show, with one warning naming their keys' {
        $rows = 1..3 | ForEach-Object { [pscustomobject]@{ Id = $_; Start = '2026-12-14' } }
        $events = $rows | ConvertTo-UDEventCalendarData -WarningVariable warned -WarningAction SilentlyContinue -Details {
            [ordered]@{
                Owner    = 'Team Windows'
                Config   = @{ a = 1 }
                Script   = { Get-Date }
                Machines = (New-UDEventCalendarLink -Text 'A' -Url '/a'), 'a note'
                Mixed    = 'kept', @{ b = 2 }
                Object   = [pscustomobject]@{ c = 3 }
                Version  = [version]'1.2.3'
                Address  = [uri]'https://example.com/a'
            }
        }
        $blocks = $events[0].details
        $blocks.label | Should -Be 'Owner', 'Machines', 'Mixed', 'Version', 'Address'
        $blocks[3].value | Should -Be '1.2.3'
        $blocks[1].kind | Should -Be 'links'
        @($blocks[1].items).Count | Should -Be 1
        $blocks[2].kind | Should -Be 'text'
        $blocks[2].value | Should -Be 'kept'
        $warned | Should -HaveCount 1
        "$warned" | Should -BeLike '*under: Config, Machines, Mixed, Object, Script.*'
    }
    It 'keeps the other details of an event whose link has no usable address, with one warning, also under -ErrorAction Stop' {
        $rows = foreach ($url in '/ops/1', '', $null, 'javascript:alert(1)') { [pscustomobject]@{ Id = "id$url"; Start = '2026-12-14'; Url = $url } }
        $events = $rows | ConvertTo-UDEventCalendarData -ErrorAction Stop -WarningVariable warned -WarningAction SilentlyContinue -Details {
            [ordered]@{ Owner = 'Team Windows'; Ticket = New-UDEventCalendarLink -Text 'CHG-1' -Url $_.Url; Call = New-UDEventCalendarLink -Text 'Call' -Action 'call' }
        }
        $events | Should -HaveCount 4
        foreach ($calendarEvent in $events) { $calendarEvent.details.label | Should -Be 'Owner', 'Ticket', 'Call' }
        ToJson $events[0].details[1].items | Should -Be '[{"text":"CHG-1","url":"/ops/1"}]'
        foreach ($i in 1..3) { ToJson $events[$i].details[1].items | Should -Be '[{"text":"CHG-1"}]' }
        $warned | Should -HaveCount 1
        "$warned" | Should -BeLike '*shown as text*under: Ticket.*'
    }
}

Describe 'The panel helpers' {
    It 'New-UDEventCalendarLink links app paths, http(s) and mailto only, and keeps the text of any other' {
        (New-UDEventCalendarLink -Text 'a' -Url '/ops/x').url | Should -Be '/ops/x'
        (New-UDEventCalendarLink -Text 'a' -Url 'https://example.com').url | Should -Be 'https://example.com'
        foreach ($bad in '', 'javascript:alert(1)', '//evil.example', '/\evil.example', 'data:text/html,x', 'ops/x', "/`t/evil.example", "/`n/evil.example", "https://ok.example/`r`nx") {
            ToJson (New-UDEventCalendarLink -Text 'a' -Url $bad) | Should -Be '{"text":"a"}' -Because $bad
        }
        ToJson (New-UDEventCalendarLink -Text 'a', 'b' -Url 'https://a.example', 'https://b.example') | Should -Be '{"text":"a b"}'
        ToJson (New-UDEventCalendarLink -Text $null -Url @()) | Should -Be '{"text":""}'
        ToJson (New-UDEventCalendarLink -Text 'a' -Action 'a:1', 'a:2') | Should -Be '{"text":"a"}'
        ToJson (New-UDEventCalendarLink -Text 'a' -Url "/a$([char]0x7f)b") | Should -Be '{"text":"a"}'
        (New-UDEventCalendarLink -Text 'a' -Action 'machine:a').action | Should -Be 'machine:a'
    }
    It 'New-UDEventCalendarTable keeps a single row a row, with chosen columns and titles' {
        $table = New-UDEventCalendarTable -Data @([pscustomobject]@{ Name = 'vm1'; GB = 40; Secret = 'x' }) -Columns Name, GB -Titles 'VM'
        (ToJson $table.columns) | Should -Be '["VM","GB"]'
        (ToJson $table.rows) | Should -Be '[["vm1","40"]]'
    }
    It 'New-UDEventCalendarHistory marks runs over the plan by -SlowFactor as slow' {
        $history = New-UDEventCalendarHistory -Runs 60, 69, 70 -Planned 60
        ($history.runs | ForEach-Object state) -join ',' | Should -Be 'ok,ok,slow'
        ((New-UDEventCalendarHistory -Runs 70 -Planned 60 -SlowFactor 1.2).runs[0].state) | Should -Be 'ok'
        foreach ($case in @{ factor = $null; warnings = 0 }, @{ factor = [DBNull]::Value; warnings = 0 }, @{ factor = 0.5; warnings = 1 }, @{ factor = 101; warnings = 1 }, @{ factor = 'x'; warnings = 1 }) {
            (New-UDEventCalendarHistory -Runs 70 -Planned 60 -SlowFactor $case.factor -WarningVariable warned -WarningAction SilentlyContinue -ErrorAction Stop).runs[0].state | Should -Be 'slow'
            $warned | Should -HaveCount $case.warnings
        }
    }
    It 'shows no plan for a -Planned that is empty or no number, with a warning for the second' {
        foreach ($case in @{ planned = 'n/a'; warnings = 1 }, @{ planned = -5; warnings = 1 }, @{ planned = 1, 2; warnings = 1 }, @{ planned = $null; warnings = 0 }, @{ planned = [DBNull]::Value; warnings = 0 }) {
            $history = New-UDEventCalendarHistory -Runs 70 -Planned $case.planned -WarningVariable warned -WarningAction SilentlyContinue -ErrorAction Stop
            $history.PSObject.Properties.Name | Should -Not -Contain 'planned'
            $history.runs[0].state | Should -Be 'ok'
            $warned | Should -HaveCount $case.warnings
        }
        (New-UDEventCalendarHistory -Runs 70 -Planned '60').planned | Should -Be 60
        (New-UDEventCalendarHistory -Runs 70 -Unit 'a', 'b' -ErrorAction Stop).unit | Should -Be 'a b'
    }
    It 'sends a run history without -Planned without a planned key' {
        $events = [pscustomobject]@{ Id = 1; Start = '2026-12-14' } | ConvertTo-UDEventCalendarData -Details {
            [ordered]@{ Runs = New-UDEventCalendarHistory -Runs 82, 95 }
        }
        $events[0].details[0].PSObject.Properties.Name | Should -Not -Contain 'planned'
        $planned = [pscustomobject]@{ Id = 1; Start = '2026-12-14' } | ConvertTo-UDEventCalendarData -Details {
            [ordered]@{ Runs = New-UDEventCalendarHistory -Runs 82, 95 -Planned 90 }
        }
        $planned[0].details[0].planned | Should -Be 90
    }

    It 'leaves out a run history without runs' {
        $events = [pscustomobject]@{ Id = 1; Start = '2026-12-14' } | ConvertTo-UDEventCalendarData -Details {
            [ordered]@{ Owner = 'A'; Runs = New-UDEventCalendarHistory -Runs @() -Planned 90 }
        }
        $events[0].details.label | Should -Be 'Owner'
    }

    It 'New-UDEventCalendarHistory leaves out a run whose value is not a number of 0 or more, with a warning' {
        $runs = @{ Minutes = 10 }, @{ Minutes = 'n/a' }, @{ Minutes = '12.5' }, @{ Minutes = 'late' }, @{ Minutes = ' ' },
            @{ Minutes = $true }, @{ Minutes = [double]::NaN }, @{ Minutes = [double]::PositiveInfinity }, @{ Minutes = -3 }, @{ Minutes = 0 }
        $history = New-UDEventCalendarHistory -Runs $runs -Value Minutes -WarningVariable warned -WarningAction SilentlyContinue
        $history.runs.value | Should -Be 10, 12.5, 0
        $warned | Should -HaveCount 1
        "$warned" | Should -BeLike '*run(s) 2, 4, 5, 6, 7, 8, 9 left out whose column Minutes is not a number of 0 or more*'
    }

    It 'New-UDEventCalendarHistory keeps the last 100 runs' {
        $history = New-UDEventCalendarHistory -Runs (1..150)
        @($history.runs).Count | Should -Be 100
        $history.runs[0].value | Should -Be 51
        $history.runs[-1].value | Should -Be 150
    }
}

Describe 'Set-UDEventCalendarData' {
    BeforeAll {
        & $script:module { function script:Set-UDElement { param($Id, $Properties) $script:sent = @{ Id = $Id; Properties = $Properties } } }
    }
    It 'sends converted events as one flat list' {
        Set-UDEventCalendarData -Id 'cal' -Events ([pscustomobject]@{ Id = 1; Start = '2026-12-14' })
        $sent = & $script:module { $script:sent }
        $sent.Id | Should -Be 'cal'
        (ToJson $sent.Properties.events) | Should -Match '^\[\{"id":"1".*\}\]$'
    }
    It 'sends resources, and a new reload value each time' {
        Set-UDEventCalendarData -Id 'cal' -Resources 'r0' -Reload
        $first = & $script:module { $script:sent.Properties }
        (ToJson $first.resources) | Should -Be '[{"id":"r0","title":"r0","group":""}]'
        Set-UDEventCalendarData -Id 'cal' -Reload
        (& $script:module { $script:sent.Properties.reload }) | Should -Not -Be $first.reload
    }
    It 'needs something to send' {
        { Set-UDEventCalendarData -Id 'cal' } | Should -Throw
    }
}

#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.ECharts outside PSU: PSU's [Endpoint] type and
# Set-UDElement are replaced by stubs, the asset id is set by hand.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe 'New-UDEChart' {
    It 'returns the plugin hashtable for ud-echart' {
        $c = New-UDEChart -Id 'c1' -Data @([pscustomobject]@{ A = 1 }) -Type bar -X A
        $c.type | Should -Be 'ud-echart'
        $c.isPlugin | Should -BeTrue
        $c.assetId | Should -Be 'asset-under-test'
        $c.id | Should -Be 'c1'
        $c.chartType | Should -Be 'bar'
        $c.x | Should -Be 'A'
    }
    It 'sends only the parameters that were given' {
        $c = New-UDEChart -Data @() -Type line
        $c.ContainsKey('x') | Should -BeFalse
        $c.ContainsKey('dataLabels') | Should -BeFalse
        $c.ContainsKey('legend') | Should -BeFalse
        (New-UDEChart -Data @() -DataLabels:$false).dataLabels | Should -BeFalse
        (New-UDEChart -Data @() -Legend Top).legend | Should -Be 'top'
    }
    It 'sends each parameter given under its camelCase name: a choice in lower case, anything else as it is' {
        # every parameter, read from the command: a value it accepts (a ValidateSet's first choice, a
        # number in a ValidateRange, a format name), and the prop it must arrive as
        $converted = 'Id', 'Data', 'Type', 'ColorMap', 'LightTheme', 'DarkTheme', 'TooltipMode', 'Undirected', 'NoToolbox', 'NoExport', 'NoFullscreen', 'OnClick', 'OnSelect', 'OnZoom', 'OnLegendChange', 'TrendStyle', 'ParetoStyle'
        $common = [System.Management.Automation.PSCmdlet]::CommonParameters
        foreach ($p in (Get-Command New-UDEChart).Parameters.Values | Where-Object { $_.Name -notin $converted -and $_.Name -notin $common }) {
            $set = $p.Attributes | Where-Object { $_ -is [System.Management.Automation.ValidateSetAttribute] }
            $range = $p.Attributes | Where-Object { $_ -is [System.Management.Automation.ValidateRangeAttribute] }
            $type = $p.ParameterType
            $value = if ($set) { $set.ValidValues[0] }
            elseif ($type -eq [switch]) { [switch]$true }
            elseif ($range) { [int]$range.MinRange }
            elseif ($type -eq [string] -and $p.Name -match 'Format$') { 'number' }
            elseif ($type -eq [string] -and $p.Name -eq 'Locale') { 'de-DE' }
            elseif ($type -eq [string]) { 'v' }
            elseif ($type -eq [Nullable[double]]) { 1.5 }
            elseif ($type -eq [int]) { 3 }
            else { $null }
            # lists and dictionaries: two values; a choice arrives in lower case, a switch as $true
            if ($null -eq $value) { $value = if ($type -eq [hashtable] -or $type -eq [System.Collections.IDictionary]) { @{ k = 'v' } } else { 'v', 'w' } }
            $expected = if ($set) { $value.ToLowerInvariant() } elseif ($type -eq [switch]) { $true } else { $value }
            $splat = @{ Data = @(); $p.Name = $value }
            $c = New-UDEChart @splat -WarningAction SilentlyContinue
            $prop = $p.Name.Substring(0, 1).ToLowerInvariant() + $p.Name.Substring(1)
            $c.ContainsKey($prop) | Should -BeTrue -Because "-$($p.Name) arrives as $prop"
            ($c[$prop] | ConvertTo-Json -Compress) | Should -Be ($expected | ConvertTo-Json -Compress) -Because "-$($p.Name)"
        }
    }
    It 'converts a DataTable with DBNull and dates' {
        $t = [System.Data.DataTable]::new()
        [void]$t.Columns.Add('Name'); [void]$t.Columns.Add('When', [datetime]); [void]$t.Columns.Add('V', [int])
        [void]$t.Rows.Add('a', [datetime]'2026-01-02T03:04:05', [DBNull]::Value)
        $c = New-UDEChart -Data $t -X Name -Y V
        $c.data.Count | Should -Be 1
        $c.data[0].When | Should -Be '2026-01-02T03:04:05.0000000'
        $null -eq $c.data[0].V | Should -BeTrue
    }
    It 'registers each endpoint under an id of its own (#61)' {
        # endpoints registered under one id replace each other: in PSU 2026.3.5 a click ran -OnLegendChange
        $c = New-UDEChart -Id 'clicky' -Data @() -OnClick { 'x' } -OnSelect { 'y' } -OnLegendChange { 'z' }
        $c.onClick.RegisteredId | Should -Be 'clicky-onClick'
        $c.onSelect.RegisteredId | Should -Be 'clicky-onSelect'
        $c.onLegendChange.RegisteredId | Should -Be 'clicky-onLegendChange'
        $c.ContainsKey('onZoom') | Should -BeFalse
    }
    It 'rejects formats that are not a known name' {
        { New-UDEChart -Data @() -Format 'number;alert(1)' } | Should -Throw
        { New-UDEChart -Data @() -Format 'currency:EUR' } | Should -Not -Throw
    }
    It 'rejects unknown chart types' {
        { New-UDEChart -Data @() -Type 'nope' } | Should -Throw
    }
    It 'knows the same chart types as the browser side' {
        $js = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'Components' 'buildOption.js'
        $uri = [System.Uri]::new((Resolve-Path $js).Path).AbsoluteUri
        $jsTypes = node --input-type=module -e "import('$uri').then(m => console.log(m.CHART_TYPES.join(',')))"
        $psTypes = (Get-Command New-UDEChart).Parameters['Type'].Attributes.ValidValues
        ($psTypes | Sort-Object) -join ',' | Should -Be (($jsTypes -split ',' | Sort-Object) -join ',')
    }
    It 'fails clearly outside PSU when the bundle is missing' {
        & $script:module { $Script:AssetId = $null }
        try { { New-UDEChart -Data @() } | Should -Throw '*bundle*' }
        finally { & $script:module { $Script:AssetId = 'asset-under-test' } }
    }
}

Describe 'New-UDEChartTimeBreak' {
    It 'cuts nights and merges a weekend into one break' {
        $b = @(New-UDEChartTimeBreak -From '2026-11-06 00:00' -To '2026-11-10 23:59' -Weekends)
        $b.Count | Should -Be 4
        $b[1].start | Should -BeLike '2026-11-06T18:00:00*'
        $b[1].end | Should -BeLike '2026-11-09T08:00:00*'
        $b[0].gap | Should -Be '1%'
    }
    It 'stays inside the range' {
        $b = @(New-UDEChartTimeBreak -From '2026-11-04 12:00' -To '2026-11-04 20:00')
        $b.Count | Should -Be 1
        $b[0].start | Should -BeLike '2026-11-04T18:00:00*'
        $b[0].end | Should -BeLike '2026-11-04T20:00:00*'
    }
    It 'rejects a day that ends before it starts' {
        { New-UDEChartTimeBreak -From '2026-11-04' -To '2026-11-05' -DayStart '18:00' -DayEnd '08:00' } | Should -Throw '*DayEnd*'
    }
}

Describe 'Set-UDEChartData' {
    It 'sends converted data with Set-UDElement' {
        & $script:module {
            function script:Set-UDElement { param($Id, $Properties) $script:lastSet = @{ Id = $Id; Properties = $Properties } }
        }
        Set-UDEChartData -Id 'live' -Data @([pscustomobject]@{ T = [datetime]'2026-01-01'; V = 1 })
        $sent = & $script:module { $script:lastSet }
        $sent.Id | Should -Be 'live'
        $sent.Properties.data[0].T | Should -BeLike '2026-01-01T00:00:00*'
        # a batch PSU still holds in the props came before this replace: clear it
        $sent.Properties.ContainsKey('append') | Should -BeTrue
        $sent.Properties.append | Should -BeNullOrEmpty
    }
    It 'sends only the new rows with -Append, as a batch with its own id, and no data' {
        Set-UDEChartData -Id 'live' -Data ([pscustomobject]@{ T = [datetime]'2026-01-01'; V = 1 }) -Append -MaxRows 3600
        $first = & $script:module { $script:lastSet }
        $first.Properties.ContainsKey('data') | Should -BeFalse
        $first.Properties.append.rows.Count | Should -Be 1
        $first.Properties.append.rows[0].T | Should -BeLike '2026-01-01T00:00:00*'
        $first.Properties.append.maxRows | Should -Be 3600
        Set-UDEChartData -Id 'live' -Data @([pscustomobject]@{ V = 2 }) -Append
        $second = & $script:module { $script:lastSet }
        $second.Properties.append.id | Should -Not -Be $first.Properties.append.id
        $second.Properties.append.ContainsKey('maxRows') | Should -BeFalse
    }
    It 'takes -MaxRows only with -Append, and only from 1' {
        # a runspace without a host: a missing mandatory parameter is an error instead of a prompt
        $ps = [powershell]::Create()
        try {
            $null = $ps.AddCommand('Import-Module').AddParameter('Name', $script:module.Path).AddStatement()
            $null = $ps.AddCommand('Set-UDEChartData').AddParameter('Id', 'live').AddParameter('Data', @()).AddParameter('MaxRows', 10)
            $null = $ps.Invoke()
            # -MaxRows selects the -Append set, which then misses -Append
            @($ps.Streams.Error.FullyQualifiedErrorId) | Should -Be @('MissingMandatoryParameter,Set-UDEChartData')
        }
        finally {
            $ps.Dispose()
        }
        { Set-UDEChartData -Id 'live' -Data @() -Append -MaxRows 0 } | Should -Throw -ExceptionType ([System.Management.Automation.ParameterBindingException])
        { Set-UDEChartData -Id 'live' -Data @() -Append:$false -MaxRows 5 } | Should -Throw -ExceptionType ([System.ArgumentException])
    }
    AfterAll { & $script:module { Remove-Item -Path function:Set-UDElement, variable:lastSet -ErrorAction Ignore } }
}

Describe 'Corporate themes' {
    It 'reads a theme JSON file and passes hashtables on' {
        $file = Join-Path ([System.IO.Path]::GetTempPath()) ('theme-{0}.json' -f [guid]::NewGuid())
        try {
            '{"color":["#003366","#ff6600"],"backgroundColor":"transparent"}' | Set-Content -LiteralPath $file
            $c = New-UDEChart -Data @([pscustomobject]@{ A = 1 }) -Type bar -X A -LightTheme $file -DarkTheme @{ color = @('#ffffff') }
            $c.lightTheme.color | Should -Be @('#003366', '#ff6600')
            $c.darkTheme.color | Should -Be @('#ffffff')
        }
        finally {
            Remove-Item -LiteralPath $file -ErrorAction Ignore
        }
    }
    It 'refuses a theme builder project file' {
        { New-UDEChart -Data @() -LightTheme @{ version = 1; themeName = 'corp'; theme = @{ seriesCnt = 4 } } } | Should -Throw '*project file*'
    }
    It 'fails clearly for a missing file' {
        { New-UDEChart -Data @() -LightTheme '/does/not/exist.json' } | Should -Throw '*Theme file not found*'
    }
}

Describe 'Parameters for other chart types' {
    It 'warns when a parameter only another chart type reads is given' {
        $null = New-UDEChart -Data @([pscustomobject]@{ A = 1 }) -Type bar -X A -Source A -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 1
        "$w" | Should -BeLike '*-Source*sankey*'
    }
    It 'takes -Start and -EventStyle for -Type events without a warning, and warns about -EventStyle elsewhere' {
        $rows = @([pscustomobject]@{ Service = 'Mail'; Time = '2026-11-02T10:00:00Z' })
        $null = New-UDEChart -Data $rows -Type events -X Service -Start Time -EventStyle Lanes -WarningVariable w -WarningAction SilentlyContinue
        $w | Should -BeNullOrEmpty
        $null = New-UDEChart -Data $rows -Type bar -X Service -EventStyle Lanes -WarningVariable w -WarningAction SilentlyContinue
        "$w" | Should -Match 'EventStyle is used by -Type events only'
    }
    It 'stays quiet for the right chart type' {
        $null = New-UDEChart -Data @([pscustomobject]@{ A = 1; B = 2 }) -Type sankey -Source A -Target B -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 0
    }
}

Describe '-ColorMap' {
    BeforeAll {
        $script:runs = @(
            [pscustomobject]@{ Job = 'Backup'; State = 'Success'; Minutes = 12 }
            [pscustomobject]@{ Job = 'Patch'; State = 'Failed'; Minutes = 7 }
        )
    }
    It 'sends a list of name, light and dark colours (dictionary keys would be camelCased by PSU)' {
        $props = New-UDEChart -Data $runs -Type bar -X Job -Y Minutes -GroupBy State -ColorMap ([ordered]@{ Failed = '#E3000F'; Success = '#287233', '#4CAF50' })
        $props.colorMap.Count | Should -Be 2
        $props.colorMap[0].name | Should -Be 'Failed'
        $props.colorMap[0].light | Should -Be '#E3000F'
        $props.colorMap[0].dark | Should -Be '#E3000F'
        $props.colorMap[1].dark | Should -Be '#4CAF50'
    }
    It 'refuses what is not a colour' {
        { New-UDEChart -Data $runs -Type pie -X State -Y Minutes -ColorMap @{ Failed = 'red; background: url(x)' } } | Should -Throw '*-ColorMap*Failed*'
        { New-UDEChart -Data $runs -Type pie -X State -Y Minutes -ColorMap @{ Failed = '#E3000F', '#FF0000', '#00FF00' } } | Should -Throw '*one colour or two*'
    }
    It 'warns about names no category has, and names the categories' {
        $null = New-UDEChart -Data $runs -Type bar -X Job -Y Minutes -GroupBy State -ColorMap @{ failed = '#E3000F'; Skipped = 'gray' } -WarningVariable w -WarningAction SilentlyContinue
        $w.Count | Should -Be 1
        "$w" | Should -BeLike '*Skipped*Categories:*Failed*Success*'
        "$w" | Should -Not -BeLike '*names failed*'
    }
}

Describe 'Demo module' {
    It 'exports New-UDEChartShowcase and its app parses' {
        $demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo'
        # read as data: Test-ModuleManifest would need the chart module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $demo 'PowerShellUniversal.Component.ECharts.Demo.psd1')
        $manifest.FunctionsToExport | Should -Contain 'New-UDEChartShowcase'
        $manifest.RequiredModules.ModuleName | Should -Contain 'PowerShellUniversal.Component.ECharts'
        # the minimum version the demo asks for must exist: raise it when the showcase uses a new chart feature
        $charts = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.ECharts'
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$charts.ModuleVersion)
        $errors = $null
        [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $demo 'Apps' 'Showcase.ps1'), [ref]$null, [ref]$errors) | Out-Null
        $errors | Should -BeNullOrEmpty
    }
    It 'is built with links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.ECharts.Demo' -OutputPath (Join-Path $TestDrive 'out')
        $readme = Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw
        $readme | Should -Not -Match '\]\(\.\./'
        # the relative link to the app's source becomes a link into the repository
        $readme | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.ECharts\.Demo/Apps/Showcase\.ps1\)'
        Join-Path $built.FullName 'Apps' 'Showcase.ps1' | Should -Exist
    }

    Context 'Pages' {
        BeforeAll {
            # what PSU provides: $Cache; the layout commands draw their content, the others draw nothing.
            # New-UDEChart is the real one
            if (-not (Get-PSDrive -Name Cache -ErrorAction Ignore)) { New-PSDrive -Name Cache -PSProvider Variable -Root '' -Scope Global | Out-Null }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            foreach ($name in 'New-UDGrid', 'New-UDCard', 'New-UDDynamic') {
                Set-Item -Path "function:global:$name" -Value { param($Content) if ($Content) { & $Content } }
            }
            foreach ($name in 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'Sync-UDElement', 'Show-UDToast', 'New-UDEndpoint', 'New-UDEndpointSchedule') {
                Set-Item -Path "function:global:$name" -Value { }
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'New-UDGrid', 'New-UDCard', 'New-UDDynamic', 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'Sync-UDElement', 'Show-UDToast', 'New-UDEndpoint', 'New-UDEndpointSchedule') {
                Remove-Item -Path "function:$name" -ErrorAction Ignore
            }
            Remove-PSDrive -Name Cache -ErrorAction Ignore
        }

        It 'compares the two periods on days with tickets, also when the cached tickets are days old, with the averages apart' {
            # dot-sourced: the stub $Cache holds the app's variables in this scope, where the pages read them
            $app = . (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1')
            # PSU keeps $Cache for days: the tickets were made two days ago
            foreach ($ticket in $Cache:EChartsTickets) { $ticket.Created = $ticket.Created.AddDays(-2) }
            $page = $app.Pages | Where-Object Name -EQ 'Ticket report'
            $chart = & $page.Content | Where-Object { $_ -is [hashtable] -and $_.options -and $_.options.series -and $_.options.series[0].name -eq 'This period' }
            $chart | Should -HaveCount 1
            $chart.data | Should -HaveCount 60
            # a day without data would be a zero: the generated data has tickets on every day
            @($chart.data | Where-Object { $_.Current -eq 0 -or $_.Previous -eq 0 }) | Should -BeNullOrEmpty
            # the module places the two average labels apart (#236): the app sets no label position
            $chart.options.series[1].ContainsKey('markLine') | Should -BeFalse
        }

        It 'shows the chart types and fixes of ECharts 0.4.0' {
            $app = . (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1')
            $charts = @{}
            foreach ($name in 'Ticket report', 'Operations & SLA', 'Finance', 'Intraday & small multiples') {
                $page = $app.Pages | Where-Object Name -EQ $name
                $charts[$name] = @(& $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-echart' })
            }
            # every closed ticket as a point, under the boxplot of the same tickets (#353)
            $strip = $charts['Ticket report'] | Where-Object chartType -EQ 'strip'
            $strip | Should -HaveCount 1
            # six services get a line each; 24 servers in the same height share one time axis (#354)
            $events = @($charts['Operations & SLA'] | Where-Object chartType -EQ 'events')
            $events | Should -HaveCount 2
            @($events[0].data.Service | Sort-Object -Unique) | Should -HaveCount 6
            @($events[1].data.Host | Sort-Object -Unique) | Should -HaveCount 24
            $events | ForEach-Object { $_.height | Should -Be '420px' }
            # one category shaded (#350) and small multiples on a height relative to the window (#190),
            # with a minimum for a phone in landscape (#365)
            ($charts['Finance'] | Where-Object { $_.markArea }).markArea.from | Should -Be 'Oct'
            ($charts['Intraday & small multiples'] | Where-Object { $_.facet }).height | Should -Be 'max(360px, 60vh)'
        }

        It 'shows a Pareto chart stacked per team (ECharts 0.5.0)' {
            $app = . (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1')
            $page = $app.Pages | Where-Object Name -EQ 'Bars'
            $pareto = @(& $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-echart' -and $_.chartType -eq 'pareto' })
            $pareto | Should -HaveCount 1
            $pareto[0].groupBy | Should -Be 'Team'
        }

        It 'counts the events of the last 7 days up to now, today included (#366)' {
            # late in the day, so today has most of its hours in the window
            Mock Get-Date { [datetime]'2026-12-12 23:00' }
            $app = . (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1')
            $page = $app.Pages | Where-Object Name -EQ 'Operations & SLA'
            $events = @(& $page.Content | Where-Object { $_ -is [hashtable] -and $_.chartType -eq 'events' })
            # the chart's rows carry the times as ISO strings
            $times = @($events.data.Time | ForEach-Object { [datetime]$_ })
            $times | ForEach-Object { $_ | Should -BeGreaterOrEqual ([datetime]'2026-12-05 23:00') }
            $times | ForEach-Object { $_ | Should -BeLessOrEqual ([datetime]'2026-12-12 23:00') }
            @($times | Where-Object { $_.Date -eq [datetime]'2026-12-12' }) | Should -Not -BeNullOrEmpty
        }
    }
}

Describe '-TooltipMode' {
    It 'sends a mode name in lower case and nothing when not given' {
        (New-UDEChart -Data @() -Type bar -TooltipMode Item).tooltipMode | Should -Be 'item'
        (New-UDEChart -Data @() -Type bar).ContainsKey('tooltipMode') | Should -BeFalse
    }
    It 'sends a map per chart type with lower-case keys and values' {
        $c = New-UDEChart -Data @() -Type line -TooltipMode @{ Line = 'Axis'; '*' = 'Auto' }
        $c.tooltipMode['line'] | Should -Be 'axis'
        $c.tooltipMode['*'] | Should -Be 'auto'
    }
    It 'rejects unknown modes and chart types' {
        { New-UDEChart -Data @() -TooltipMode 'Hover' } | Should -Throw '*Auto, Item, Axis, None*'
        { New-UDEChart -Data @() -TooltipMode @{ lines = 'Axis' } } | Should -Throw '*not a chart type*'
        { New-UDEChart -Data @() -TooltipMode @{ line = 'All' } } | Should -Throw '*Auto, Item, Axis, None*'
    }
    It 'takes the central default from $PSDefaultParameterValues, and the chart''s own value wins' {
        $PSDefaultParameterValues['New-UDEChart:TooltipMode'] = @{ bar = 'Axis' }
        try {
            (New-UDEChart -Data @() -Type bar).tooltipMode['bar'] | Should -Be 'axis'
            (New-UDEChart -Data @() -Type bar -TooltipMode Item).tooltipMode | Should -Be 'item'
        }
        finally { $PSDefaultParameterValues.Remove('New-UDEChart:TooltipMode') }
    }
}

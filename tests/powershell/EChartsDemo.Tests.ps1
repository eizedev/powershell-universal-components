#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.ECharts.Demo outside PSU: its manifest, its build and
# its pages, drawn with the real New-UDEChart and stubs for the PSU commands the app uses.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs keep the endpoints PSU would run')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $charts = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts' 'PowerShellUniversal.Component.ECharts.psm1') -Force -PassThru
    & $charts { $Script:AssetId = 'asset-under-test' }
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
    It 'takes only the numbers of points the Benchmark page offers' {
        $app = Get-Content -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1') -Raw
        $line = [regex]::Match($app, '(?m)^\s*\$n = if \(\$Session:BenchSize.*$').Value -replace '\$Session:BenchSize', '$size'
        $line | Should -Not -BeNullOrEmpty
        foreach ($case in @{ size = '2000000000'; points = 10000 }, @{ size = '100000'; points = 100000 }, @{ size = '100000 5'; points = 10000 }, @{ size = $null; points = 10000 }) {
            $size = $case.size
            . ([scriptblock]::Create($line))
            $n | Should -Be $case.points -Because "$size"
        }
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
            # what PSU provides: $Cache and $Page; the layout commands draw their content, the others draw
            # nothing. New-UDEChart is the real one
            foreach ($drive in 'Cache', 'Page') {
                if (-not (Get-PSDrive -Name $drive -ErrorAction Ignore)) { New-PSDrive -Name $drive -PSProvider Variable -Root '' -Scope Global | Out-Null }
            }
            # the scheduled endpoint and an element's timer: kept for the tests that run them
            function global:New-UDEndpoint { param($Schedule, $Endpoint) $global:EChartsDemoSampler = $Endpoint }
            function global:New-UDElement { param($Tag, [switch]$AutoRefresh, $RefreshInterval, $Endpoint) $global:EChartsDemoTimer = $Endpoint }
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            foreach ($name in 'New-UDGrid', 'New-UDCard', 'New-UDDynamic') {
                Set-Item -Path "function:global:$name" -Value { param($Content) if ($Content) { & $Content } }
            }
            foreach ($name in 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'Sync-UDElement', 'Show-UDToast', 'New-UDEndpointSchedule') {
                Set-Item -Path "function:global:$name" -Value { }
            }
        }
        AfterAll {
            foreach ($name in 'New-UDApp', 'New-UDPage', 'New-UDGrid', 'New-UDCard', 'New-UDDynamic', 'New-UDTypography', 'New-UDButton', 'New-UDTable', 'Sync-UDElement', 'Show-UDToast', 'New-UDEndpoint', 'New-UDEndpointSchedule', 'New-UDElement') {
                Remove-Item -Path "function:$name" -ErrorAction Ignore
            }
            Remove-Variable -Scope Global -Name EChartsDemoSampler, EChartsDemoTimer -ErrorAction Ignore
            Remove-PSDrive -Name Cache -ErrorAction Ignore
            Remove-PSDrive -Name Page -ErrorAction Ignore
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
            $pareto[0].x | Should -Be 'Cause'
            $pareto[0].groupBy | Should -Be 'Team'
            $pareto[0].aggregate | Should -Be 'count'
            $pareto[0].paretoThreshold | Should -Be 80
            # one row per ticket: 136 tickets of seven causes
            $pareto[0].data | Should -HaveCount 136
            @($pareto[0].data.Cause | Sort-Object -Unique) | Should -HaveCount 7
        }

        It 'appends every sampled row once on the Live page, and sends all rows once a minute' {
            # a clock that moves 2 s per call, as the sampler runs every 2 s
            $script:clock = [datetime]'2026-12-12 12:00'
            Mock Get-Date { $script:clock = $script:clock.AddSeconds(2); $script:clock }
            $sent = [System.Collections.Generic.List[object]]::new()
            Mock Set-UDEChartData { $sent.Add([pscustomobject]@{ Rows = @($Data); Append = [bool]$Append; MaxRows = $MaxRows }) }
            # before the sampler's first run
            $Cache:EChartsLive = $null
            $Page:LiveTicks = $null
            $app = . (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.ECharts.Demo' 'Apps' 'Showcase.ps1')
            $page = $app.Pages | Where-Object Name -EQ 'Live'
            $chart = & $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -eq 'ud-echart' }
            $chart.data | Should -HaveCount 0
            # dot-sourced: the stub $Cache and $Page are variables of this scope, as for the pages
            . $global:EChartsDemoTimer
            $sent | Should -HaveCount 0
            # two samples between two ticks travel together; a tick without a sample sends nothing
            . $global:EChartsDemoSampler; . $global:EChartsDemoSampler; . $global:EChartsDemoTimer
            . $global:EChartsDemoSampler; . $global:EChartsDemoTimer
            . $global:EChartsDemoTimer
            @($sent.Rows) | Should -HaveCount 3
            # up to the 30th tick, one minute at 2 s: that one sends all rows instead of appending
            for ($tick = 5; $tick -le 30; $tick++) { . $global:EChartsDemoSampler; . $global:EChartsDemoTimer }
            $all = @($Cache:EChartsLive)
            $appended = @($sent | Where-Object Append)
            $appended | ForEach-Object { $_.MaxRows | Should -Be 300 }
            $times = @($appended.Rows.Time)
            @($times | Sort-Object -Unique) | Should -HaveCount $times.Count
            $times | Should -Be @($all[0..($all.Count - 2)].Time)
            $sent[-1].Append | Should -BeFalse
            @($sent[-1].Rows.Time) | Should -Be @($all.Time)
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

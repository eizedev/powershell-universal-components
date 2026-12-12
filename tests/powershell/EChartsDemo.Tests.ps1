#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.ECharts.Demo outside PSU: its manifest, its build and
# its pages, drawn with the real New-UDEChart and stubs for the PSU commands the app uses.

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

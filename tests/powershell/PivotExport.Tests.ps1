#Requires -Version 7.4
# Pester tests for what New-UDPivotReport lets readers take out: drill-down export, the unchanged CSV,
# Source data. Outside PSU, as in Pivot.Tests.ps1.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
}

Describe 'New-UDPivotReport: exports' {
    It '-DrillDownExport: the drill-down''s copy and download without -ExportData, off by default' {
        $rows = @([pscustomobject]@{ Id = 1; Team = 'A' })
        (New-UDPivotReport -Data $rows -DrillDownExport).drillDownExport | Should -BeTrue
        (New-UDPivotReport -Data $rows).ContainsKey('drillDownExport') | Should -BeFalse
        # -ExportData keeps the drill-down's exports by itself, -NoDrillDown has no panel to export from
        { New-UDPivotReport -Data $rows -DrillDownExport -NoDrillDown } | Should -Throw '*-DrillDownExport*-NoDrillDown*'
    }

    It '-NoUnchangedCsv: turns pivotkit''s unchanged CSV off; without the switch pivotkit''s default stays' {
        $rows = @([pscustomobject]@{ Id = 1; Team = 'A' })
        (New-UDPivotReport -Data $rows -NoUnchangedCsv).unchangedCsv | Should -BeExactly $false
        (New-UDPivotReport -Data $rows -NoUnchangedCsv:$false).ContainsKey('unchangedCsv') | Should -BeFalse
    }

    It '-ExportData: Source data off by default, every column with the switch, named columns as the data spells them' {
        $rows = @([pscustomobject]@{ Id = 1; Team = 'A'; Customer = 'x'; Hours = 2 })
        (New-UDPivotReport -Id 'e0' -Data $rows).ContainsKey('exportData') | Should -BeFalse
        (New-UDPivotReport -Id 'e1' -Data $rows -ExportData).exportData | Should -BeTrue
        $c = New-UDPivotReport -Id 'e2' -Data $rows -ExportData -ExportDataColumn 'hours', 'TEAM', 'Team'
        # the JSON PSU sends: a list also for one name, each column once, in the order given
        $c.exportData | ConvertTo-Json -Compress | Should -Be '{"columns":["Hours","Team"]}'
        (New-UDPivotReport -Id 'e3' -Data $rows -ExportData -ExportDataColumn 'Id').exportData | ConvertTo-Json -Compress | Should -Be '{"columns":["Id"]}'
    }

    It '-ExportDataColumn: a name that is no column is an error (never every column); needs -ExportData' {
        $rows = @([pscustomobject]@{ Id = 1; Team = 'A' })
        { New-UDPivotReport -Id 'e' -Data $rows -ExportData -ExportDataColumn 'Team', 'Taem' } | Should -Throw '*"Taem" is no column of -Data (columns: Id, Team)*'
        { New-UDPivotReport -Id 'e' -Data $rows -ExportData -ExportDataColumn 'a', 'b' } | Should -Throw '*"a", "b" are no column*'
        { New-UDPivotReport -Id 'e' -Data $rows -ExportDataColumn 'Team' } | Should -Throw '*-ExportDataColumn needs -ExportData*'
        # no rows to check against (-AllowImport, a file comes later): the names go as given, pivotkit
        # offers nothing for a name the file does not have
        (New-UDPivotReport -Id 'e' -Data @() -AllowImport -ExportData -ExportDataColumn 'Team').exportData | ConvertTo-Json -Compress | Should -Be '{"columns":["Team"]}'
    }
}

function Assert-UDGanttParameter {
    <#
    .SYNOPSIS
        Stops New-UDGantt where a parameter was given without the one it belongs to.
    .DESCRIPTION
        Parameter sets cover what excludes each other. What belongs together would need a set for every
        combination, so it is checked here, with an error that names both.
    .PARAMETER Bound
        The $PSBoundParameters of New-UDGantt.
    .EXAMPLE
        Assert-UDGanttParameter -Bound $PSBoundParameters
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound)
    $needs = [ordered]@{
        ExportFileName = @('Export'); Actions = @('OnAction'); NoEditor = 'OnChange', 'OnCreate'; NoDeleteQuestion = 'OnDelete', 'OnLinkChange'
    }
    foreach ($name in $needs.Keys) {
        if ($Bound[$name] -and -not @($needs[$name] | Where-Object { $Bound[$_] }).Count) { throw (New-UDGanttError ('-{0} needs -{1}.' -f $name, ($needs[$name] -join ' or -')) $name) }
    }
    foreach ($name in 'Actions', 'DetailContent') {
        if ($Bound['NoPanel'] -and $Bound[$name]) { throw (New-UDGanttError ('-{0} shows in the detail panel, which -NoPanel leaves out.' -f $name) $name) }
    }
    if ($Bound['NoPanel'] -and $Bound['PanelCollapsed']) { throw (New-UDGanttError '-PanelCollapsed needs the detail panel, which -NoPanel leaves out.' 'PanelCollapsed') }
    if ($Bound['Views'] -and $Bound['View'] -and $Bound['View'] -notin $Bound['Views']) { throw (New-UDGanttError ('-View {0} is not one of -Views.' -f $Bound['View']) 'View') }
    if ($Bound['RoadmapDepth'] -and $Bound['Views'] -and 'Roadmap' -notin $Bound['Views']) { throw (New-UDGanttError '-RoadmapDepth needs Roadmap in -Views.' 'RoadmapDepth') }
    if ($Bound['Labels']) { Assert-UDGanttLabel -Labels $Bound['Labels'] }
    if ($Bound['Start'] -and $Bound['End'] -and $Bound['End'] -lt $Bound['Start']) { throw (New-UDGanttError '-End lies before -Start.' 'End') }
}

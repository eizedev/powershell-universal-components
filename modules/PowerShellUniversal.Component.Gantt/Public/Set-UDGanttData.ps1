function Set-UDGanttData {
    <#
    .SYNOPSIS
        Sends new tasks, links or markers to a Gantt chart on the page, or makes it load its tasks again.
    .DESCRIPTION
        For a script that saved a change from -OnChange, -OnCreate, -OnDelete or -OnLinkChange and sends
        the stored state back, or for live updates from a schedule. -Tasks replaces the tasks (the output
        of ConvertTo-UDGanttData, or rows with its default columns); a chart with -LoadTasks takes -Reload
        instead and asks its endpoint again. The reader's view, scale, search, filter, selection and
        opened branches stay.
    .PARAMETER Id
        The chart's -Id.
    .PARAMETER Tasks
        The new tasks. Convert them as for the chart, with the same -Fields and -Details of
        ConvertTo-UDGanttData: they replace the old ones, and other rows keep only the default columns.
    .PARAMETER Links
        The new dependencies, as New-UDGantt -Links takes them.
    .PARAMETER Markers
        The new marked dates, as New-UDGantt -Markers takes them.
    .PARAMETER Reload
        Makes a chart with -LoadTasks load its tasks again.
    .EXAMPLE
        New-UDGantt -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData) -OnChange {
            $ErrorActionPreference = 'Stop'    # only a script that throws counts as failed
            # your own check, before the first write: $EventData comes from the browser
            foreach ($id in @($EventData.changes.id) + @($EventData.changes.parent)) { if ($null -ne $id -and -not (Test-PlanAccess -Task $id)) { throw 'No access' } }
            $EventData.changes | ForEach-Object { Set-Step -Id $_.id -Title $_.title -Start $_.start -End $_.end -Progress $_.progress -Parent $_.parent -Type $_.type -Kind $_.kind }
            Set-UDGanttData -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData)
        }
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess, DefaultParameterSetName = 'Data')]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(ParameterSetName = 'Data')][AllowNull()][object]$Tasks,
        [Parameter()][AllowNull()][object]$Links,
        [Parameter()][AllowNull()][object]$Markers,
        [Parameter(Mandatory, ParameterSetName = 'Reload')][switch]$Reload
    )
    $properties = @{}
    if ($PSBoundParameters.ContainsKey('Tasks')) { $properties.tasks = ConvertTo-UDGanttTaskList -InputObject $Tasks }
    if ($PSBoundParameters.ContainsKey('Links')) { $properties.links = ConvertTo-UDGanttLink -InputObject $Links }
    if ($PSBoundParameters.ContainsKey('Markers')) { $properties.markers = ConvertTo-UDGanttMarker -InputObject $Markers -Name 'Markers' }
    # a new value each time, so the chart loads again however often it renders
    if ($Reload) { $properties.reload = [guid]::NewGuid().ToString() }
    if (-not $properties.Count) { throw (New-UDGanttError 'Give -Tasks, -Links, -Markers or -Reload.') }
    if ($PSCmdlet.ShouldProcess($Id, 'Set Gantt data')) {
        Set-UDElement -Id $Id -Properties $properties
    }
}

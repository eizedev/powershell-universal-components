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
        The new tasks. Name further columns of the chart's -Columns with ConvertTo-UDGanttData -Fields: other
        rows keep only the default ones.
    .PARAMETER Links
        The new dependencies, as New-UDGantt -Links takes them.
    .PARAMETER Markers
        The new marked dates, as New-UDGantt -Markers takes them.
    .PARAMETER Reload
        Makes a chart with -LoadTasks load its tasks again.
    .EXAMPLE
        New-UDGantt -Id 'plan' -Tasks (Get-Step | ConvertTo-UDGanttData) -OnChange {
            $ErrorActionPreference = 'Stop'    # only a script that throws counts as failed
            if (-not (Test-PlanAccess -Task $EventData.id)) { throw 'No access' }    # your own check: $EventData comes from the browser
            $EventData.changes | ForEach-Object { Set-Step -Id $_.id -Start $_.start -End $_.end }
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
    if (-not $properties.Count) { throw [System.ArgumentException]::new('Give -Tasks, -Links, -Markers or -Reload.') }
    if ($PSCmdlet.ShouldProcess($Id, 'Set Gantt data')) {
        Set-UDElement -Id $Id -Properties $properties
    }
}

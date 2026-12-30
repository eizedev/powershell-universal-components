function Get-UDGanttTaskType {
    <#
    .SYNOPSIS
        The class of a task (Task.cs), compiled on first use.
    .EXAMPLE
        (Get-UDGanttTaskType)::new()
    .OUTPUTS
        System.Type
    #>
    [CmdletBinding()]
    [OutputType([type])]
    param()
    if (-not $Script:TaskType) {
        $source = Get-PSUComponentTypeSource -Path (Join-Path $PSScriptRoot 'Task.cs') -TypeName 'UDGantt.Task'
        if (-not ($source.Type -as [type])) {
            # another runspace of the same process may compile it at the same moment
            try { Add-Type -TypeDefinition $source.Source -ErrorAction Stop } catch { if (-not ($source.Type -as [type])) { throw } }
        }
        $Script:TaskType = $source.Type -as [type]
    }
    $Script:TaskType
}

function ConvertTo-UDEventCalendarResource {
    <#
    .SYNOPSIS
        The rows of the resource timeline: id, title and group, from objects, a DataTable or names.
    .DESCRIPTION
        Each row needs an Id; Title (default: the id) and Group are optional, matched without regard to
        case. Rows with the same Group show under one group row, in the order the groups first appear.
        A plain string is a resource whose id and title are that string.
    .PARAMETER InputObject
        The resources, or a script block returning them.
    .EXAMPLE
        ConvertTo-UDEventCalendarResource -InputObject @([pscustomobject]@{ Id = 'ring0'; Title = 'Ring 0'; Group = 'Patching' })
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject)
    if ($null -eq $InputObject) { return , @() }
    if ($InputObject -is [scriptblock]) { $InputObject = & $InputObject }
    $items = if ($InputObject -is [System.Data.DataTable] -or $InputObject -is [System.Data.DataView]) { , $InputObject } else { @($InputObject) }
    $resources = foreach ($item in $items) {
        if ($item -is [string]) { [pscustomobject]@{ id = $item; title = $item; group = '' }; continue }
        foreach ($row in (ConvertTo-PSUComponentData -InputObject $item)) {
            $id = Get-UDEventCalendarField -Row $row -Map 'Id'
            if ($null -eq $id -or '' -eq $id) { continue }
            $title = Get-UDEventCalendarField -Row $row -Map 'Title'
            [pscustomobject]@{ id = [string]$id; title = if ($title) { [string]$title } else { [string]$id }; group = [string](Get-UDEventCalendarField -Row $row -Map 'Group') }
        }
    }
    , @($resources)
}

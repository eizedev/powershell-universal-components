function ConvertTo-UDEventCalendarPropName {
    <#
    .SYNOPSIS
        A parameter or view name with its first letter in lower case, as the browser reads it
        (OnChange -> onChange, ResourceTimelineWeek -> resourceTimelineWeek).
    .PARAMETER Name
        The name.
    .EXAMPLE
        ConvertTo-UDEventCalendarPropName 'ResourceTimelineWeek'
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][string]$Name)
    $Name.Substring(0, 1).ToLowerInvariant() + $Name.Substring(1)
}

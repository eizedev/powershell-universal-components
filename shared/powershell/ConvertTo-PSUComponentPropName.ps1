function ConvertTo-PSUComponentPropName {
    <#
    .SYNOPSIS
        A parameter, view or option name with its first letter in lower case, as the browser reads it
        (OnChange -> onChange, ResourceTimelineWeek -> resourceTimelineWeek).
    .PARAMETER Name
        The name.
    .EXAMPLE
        ConvertTo-PSUComponentPropName 'ResourceTimelineWeek'
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][string]$Name)
    $Name.Substring(0, 1).ToLowerInvariant() + $Name.Substring(1)
}

function Get-UDCommandReader {
    <#
    .SYNOPSIS
        The lines with which a script PSU runs learns who called it: $udCommandWindow and $udCommandRoles.
    .EXAMPLE
        $code = (Get-UDCommandReader) + $script
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param()
    @'
$udCommandWindow = '{0}/{1}' -f (Get-Variable -Name ConnectionId -ValueOnly -ErrorAction Ignore), (Get-Variable -Name User -ValueOnly -ErrorAction Ignore)
# Get-Variable returns the list as one object
$udCommandRoles = @(Get-Variable -Name Roles -ValueOnly -ErrorAction Ignore | ForEach-Object { $_ })

'@
}

function Test-UDPivotAppClass {
    <#
    .SYNOPSIS
        True for a class written in PowerShell. PowerShell compiles it while the script runs, into an
        assembly that exists only in memory; a class of a module's DLL or of Add-Type has a loaded one.
    .PARAMETER Type
        The type.
    .EXAMPLE
        Test-UDPivotAppClass -Type $value.GetType()
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][type]$Type)
    $Type.Assembly.IsDynamic
}

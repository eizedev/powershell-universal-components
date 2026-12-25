function New-UDTourComponent {
    <#
    .SYNOPSIS
        What every component of this module returns to PSU.
    .PARAMETER Type
        The type its bundle registers, such as ud-tour.
    .PARAMETER Id
        The component's id.
    .EXAMPLE
        New-UDTourComponent -Type 'ud-tour' -Id 'welcome'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][string]$Type, [Parameter(Mandatory)][string]$Id)
    @{ type = $Type; id = $Id; assetId = $Script:AssetId; isPlugin = $true }
}

function Get-UDTourEndpointId {
    <#
    .SYNOPSIS
        Returns the id under which PSU registers a script of a component.
    .DESCRIPTION
        PSU's page calls an endpoint by an address that ends with its id and leaves characters such as # as
        they are. So a character that is no letter, digit, dot or hyphen becomes its code.
    .PARAMETER Id
        The component's id.
    .PARAMETER Prop
        The prop that holds the script.
    .EXAMPLE
        Get-UDTourEndpointId -Id 'orders #1' -Prop onFinish
        # orders_20__23_1-onFinish
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][string]$Prop
    )
    $safe = [regex]::Replace($Id, '[^A-Za-z0-9.-]', { param($match) '_{0:x}_' -f [int][char]$match.Value })
    "$safe-$Prop"
}

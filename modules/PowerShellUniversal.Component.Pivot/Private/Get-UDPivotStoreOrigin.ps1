function Get-UDPivotStoreOrigin {
    <#
    .SYNOPSIS
        The origin a script block belongs to (Get-UDPivotStoreCode), by the module it was written in; the
        app script itself is the one without a module.
    .PARAMETER Origins
        The origins known so far.
    .PARAMETER Block
        The script block.
    .EXAMPLE
        $origin = Get-UDPivotStoreOrigin -Origins $code.Origins -Block $block
    .OUTPUTS
        PSCustomObject, or nothing when the origin is not known.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][System.Collections.IList]$Origins, [Parameter(Mandatory)][scriptblock]$Block)
    foreach ($origin in $Origins) { if ([object]::ReferenceEquals($origin.Module, $Block.Module)) { return $origin } }
}

function Get-UDPivotStoredCode {
    <#
    .SYNOPSIS
        What the script blocks of a custom store run with, as New-UDPivotTemplateStore kept it.
    .PARAMETER Store
        A store of New-UDPivotTemplateStore.
    .EXAMPLE
        $code = Get-UDPivotStoredCode -Store $store
    .OUTPUTS
        PSCustomObject (Get-UDPivotStoreCode)
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][object]$Store)
    $code = $null
    # none: a store another version of the module made before the app was restarted
    if (-not $Store.Id -or -not (Get-UDPivotStoreCodeTable).TryGetValue($Store.Id, [ref]$code)) { throw 'The view store is out of date; restart the app.' }
    $code
}

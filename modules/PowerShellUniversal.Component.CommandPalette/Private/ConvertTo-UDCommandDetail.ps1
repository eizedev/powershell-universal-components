function ConvertTo-UDCommandDetail {
    <#
    .SYNOPSIS
        -Details as a list of names and texts, in the order they were given.
    .PARAMETER InputObject
        A hashtable or an object.
    .EXAMPLE
        ConvertTo-UDCommandDetail -InputObject ([ordered]@{ Owner = 'Web team' })
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([Parameter(Mandatory)][object]$InputObject)
    $pairs = @(if ($InputObject -is [System.Collections.IDictionary]) { $InputObject.GetEnumerator() | ForEach-Object { , @($_.Key, $_.Value) } }
    else { $InputObject.PSObject.Properties | ForEach-Object { , @($_.Name, $_.Value) } })
    , @(foreach ($pair in $pairs) { @{ name = [string]$pair[0]; value = (@($pair[1]) | ForEach-Object { ConvertTo-PSUComponentText $_ }) -join ', ' } })
}

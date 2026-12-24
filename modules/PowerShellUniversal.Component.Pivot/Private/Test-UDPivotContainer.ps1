function Test-UDPivotContainer {
    <#
    .SYNOPSIS
        True for what may hold script blocks of an app because Copy-UDPivotContainer can copy it:
        hashtables, [ordered], dictionaries, arrays, lists and [pscustomobject].
    .DESCRIPTION
        Not for a collection made to be shared, such as a ConcurrentDictionary or a synchronized
        hashtable: what a script block writes to a copy would be lost.
    .PARAMETER Value
        A reference to the value: a log of parameters then shows no value.
    .EXAMPLE
        Test-UDPivotContainer -Value ([ref]$settings)
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][ref]$Value)
    $object = $Value.Value
    if ($object -is [System.Management.Automation.PSCustomObject]) { return $true }
    $type = $object.GetType()
    if ($type.IsArray) { return $type.GetArrayRank() -eq 1 }
    $kind = if ($type.IsGenericType) { $type.GetGenericTypeDefinition() } else { $type }
    $kind -in [hashtable], [System.Management.Automation.DefaultParameterDictionary], [System.Collections.Specialized.OrderedDictionary], [System.Collections.ArrayList], [System.Collections.Generic.List`1], [System.Collections.Generic.Dictionary`2]
}

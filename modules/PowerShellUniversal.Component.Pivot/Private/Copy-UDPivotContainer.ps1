function Copy-UDPivotContainer {
    <#
    .SYNOPSIS
        A new hashtable, list, array or object with the same items: the items themselves are not copied.
        Nothing for any other object (Test-UDPivotContainer).
    .PARAMETER Value
        A reference to the value: a log of parameters then shows no value.
    .EXAMPLE
        $copy = Copy-UDPivotContainer -Value ([ref]$settings)
    .OUTPUTS
        System.Object
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][ref]$Value)
    $object = $Value.Value
    if (-not (Test-UDPivotContainer -Value $Value)) { return }
    if ($object -is [System.Management.Automation.PSCustomObject]) { return $object.PSObject.Copy() }
    if ($object -is [System.Collections.Specialized.OrderedDictionary]) {
        $copy = [ordered]@{}
        foreach ($entry in $object.GetEnumerator()) { $copy.Add($entry.Key, $entry.Value) }
        return $copy
    }
    if ($object -is [System.Management.Automation.DefaultParameterDictionary]) { return , [System.Management.Automation.DefaultParameterDictionary]::new($object) }
    if ($object -is [System.ICloneable]) { return , $object.Clone() }
    $type = $object.GetType()
    if ($object -is [System.Collections.IDictionary]) { return $type::new($object, $object.get_Comparer()) }
    , $type::new($object)
}

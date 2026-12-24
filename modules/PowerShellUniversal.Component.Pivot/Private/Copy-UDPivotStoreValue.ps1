function Copy-UDPivotStoreValue {
    <#
    .SYNOPSIS
        A value that holds script blocks (Get-UDPivotNestedBlock), with each block replaced by a copy for
        this call. Everything else in it stays the app's own object.
    .PARAMETER Value
        A reference to the value: a log of parameters then shows no value.
    .PARAMETER Holder
        A reference to the set of the containers that hold a script block; only these are read and copied.
    .PARAMETER Copy
        Makes the copy of one script block.
    .PARAMETER Done
        A reference to the copies made so far for this value, by their original.
    .EXAMPLE
        Copy-UDPivotStoreValue -Value ([ref]$value) -Holder ([ref]$code.Holders) -Copy $copy
    .OUTPUTS
        System.Object
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][ref]$Value,
        [Parameter(Mandatory)][ref]$Holder,
        [Parameter(Mandatory)][scriptblock]$Copy,
        [ref]$Done = [ref][System.Collections.Generic.Dictionary[object, object]]::new([System.Collections.Generic.ReferenceEqualityComparer]::Instance)
    )
    $object = $Value.Value
    if ($object -is [scriptblock]) { return & $Copy $object }
    if (-not $Holder.Value.Contains($object)) { return , $object }
    # a method: an array as the key in [ ] would be several keys
    if ($Done.Value.ContainsKey($object)) { return , $Done.Value.get_Item($object) }
    $container = Copy-UDPivotContainer -Value $Value
    $Done.Value.Add($object, $container)
    $holds = { param([ref]$Item) $Item.Value -is [scriptblock] -or $Holder.Value.Contains($Item.Value) }
    $next = @{ Holder = $Holder; Copy = $Copy; Done = $Done }
    if ($object -is [System.Management.Automation.PSCustomObject]) {
        foreach ($property in $container.PSObject.Properties) {
            $item = $property.Value
            if (& $holds ([ref]$item)) { $property.Value = Copy-UDPivotStoreValue -Value ([ref]$item) @next }
        }
    }
    elseif ($object -is [System.Collections.IDictionary]) {
        foreach ($entry in $object.GetEnumerator()) {
            $item = $entry.Value
            if (& $holds ([ref]$item)) { $container.set_Item([object]$entry.Key, (Copy-UDPivotStoreValue -Value ([ref]$item) @next)) }
        }
    }
    else {
        for ($i = 0; $i -lt $object.Count; $i++) {
            $item = $object[$i]
            if (& $holds ([ref]$item)) { $container[$i] = Copy-UDPivotStoreValue -Value ([ref]$item) @next }
        }
    }
    , $container
}

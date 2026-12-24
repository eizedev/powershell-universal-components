function Test-UDPivotSharedTarget {
    <#
    .SYNOPSIS
        True when a script block that writes into this object of the app changes what all calls share, and
        the object is not made for it: a hashtable, array, list, [pscustomobject], a property of any other object.
    .DESCRIPTION
        A ConcurrentDictionary and its like, and a synchronized hashtable, are made for it. A method of a
        .NET object counts only where it is a collection or a StringBuilder: a client or a cache may be shared.
    .PARAMETER Value
        A reference to the variable's value: a log of parameters then shows no value.
    .PARAMETER IsCall
        A method changes it, not an assignment.
    .EXAMPLE
        Test-UDPivotSharedTarget -Value ([ref]$settings)   # $settings.user = 1
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][ref]$Value, [switch]$IsCall)
    $object = $Value.Value
    if ($null -eq $object -or $object -is [string] -or $object -is [valuetype]) { return $false }
    $type = $object.GetType()
    # Add of an immutable collection returns another one, that of its builder does not
    if ($type.Namespace -in 'System.Collections.Concurrent', 'System.Collections.Frozen' -or ($type.Namespace -eq 'System.Collections.Immutable' -and $type.Name -ne 'Builder')) { return $false }
    # not $object.IsSynchronized: a hashtable may have a key of that name
    if ($object -is [System.Collections.ICollection] -and [System.Collections.ICollection].GetProperty('IsSynchronized').GetValue($object)) { return $false }
    if (-not $IsCall) { return $true }
    $isCollection = $object -is [System.Collections.ICollection] -or $type.Namespace -like 'System.Collections*' -or $type.GetInterfaces().Name -contains 'ICollection`1'
    $isCollection -or $object -is [System.Text.StringBuilder] -or $object -is [System.Management.Automation.PSCustomObject]
}

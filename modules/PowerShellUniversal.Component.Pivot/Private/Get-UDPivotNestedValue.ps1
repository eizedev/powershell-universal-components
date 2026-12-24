function Get-UDPivotNestedValue {
    <#
    .SYNOPSIS
        What a value holds and may hold script blocks itself: values of a dictionary, items of a
        collection, properties of an object of the app. Never texts, numbers, dates, or rows of them.
    .PARAMETER Value
        A reference to the value: a log of parameters then shows no value.
    .EXAMPLE
        Get-UDPivotNestedValue -Value ([ref]@{ load = { 1 }; name = 'n' })   # the script block
    .OUTPUTS
        System.Object
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][ref]$Value)
    $object = $Value.Value
    $type = $object.GetType()
    # Newtonsoft's JSON is data, however large
    $isJson = { $args[0].GetType().Namespace -eq 'Newtonsoft.Json.Linq' }
    $isPlain = { $null -eq $item -or $item -is [string] -or ($item -is [valuetype] -and $item -isnot [System.Collections.DictionaryEntry] -and -not $item.GetType().IsGenericType) }
    if ($object -is [type] -or (& $isJson $object) -or ($type.IsArray -and $type.GetElementType().IsPrimitive)) { return }
    $held = [System.Collections.Generic.List[object]]::new()
    # GetEnumerator, not .Values, which is an entry of that name when there is one
    if ($object -is [System.Collections.IDictionary]) { foreach ($entry in $object.GetEnumerator()) { $held.Add($entry.Value) } }
    elseif ($object -is [System.Collections.ICollection] -or $type.GetInterfaces().Name -contains 'ICollection`1') { foreach ($item in $object) { $held.Add($item) } }
    elseif ($object -is [System.Runtime.CompilerServices.ITuple]) { for ($i = 0; $i -lt $object.Length; $i++) { $held.Add($object[$i]) } }
    elseif ($object -is [ref] -or $object -is [System.Collections.DictionaryEntry] -or
        ($type.IsGenericType -and $type.GetGenericTypeDefinition() -in [System.Collections.Generic.KeyValuePair`2], [System.Runtime.CompilerServices.StrongBox`1])) { $held.Add($object.Value) }
    # an object of the app, a member added to a .NET object, a property of a class of the app
    $kinds = if (Test-UDPivotAppClass -Type $type) { 'NoteProperty,Property' } else { 'NoteProperty' }
    foreach ($property in $object.PSObject.Members.Match('*', $kinds)) { if ($property.IsInstance -or $property.MemberType -eq 'Property') { $held.Add($property.Value) } }
    foreach ($item in $held) {
        if ((& $isPlain) -or (& $isJson $item)) { continue }
        # data comes as many rows: the one kind of object that is looked through here at once
        if ($item -is [System.Management.Automation.PSCustomObject]) {
            $row = $item
            $isRow = $true
            foreach ($member in $row.PSObject.Members.Match('*', 'NoteProperty,ScriptMethod,ScriptProperty')) {
                $item = $member.Value
                if ($member.MemberType -ne 'NoteProperty' -or -not (& $isPlain)) { $isRow = $false; break }
            }
            if ($isRow) { continue }
            $item = $row
        }
        , $item
    }
}

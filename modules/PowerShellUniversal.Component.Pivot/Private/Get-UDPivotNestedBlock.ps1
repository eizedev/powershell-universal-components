function Get-UDPivotNestedBlock {
    <#
    .SYNOPSIS
        The script blocks in a variable of the app: its value itself, and those in what it holds, at any
        depth (Get-UDPivotNestedValue).
    .DESCRIPTION
        Throws for code no copy can be made of: an object that brings its own (Test-UDPivotAppBound), and
        a script block in something that cannot be copied (Test-UDPivotContainer). So nothing of the app's
        code that this function can see runs uncopied.
    .PARAMETER Variable
        The variable.
    .PARAMETER Holder
        A reference to the set that gets the containers that hold a script block, directly or in what they
        hold: the ones Copy-UDPivotStoreValue copies.
    .EXAMPLE
        Get-UDPivotNestedBlock -Variable (Get-Variable -Name load) -Holder ([ref]$holders)
    .OUTPUTS
        System.Management.Automation.ScriptBlock
    #>
    [CmdletBinding()]
    [OutputType([scriptblock])]
    param([Parameter(Mandatory)][psvariable]$Variable, [Parameter(Mandatory)][ref]$Holder)
    if ($null -eq $Variable.Value) { return }
    # the objects that hold each object read so far; Add and get_Item, as [ ] takes an array for several keys
    $parents = [System.Collections.Generic.Dictionary[object, object]]::new([System.Collections.Generic.ReferenceEqualityComparer]::Instance)
    $open = [System.Collections.Generic.Queue[object]]::new()
    $found = [System.Collections.Generic.Queue[object]]::new()
    $parents.Add($Variable.Value, [System.Collections.Generic.List[object]]::new())
    $open.Enqueue($Variable.Value)
    while ($open.Count) {
        $current = $open.Dequeue()
        if ($current -is [scriptblock]) { $found.Enqueue($current); $current; continue }
        if (Test-UDPivotAppBound -Value ([ref]$current)) {
            throw ('it holds an object with code of its own ({0}), which runs in the app for one caller at a time. Make the object inside the script block (call a function by its name), or mark its class with [NoRunspaceAffinity()].' -f $current.GetType().Name)
        }
        foreach ($item in Get-UDPivotNestedValue -Value ([ref]$current)) {
            if (-not $parents.ContainsKey($item)) {
                $parents.Add($item, [System.Collections.Generic.List[object]]::new())
                $open.Enqueue($item)
            }
            $parents.get_Item($item).Add($current)
        }
        if ($parents.Count -gt $Script:MaxStoreValueObjects) {
            throw ('it holds more than {0:N0} nested objects, too many to look for script blocks. Read the data inside the script block, or name the variable differently when the block means one of its own.' -f $Script:MaxStoreValueObjects)
        }
    }
    # from each script block up to everything that holds it
    while ($found.Count) {
        foreach ($parent in $parents.get_Item($found.Dequeue())) {
            if (-not (Test-UDPivotContainer -Value ([ref]$parent))) {
                throw ('it holds a script block in an object that cannot be copied for a call ({0}). Keep script blocks in variables, hashtables, arrays, lists and [pscustomobject].' -f $parent.GetType().Name)
            }
            if ($Holder.Value.Add($parent)) { $found.Enqueue($parent) }
        }
    }
}

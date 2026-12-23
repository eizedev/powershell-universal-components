function Add-UDPivotStoreVariable {
    <#
    .SYNOPSIS
        Takes the value of a variable of the app that a script block of a store names, and returns the
        script blocks in it, also when the value was taken before.
    .PARAMETER Origin
        The block's origin (Get-UDPivotStoreOrigin), which gets the value.
    .PARAMETER Found
        The variable (Find-UDPivotStoreVariable).
    .PARAMETER Holder
        A reference to the set of what holds script blocks (Get-UDPivotNestedBlock).
    .EXAMPLE
        Add-UDPivotStoreVariable -Origin $origin -Found $found -Holder ([ref]$holders)
    .OUTPUTS
        System.Management.Automation.ScriptBlock
    #>
    [CmdletBinding()]
    [OutputType([scriptblock])]
    param([Parameter(Mandatory)][pscustomobject]$Origin, [Parameter(Mandatory)][pscustomobject]$Found, [Parameter(Mandatory)][ref]$Holder)
    $key = $Found.Key
    if ($Origin.Variables.ContainsKey($key)) {
        # one copy holds one variable of a name. PowerShell gives a new object for a function's variable
        # each time, so the values tell whether it is the same
        if ([object]::Equals($Origin.Variables[$key], $Found.Variable.Value)) { return $Origin.Blocks[$key] }
        throw ('New-UDPivotTemplateStore: the script blocks use two variables named "{0}", one of a function and one of $script:; rename one.' -f $key)
    }
    $Origin.Variables[$key] = $Found.Variable.Value
    try { $Origin.Blocks[$key] = @(Get-UDPivotNestedBlock -Variable $Found.Variable -Holder $Holder) }
    catch { throw ('New-UDPivotTemplateStore: the script blocks use ${0}: {1}' -f $key, $_.Exception.Message) }
    $Origin.Blocks[$key]
}

function Test-UDPivotAppBound {
    <#
    .SYNOPSIS
        True for an object with PowerShell code of its own that runs in the app's runspace, whoever calls
        it: an instance of a class with methods or that class itself, a script block as a delegate, a
        function, a method or a module as an object, or an object with ScriptMethod or ScriptProperty members.
    .DESCRIPTION
        Unlike a script block, such an object cannot be copied for a call (Invoke-UDPivotStoreBlock). A
        class with [NoRunspaceAffinity()] runs where it is called and is no such object.
    .PARAMETER Value
        A reference to the object: a log of parameters then shows no value.
    .EXAMPLE
        if (Test-UDPivotAppBound -Value ([ref]$value)) { throw 'Make it inside the script block.' }
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][ref]$Value)
    $object = $Value.Value
    if ($object -is [psmoduleinfo] -or $object -is [System.Management.Automation.PSMethodInfo] -or $object -is [System.Management.Automation.FunctionInfo] -or $object -is [System.Management.Automation.AliasInfo] -or $object -is [System.Management.Automation.ExternalScriptInfo]) { return $true }
    # a delegate made from a script block belongs to code compiled at run time, one of a .NET method does not
    if ($object -is [delegate]) { return $object.Target -is [System.Runtime.CompilerServices.Closure] }
    # some .NET objects have no PSObject, such as Newtonsoft's JObject
    foreach ($member in $object.PSObject.Members?.Match('*', 'ScriptMethod,ScriptProperty')) { if ($member.IsInstance) { return $true } }
    # a class may inherit its methods from another class of the app
    for ($type = if ($object -is [type]) { $object } else { $object.GetType() }; $type -and (Test-UDPivotAppClass -Type $type); $type = $type.BaseType) {
        if ($type.IsDefined([System.Management.Automation.Language.NoRunspaceAffinityAttribute], $false)) { continue }
        if ($type.GetMethods([System.Reflection.BindingFlags]'Public, NonPublic, Instance, Static, DeclaredOnly').Where({ -not $_.IsSpecialName }).Count) { return $true }
    }
    $false
}

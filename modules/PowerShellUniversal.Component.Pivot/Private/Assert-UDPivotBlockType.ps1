function Assert-UDPivotBlockType {
    <#
    .SYNOPSIS
        Throws when a script block uses a class of the app in a way that runs its code in the app: a static
        method, the class as a value, or a static property with a script block or such an object in it. Returns the static
        properties it changes, which all calls share.
    .PARAMETER SessionState
        The session state the app's code runs in.
    .PARAMETER Block
        The script block.
    .EXAMPLE
        Assert-UDPivotBlockType -SessionState $PSCmdlet.SessionState -Block $Get
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState, [Parameter(Mandatory)][scriptblock]$Block)
    foreach ($use in Resolve-UDPivotBlockType -SessionState $SessionState -Block $Block) {
        $type = $use.Type
        if (-not (Test-UDPivotAppClass -Type $type)) { continue }
        # [Type]::new() makes the object where the block runs
        if ($use.IsNew) { continue }
        $property = if ($use.Member -and -not $use.IsCall) { $type.GetProperty($use.Member, [System.Reflection.BindingFlags]'Public, NonPublic, Static, FlattenHierarchy, IgnoreCase') }
        if (-not $property) {
            if (Test-UDPivotAppBound -Value ([ref]$type)) { throw ('New-UDPivotTemplateStore: the script blocks call a static method of the class {0}, or use the class as a value; it runs in the app for one caller at a time. Mark the class with [NoRunspaceAffinity()].' -f $type.Name) }
            continue
        }
        $name = '[{0}]::{1}' -f $type.Name, $property.Name
        $holder = [System.Collections.Generic.HashSet[object]]::new([System.Collections.Generic.ReferenceEqualityComparer]::Instance)
        $change = $use.Change
        if ($change.Kind -eq 'Set' -or ($change.Kind -eq 'Item' -and (Test-UDPivotSharedTarget -Value ([ref]$property.GetValue($null)) -IsCall:$change.IsCall))) { $name }
        try { $blocks = @(Get-UDPivotNestedBlock -Variable ([psvariable]::new('property', $property.GetValue($null))) -Holder ([ref]$holder)) }
        catch { throw ('New-UDPivotTemplateStore: the script blocks use {0}: {1}' -f $name, $_.Exception.Message) }
        if ($blocks.Count) { throw ('New-UDPivotTemplateStore: the script blocks use {0}, which holds a script block of the app. Keep script blocks in variables.' -f $name) }
    }
}

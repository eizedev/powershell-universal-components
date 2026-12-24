function Test-UDPivotSetByCaller {
    <#
    .SYNOPSIS
        True when a script block sets a variable of this name itself, or every one that may call it does.
    .PARAMETER Block
        The script block that reads the variable.
    .PARAMETER Name
        The variable's name.
    .PARAMETER Root
        The store's own script blocks, which nobody but the module calls.
    .PARAMETER Local
        The names each script block sets, by script block.
    .PARAMETER Caller
        The script blocks that use a script block, by that one.
    .EXAMPLE
        Test-UDPivotSetByCaller -Block $block -Name user -Root $Get, $Save -Local $local -Caller $callers
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory)][scriptblock]$Block, [Parameter(Mandatory)][string]$Name, [Parameter(Mandatory)][scriptblock[]]$Root, [Parameter(Mandatory)][object]$Local, [Parameter(Mandatory)][object]$Caller)
    $seen = [System.Collections.Generic.HashSet[object]]::new([System.Collections.Generic.ReferenceEqualityComparer]::Instance)
    $open = [System.Collections.Generic.Queue[object]]::new()
    $open.Enqueue($Block)
    while ($open.Count) {
        $current = $open.Dequeue()
        if (-not $seen.Add($current) -or ($Local.ContainsKey($current) -and $Local.get_Item($current).Contains($Name))) { continue }
        foreach ($start in $Root) { if ([object]::ReferenceEquals($start, $current)) { return $false } }
        foreach ($outer in $Caller.get_Item($current)) { $open.Enqueue($outer) }
    }
    $true
}

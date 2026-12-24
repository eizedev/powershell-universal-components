function Get-UDPivotStoreCode {
    <#
    .SYNOPSIS
        What the script blocks of a custom template store run with: their code, and the variables,
        functions and aliases of the app they use, taken when the store is made.
    .DESCRIPTION
        A script block belongs to the runspace it was written in, and PSU runs each page and event in a
        runspace of its own. So Invoke-UDPivotStoreBlock never runs the blocks themselves: it runs a copy per
        call, with the values this function takes.

        Blocks are grouped by origin, the session state their names are looked up in: the app script (or
        the module the app comes from), and one per closure (GetNewClosure). A block found in a variable or
        in what it holds, and each function, is followed the same way.

        Throws for what a copy would run differently from the app without a word: see the messages.
    .PARAMETER Block
        The store's script blocks by name (Get, Save, Delete, Publish).
    .PARAMETER SessionState
        The session state of the caller of New-UDPivotTemplateStore ($PSCmdlet.SessionState).
    .EXAMPLE
        $code = Get-UDPivotStoreCode -Block @{ Get = $Get; Save = $Save; Delete = $Delete } -SessionState $PSCmdlet.SessionState
    .OUTPUTS
        PSCustomObject with Block, Origins (each with Module, Variables, Functions, Aliases and
        Blocks, the script blocks in each variable), Holders (what
        holds script blocks, Get-UDPivotNestedBlock), Assigned (app variables the blocks change for their
        call only) and Empty (names of variables the app does not have, which the blocks get as $null),
        Shared (tables, lists and objects of the app the blocks write to), Globals (names the blocks set in
        the global scope), Missing (commands not found) and Unread (classes whose code stands in another file).
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][hashtable]$Block, [Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState)
    $same = [System.Collections.Generic.ReferenceEqualityComparer]::Instance
    $anyCase = [System.StringComparer]::OrdinalIgnoreCase
    $code = [pscustomobject]@{
        Block    = $Block
        Origins  = [System.Collections.Generic.List[object]]::new()
        Holders  = [System.Collections.Generic.HashSet[object]]::new($same)
        Assigned = [System.Collections.Generic.SortedSet[string]]::new($anyCase)
        Empty    = [System.Collections.Generic.SortedSet[string]]::new($anyCase)
        Shared   = [System.Collections.Generic.SortedSet[string]]::new($anyCase)
        Missing  = [System.Collections.Generic.SortedSet[string]]::new($anyCase)
        Unread   = [System.Collections.Generic.SortedSet[string]]::new($anyCase)
        Globals  = [System.Collections.Generic.HashSet[string]]::new($anyCase)
    }
    # what the script blocks of the app script see, also when a function of a module makes the store
    $app, $caller = if ($SessionState.Module) { [psmoduleinfo]::new($true).SessionState, (Get-UDPivotCallerVariable) } else { $SessionState, $null }
    # the names each block sets itself, and the blocks that may call it: their variables reach it too
    $local = [System.Collections.Generic.Dictionary[object, object]]::new($same)
    $callers = [System.Collections.Generic.Dictionary[object, object]]::new($same)
    $loads = $false
    $calls = [System.Collections.Generic.HashSet[string]]::new($anyCase)
    $defined = [System.Collections.Generic.HashSet[string]]::new($anyCase)
    $follow = {
        param($Inner)
        if (-not $callers.ContainsKey($Inner)) { $callers.Add($Inner, [System.Collections.Generic.List[object]]::new()) }
        $callers.get_Item($Inner).Add($current)
        $open.Enqueue($Inner)
    }
    $seen = [System.Collections.Generic.HashSet[object]]::new($same)
    $open = [System.Collections.Generic.Queue[scriptblock]]::new()
    foreach ($b in $Block.Values) { $open.Enqueue($b) }
    # variables that are not the app's: whether that matters shows when all code is read
    $notOfApp = while ($open.Count) {
        $current = $open.Dequeue()
        if (-not $seen.Add($current)) { continue }
        $origin = Get-UDPivotStoreOrigin -Origins $code.Origins -Block $current
        if (-not $origin) {
            $origin = [pscustomobject]@{ Module = $current.Module; Variables = @{}; Functions = @{}; Aliases = @{}; Blocks = @{} }
            $code.Origins.Add($origin)
        }
        $names = @{ SessionState = if ($current.Module) { $current.Module.SessionState } else { $app } }
        foreach ($name in Assert-UDPivotBlockType @names -Block $current) { [void]$code.Shared.Add($name) }
        foreach ($name in Get-UDPivotUnreadClass -Block $current) { [void]$code.Unread.Add($name) }
        $use = Get-UDPivotBlockName -Block $current
        $local.Add($current, $use.Local)
        $code.Globals.UnionWith($use.Globals)
        foreach ($b in Add-UDPivotStoreCommand @names -Origin $origin -Name $use.Commands) { & $follow $b }
        $calls.UnionWith($use.Commands)
        if ($use.Loads) { $loads = $true }
        $defined.UnionWith($use.Defined)
        foreach ($path in $use.Variables) {
            $found = Find-UDPivotStoreVariable @names -Caller $(if (-not $current.Module) { $caller }) -Path $path
            if (-not $found) { continue }
            if ($found.IsOfReader -or -not $found.Variable) { [pscustomobject]@{ Origin = $origin; Found = $found; Block = $current }; continue }
            $inner = @(Add-UDPivotStoreVariable -Origin $origin -Found $found -Holder ([ref]$code.Holders))
            foreach ($b in $inner) { & $follow $b }
            # a table with script blocks is copied for a call, so a change of it is lost as well
            if ($path -in $use.Assigned -or ($path -in $use.Changed -and $code.Holders.Contains($found.Variable.Value))) { [void]$code.Assigned.Add($path) }
            else { foreach ($write in $use.Written) { if ($write.Name -eq $path -and (Test-UDPivotSharedTarget -Value ([ref]$found.Variable.Value) -IsCall:$write.IsCall)) { [void]$code.Shared.Add("`$$path") } } }
        }
    }
    $known = @($defined) + @(foreach ($origin in $code.Origins) { $origin.Functions.get_Keys(); $origin.Aliases.get_Keys() }) -replace '^global:'
    if (-not $loads) { $code.Missing.UnionWith([string[]]@(Get-UDPivotMissingCommand -Name @($calls) -Known $known)) }
    foreach ($read in $notOfApp) {
        $key = $read.Found.Key
        $name = $key -replace '^global:'
        # a name the code sets itself, here or in a block that calls this one, is not the reader's
        if (-not (Test-UDPivotSetByCaller -Block $read.Block -Name $name -Root $Block.Values -Local $local -Caller $callers)) {
            if ($read.Found.IsOfReader) { throw ('New-UDPivotTemplateStore: the script blocks use ${0}, which PowerShell Universal sets for each reader: it would stay that of the reader whose page makes the store. For the reader of the call use $Request.User; give a variable of your own another name.' -f $name) }
            # $script:name of a module's function and its $name are one name with two places
            if ($null -eq $read.Origin.Variables[$key]) { [void]$code.Empty.Add($name) }
        }
        if (-not $read.Origin.Variables.ContainsKey($key)) { $read.Origin.Variables[$key] = $null }
    }
    $code
}

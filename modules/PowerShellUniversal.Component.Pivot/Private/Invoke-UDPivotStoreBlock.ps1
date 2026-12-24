function Invoke-UDPivotStoreBlock {
    <#
    .SYNOPSIS
        Runs one script block of a custom template store: a copy for this call, with the app's variables
        and functions the store took when it was made (Get-UDPivotStoreCode).
    .DESCRIPTION
        Each origin of the store's code gets a module of its own for the call. The copy sees that module and
        the runspace's global names, never this module's private functions and variables. What it sets is gone
        after the call, also global variables. An error reaches the caller as the block threw it.
    .PARAMETER Store
        A store of New-UDPivotTemplateStore.
    .PARAMETER Name
        Get, Save, Delete or Publish.
    .PARAMETER Request
        The block's argument.
    .EXAMPLE
        Invoke-UDPivotStoreBlock -Store $store -Name Get -Request ([pscustomobject]$context.Request)
    .OUTPUTS
        What the block returns.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Store, [Parameter(Mandatory)][ValidateSet('Get', 'Save', 'Delete', 'Publish')][string]$Name, [Parameter(Mandatory)][pscustomobject]$Request)
    $code = Get-UDPivotStoredCode -Store $Store
    # get_Keys() below, not .Keys, which is an entry of that name when the app has a $keys
    # a module per origin, linked to the runspace's global scope
    $modules = @(foreach ($origin in $code.Origins) { [psmoduleinfo]::new($true) })
    $copy = {
        param($Block)
        $index = [array]::IndexOf($code.Origins, (Get-UDPivotStoreOrigin -Origins $code.Origins -Block $Block))
        if ($index -lt 0) { throw 'A script block was added to a table of the app after New-UDPivotTemplateStore. Add it before.' }
        $modules[$index].NewBoundScriptBlock($Block)
    }
    $variables = $ExecutionContext.SessionState.PSVariable
    $globals = @($code.Globals) + @(foreach ($origin in $code.Origins) { @($origin.Variables.get_Keys()) -like 'global:*' -replace '^global:' })
    # global:Get-Name in a block looks in the runspace's global scope
    $names = @(foreach ($origin in $code.Origins) { @($origin.Functions.get_Keys()) -like 'global:*' -replace '^global:' })
    $functions = Use-UDPivotGlobalFunction -Name $names
    $before = Get-UDPivotGlobalVariable -Name $globals
    try {
        for ($i = 0; $i -lt $modules.Count; $i++) {
            $origin = $code.Origins[$i]
            # methods, not Set-Variable: a server that logs the parameters of cmdlets would log the values
            foreach ($key in $origin.Variables.get_Keys()) {
                $value = $origin.Variables[$key]
                if ($value -is [scriptblock] -or $code.Holders.Contains($value)) { $value = Copy-UDPivotStoreValue -Value ([ref]$value) -Holder ([ref]$code.Holders) -Copy $copy }
                if ($key -notlike 'global:*') { $modules[$i].SessionState.PSVariable.Set($key, $value); continue }
                $variables.Set($key, $value)
            }
            $define = $modules[$i].NewBoundScriptBlock({ $ExecutionContext.InvokeProvider.Item.Set($args[0], $args[1]) })
            foreach ($key in $origin.Functions.get_Keys()) { $null = & $define "function:$(if ($key -notlike 'global:*') { 'script:' })$key" (& $copy $origin.Functions[$key]) }
            $alias = $modules[$i].NewBoundScriptBlock({ Set-Alias -Name $args[0] -Value $args[1] -Scope Script })
            foreach ($key in $origin.Aliases.get_Keys()) { & $alias ($key -replace '^global:') ($origin.Aliases[$key] -replace '^(script|local|private):') }
        }
        & (& $copy $code.Block[$Name]) $Request
    }
    finally {
        Restore-UDPivotGlobalVariable -Name $globals -Before $before
        Use-UDPivotGlobalFunction -Name $names -Before $functions
    }
}

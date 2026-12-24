function Get-UDPivotBlockName {
    <#
    .SYNOPSIS
        The names a script block uses, read from its code without running it: variables (also splatted,
        in texts and after $using:) except its own (Get-UDPivotLocalName), commands, and the variables it
        changes. The classes it names count as its code (Get-UDPivotBlockCode).
    .PARAMETER Block
        The script block, also that of a function.
    .EXAMPLE
        (Get-UDPivotBlockName -Block { & $run -Name $script:name }).Variables   # run, script:name
    .OUTPUTS
        PSCustomObject with Variables, Commands, Assigned (set in $script: or $global:), Local (set in a
        scope of the code), Changed (an item or a property is set), Written (the same as Name and IsCall, true when a method does it), Loads (true when it imports a module or runs a file in its scope) and Globals (set or removed in the global
        scope, also by Set-Variable and its like) and Defined (functions of its own); the others are lists of texts.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][scriptblock]$Block)
    $use = @{ Written = [System.Collections.Generic.List[object]]::new(); Loads = $false }
    foreach ($kind in 'Variables', 'Commands', 'Assigned', 'Local', 'Changed', 'Globals', 'Defined') { $use[$kind] = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase) }
    # preferences act without being named: an app's $ErrorActionPreference = 'Stop' decides whether a
    # failed save is reported
    foreach ($name in $Script:StorePreferenceVariables) { [void]$use.Variables.Add($name) }
    foreach ($ast in Get-UDPivotBlockCode -Block $Block) {
        $read = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
        foreach ($node in $ast.FindAll({ $true }, $true)) {
            if ($node -is [System.Management.Automation.Language.CommandAst]) {
                $name = $node.GetCommandName()
                if ($name) { [void]$use.Commands.Add($name) }
                if ($node.InvocationOperator -eq 'Dot' -or $name -match '(^|\\)(Import-Module|ipmo)$') { $use.Loads = $true }
                # aliases and functions made by a command
                if ($name -in 'Set-Alias', 'New-Alias', 'sal', 'nal') { foreach ($text in $node.CommandElements.Value) { if ($text) { [void]$use.Defined.Add($text) } } }
                foreach ($text in @($node.CommandElements.Value) -match '^function:') {
                    $made = $text -replace '^function:[\\/]?((global|script|local|private):)?'
                    if ($made) { [void]$use.Defined.Add($made) }
                }
                foreach ($global in Get-UDPivotGlobalName -Command $node) { [void]$use.Globals.Add($global) }
            }
            elseif ($node -is [System.Management.Automation.Language.FunctionDefinitionAst]) { [void]$use.Defined.Add(($node.Name -replace '^(global|script|local|private):')) }
            elseif ($node -is [System.Management.Automation.Language.VariableExpressionAst]) {
                $path = $node.VariablePath
                # $Secret:, $env:, $Cache: are drives: they are read where the block runs
                if ($path.IsDriveQualified) {
                    if ($path.DriveName -eq 'function') { [void]$use.Commands.Add(($path.UserPath -replace '^function:((global|script|local|private):)?')) }
                    continue
                }
                [void]$read.Add($path.UserPath)
                $change = Get-UDPivotVariableUse -Node $node
                $kind = $change.Kind
                if ($kind -eq 'Item') {
                    [void]$use.Changed.Add($path.UserPath)
                    $use.Written.Add([pscustomobject]@{ Name = $path.UserPath; IsCall = $change.IsCall })
                }
                elseif ($kind -eq 'Set' -and ($path.IsScript -or $path.IsGlobal)) { [void]$use.Assigned.Add($path.UserPath) }
                elseif ($kind -eq 'Set') { [void]$use.Local.Add($path.UserPath) }
                if ($kind -eq 'Set' -and $path.IsGlobal -and ($path.UserPath -replace '^global:') -notin $Script:StoreOwnVariables) { [void]$use.Globals.Add(($path.UserPath -replace '^global:')) }
            }
        }
        foreach ($name in Get-UDPivotLocalName -Ast $ast) { [void]$read.Remove($name) }
        $use.Variables.UnionWith($read)
    }
    [pscustomobject]$use
}

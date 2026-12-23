function Find-UDPivotStoreVariable {
    <#
    .SYNOPSIS
        The app's variable behind a name in a store's script block, and the name it gets in the copy.
    .DESCRIPTION
        A copy finds the app's variables in the $script: scope of a module of its own, whether its code
        writes $name or $script:name, and $global: variables in the global scope.
    .PARAMETER SessionState
        Where the block's names are looked up.
    .PARAMETER Caller
        For a block of the app that a module's function got, where SessionState shows the app's global
        scope only: the variables of the functions the block was made in (Get-UDPivotCallerVariable).
    .PARAMETER Path
        The name as the code writes it: name, script:name or global:name.
    .EXAMPLE
        $found = Find-UDPivotStoreVariable -SessionState $PSCmdlet.SessionState -Path 'connectionString'
    .OUTPUTS
        PSCustomObject with Key, Variable (nothing when the app has none) and IsOfReader (PSU's variable for
        the reader of the page that makes the store). Nothing for a variable PowerShell sets itself, and
        for one that does not exist, unless it may be one of a reader or one -Caller cannot show.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState, [AllowNull()][hashtable]$Caller, [Parameter(Mandatory)][string]$Path)
    $scope, $name = if ($Path -match '^(script|global|local|private|variable):(.+)$') { $Matches[1].ToLowerInvariant(), $Matches[2] } else { '', $Path }
    # $local: and $private: never reach the app's variables from inside a block
    if ($scope -in 'local', 'private' -or $name -in $Script:StoreOwnVariables) { return }
    $variables = $SessionState.PSVariable
    $variable = if ($Caller -and $scope -eq 'script') { $variables.Get("global:$name") }
    elseif ($Caller -and -not $scope -and $Caller.ContainsKey($name)) { $Caller[$name] }
    else { $variables.Get($Path) }
    $mayBeOfReader = $name -in $Script:StoreReaderVariables
    $mayBeMissed = $Caller -and $name -notin $Script:StorePreferenceVariables
    if (-not $variable -and -not $mayBeOfReader -and -not $mayBeMissed) { return }
    # PSU sets the reader's variables in the global scope, $PageId with them, but not while the app starts
    $isOfReader = $mayBeOfReader -and $variables.Get('global:PageId') -and (-not $variable -or [object]::ReferenceEquals($variable, $variables.Get("global:$name")))
    [pscustomobject]@{ Key = if ($scope -eq 'global') { "global:$name" } else { $name }; Variable = $variable; IsOfReader = $isOfReader }
}

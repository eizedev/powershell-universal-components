function Get-UDPivotLoadingIndicator {
    <#
    .SYNOPSIS
        The PSU components of New-UDPivotReport -LoadingIndicator, for the report to render in its
        skeleton's place.
    .DESCRIPTION
        Runs the app's script block here, where the app called the report. A PSU component is what a
        New-UD* command returns: a hashtable or object with a type. Anything else is left out with a
        warning, as the report could not draw it. An empty block gives an empty list: no indicator.
    .PARAMETER ScriptBlock
        The script block of -LoadingIndicator.
    .EXAMPLE
        $props['loadingIndicator'] = Get-UDPivotLoadingIndicator -ScriptBlock { New-UDProgress -Circular }
    .OUTPUTS
        System.Object[]: the components, an empty list for none.
    #>
    [CmdletBinding()]
    [OutputType([object[]])]
    param([Parameter(Mandatory)][scriptblock]$ScriptBlock)
    $components = foreach ($item in @(& $ScriptBlock)) {
        $type = if ($item -is [System.Collections.IDictionary]) { $item['type'] } elseif ($null -ne $item) { $item.PSObject.Properties['type'].Value }
        if ($type -is [string] -and $type) { $item }
        else { Write-Warning ('New-UDPivotReport -LoadingIndicator: left out {0}, which is no PSU component (the result of a New-UD* command).' -f $(if ($null -eq $item) { 'an empty value' } else { 'a ' + $item.GetType().Name })) }
    }
    , @($components)
}

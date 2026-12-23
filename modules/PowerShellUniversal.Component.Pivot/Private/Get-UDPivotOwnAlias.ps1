function Get-UDPivotOwnAlias {
    <#
    .SYNOPSIS
        PowerShell's own aliases: a table of what each stands for, read once.
    .EXAMPLE
        (Get-UDPivotOwnAlias)['where']   # Where-Object
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param()
    if (-not $Script:StoreOwnAliases) {
        $aliases = @{}
        foreach ($entry in [initialsessionstate]::CreateDefault2().Commands) { if ($entry -is [System.Management.Automation.Runspaces.SessionStateAliasEntry]) { $aliases[$entry.Name] = $entry.Definition } }
        $Script:StoreOwnAliases = $aliases
    }
    $Script:StoreOwnAliases
}

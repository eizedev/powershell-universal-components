function Get-UDCommandPageRole {
    <#
    .SYNOPSIS
        Who may see a page. A misspelled role would show it to everyone, so such a page gets a role that nobody has.
    .PARAMETER Page
        What the page has: a Name and a Value each, without the empty ones. New-UDPage returns an empty Roles beside Role.
    .EXAMPLE
        Get-UDCommandPageRole -Page @{ Name = 'Role'; Value = 'Operator' }
    .OUTPUTS
        System.Collections.Hashtable with Role and, when it is misspelled, Wrong.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Page)
    $like = @($Page | Where-Object { $_.Name.Trim() -like 'Rol*' -and $_.Name.Trim() -notlike 'Rollout*' })
    $right = @($like | Where-Object { $_.Name -eq 'Role' })
    if (-not $like.Count) { return @{} }
    if ($right.Count -eq 1) { return @{ Role = @($right[0].Value | Where-Object { $_ }) } }
    # nobody has this role
    @{ Role = [guid]::NewGuid().ToString(); Wrong = $like.Name -join ', ' }
}

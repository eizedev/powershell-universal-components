function Clear-UDPivotStoredCopy {
    <#
    .SYNOPSIS
        Removes the stored files of a view's name, except -Keep and files another view claims.
    .DESCRIPTION
        Removes the views of a name (Delete) or a copy of one stored twice (after a save). A failed
        delete is a warning; with -Strict (Delete) it is an error the reader sees.
    .PARAMETER Context
        The result of New-UDPivotStoreContext.
    .PARAMETER Found
        The views to take out (Select-UDPivotNamedView).
    .PARAMETER All
        Every stored view of the scope (Get-UDPivotStoredView).
    .PARAMETER Name
        The views' name, for the warning.
    .PARAMETER Keep
        A file name to leave: the one a save just wrote.
    .PARAMETER Strict
        Throw when a view could not be deleted.
    .EXAMPLE
        Clear-UDPivotStoredCopy -Context $context -Found $found -All $all -Name 'Sales' -Keep 'sales.pivotkit.json'
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][pscustomobject]$Context,
        [AllowEmptyCollection()][object[]]$Found,
        [AllowEmptyCollection()][object[]]$All,
        [Parameter(Mandatory)][string]$Name,
        [AllowEmptyString()][string]$Keep,
        [switch]$Strict
    )
    $claimed = @($All | Where-Object { $Found -notcontains $_ } | ForEach-Object { $_.File })
    # two entries can share one File: a store without FileName gives each the file a save of its name uses
    $done = @{}
    foreach ($file in @($Found | ForEach-Object { $_.File })) {
        if ($file -eq $Keep -or $claimed -contains $file -or $done.ContainsKey($file)) { continue }
        try { Remove-UDPivotStoredFile -Context $Context -FileName $file; $done[$file] = $true }
        catch {
            if ($Strict) { throw }
            Write-Warning ('Pivot template store: "{0}" could not be removed from one place: {1}' -f $Name, $_.Exception.Message)
        }
    }
}

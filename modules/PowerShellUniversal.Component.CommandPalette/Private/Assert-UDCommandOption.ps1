function Assert-UDCommandOption {
    <#
    .SYNOPSIS
        Refuses values in -Options that the module sets itself.
    .PARAMETER Options
        The hashtable in kbar's own names.
    .EXAMPLE
        Assert-UDCommandOption -Options @{ disableDocumentLock = $true }
    .OUTPUTS
        None
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([AllowNull()][hashtable]$Options)
    $own = @{ toggleShortcut = 'use -Shortcut or -NoShortcut'; callbacks = 'PowerShell cannot send functions'; enableHistory = 'an action cannot be undone' }
    foreach ($name in @($Options.PSBase.Keys)) {
        if ($own.ContainsKey([string]$name)) { throw [System.ArgumentException]::new(('New-UDCommandPalette: "{0}" in -Options is not possible: {1}.' -f $name, $own[[string]$name])) }
    }
}

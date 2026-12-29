function Assert-UDBarcodeOption {
    <#
    .SYNOPSIS
        Refuses values in -Options that the module sets itself.
    .PARAMETER Options
        The hashtable in the library's own names.
    .EXAMPLE
        Assert-UDBarcodeOption -Options @{ lineStyle = 'dashed' }
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([AllowNull()][System.Collections.IDictionary]$Options)

    # the library's names for what a parameter of New-UDBarcode sets
    $own = @{ data = '-Data' }
    foreach ($name in @($Options.Keys)) {
        if ($own.ContainsKey([string]$name)) { throw ('New-UDBarcode: use {0} instead of "{1}" in -Options.' -f $own[[string]$name], $name) }
    }
}

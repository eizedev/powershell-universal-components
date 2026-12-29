function Assert-UDBarcodeOption {
    <#
    .SYNOPSIS
        Refuses values in -Options that the module sets itself.
    .PARAMETER Options
        The hashtable in bwip-js's own names.
    .PARAMETER Type
        The type of the code: eclevel has a parameter only for the QR codes.
    .EXAMPLE
        Assert-UDBarcodeOption -Options @{ height = 15 } -Type 'Code128'
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    [OutputType([void])]
    param([AllowNull()][System.Collections.IDictionary]$Options, [Parameter(Mandatory)][string]$Type)

    # bwip-js's names for what a parameter of New-UDBarcode sets (keys of a hashtable ignore the case)
    $own = @{ bcid = '-Type'; text = '-Value'; includetext = '-NoText'; barcolor = '-Color'; backgroundcolor = '-BackgroundColor' }
    foreach ($name in 'scale', 'scaleX', 'scaleY') { $own[$name] = '-Width or the token --psu-barcode-square or --psu-barcode-bar' }
    if ($Type -like '*QRCode') { $own['eclevel'] = '-ErrorCorrection' }
    # they change how -Value is read, so its check would no longer hold
    $reading = 'parse', 'parsefnc', 'raw', 'binarytext', 'dontlint'
    foreach ($name in @($Options.Keys)) {
        if ($own.ContainsKey([string]$name)) { throw [System.ArgumentException]::new(('New-UDBarcode: use {0} instead of "{1}" in -Options.' -f $own[[string]$name], $name), 'Options') }
        if ($name -in $reading) { throw [System.ArgumentException]::new(('New-UDBarcode: "{0}" in -Options is not possible. It changes how -Value is read, and the code could hold another text.' -f $name), 'Options') }
    }
}

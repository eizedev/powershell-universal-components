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
    param([AllowNull()][hashtable]$Options, [Parameter(Mandatory)][string]$Type)

    # bwip-js's names for what a parameter of New-UDBarcode sets (keys of a hashtable ignore the case)
    $own = @{ bcid = '-Type'; text = '-Value'; includetext = '-NoText'; barcolor = '-Color'; backgroundcolor = '-BackgroundColor' }
    foreach ($name in 'scale', 'scaleX', 'scaleY') { $own[$name] = '-Width or the token --psu-barcode-square or --psu-barcode-bar' }
    if ($Type -like '*QRCode') { $own['eclevel'] = '-ErrorCorrection' }
    # they change how -Value is read, so its check would no longer hold
    $reading = 'parse', 'parsefnc', 'raw', 'binarytext', 'dontlint', 'ccc'
    foreach ($name in @($Options.Keys)) {
        if ($own.ContainsKey([string]$name)) { throw [System.ArgumentException]::new(('New-UDBarcode: use {0} instead of "{1}" in -Options.' -f $own[[string]$name], $name)) }
        if ($name -in $reading) { throw [System.ArgumentException]::new(('New-UDBarcode: "{0}" in -Options is not possible. It changes how -Value is read, and the code could hold another text.' -f $name)) }
        if ($name -eq 'includecheck') { throw [System.ArgumentException]::new(('New-UDBarcode: "{0}" in -Options is not possible. It adds a check character that scanners read as part of the text. Write it into -Value.' -f $name)) }
        if ($name -eq 'readerinit') { throw [System.ArgumentException]::new('New-UDBarcode: "readerinit" in -Options is not possible. Scanners would take the content as their own settings.') }
        if ($name -eq 'format' -and $Options[$name] -eq 'rune') { throw [System.ArgumentException]::new('New-UDBarcode: the format "rune" in -Options is not possible. It holds a number from 0 to 255, and scanners read it with leading zeros.') }
    }
}

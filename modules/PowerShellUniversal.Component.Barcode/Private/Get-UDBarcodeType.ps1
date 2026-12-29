function Get-UDBarcodeType {
    <#
    .SYNOPSIS
        Finds a type in the way -Type names it, and refuses one this module does not draw.
    .PARAMETER Command
        The public command, for the message.
    .PARAMETER Type
        What the app author wrote, in any case.
    .EXAMPLE
        Get-UDBarcodeType -Command 'New-UDBarcode' -Type 'ean13'
    .OUTPUTS
        System.String: the type, such as Ean13.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Command, [Parameter(Mandatory)][AllowEmptyString()][string]$Type)

    $known = 'QRCode', 'MicroQRCode', 'DataMatrix', 'Aztec', 'Pdf417', 'Code128', 'Code39', 'Codabar', 'Ean13', 'Ean8', 'UpcA', 'Interleaved2of5', 'Itf14', 'Gs1Code128', 'Gs1DataMatrix', 'Gs1QRCode'
    $found = $known | Where-Object { $_ -eq $Type }
    if (-not $found) {
        # an app may take the type from a reader and show the message as HTML
        $shown = ConvertTo-UDBarcodeMessageText $Type
        throw [System.ArgumentException]::new(('{0}: this module does not draw the type "{1}". Choose one of these: {2}.' -f $Command, $shown, ($known -join ', ')))
    }
    $found
}

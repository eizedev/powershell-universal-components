function Get-UDBarcodeErrorCorrection {
    <#
    .SYNOPSIS
        The error correction a QR code gets, and an error for a combination that is not possible.
    .PARAMETER Command
        The public command, for the message.
    .PARAMETER Type
        The type of the code.
    .PARAMETER ErrorCorrection
        What the app author asked for, or nothing.
    .PARAMETER Logo
        The code has a logo, which covers a part of it.
    .EXAMPLE
        Get-UDBarcodeErrorCorrection -Command 'New-UDBarcode' -Type 'QRCode' -Logo
    .OUTPUTS
        System.String: Low, Medium, Quartile or High, or nothing for a type without a choice.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Command, [Parameter(Mandatory)][string]$Type, [string]$ErrorCorrection, [switch]$Logo)

    $problem = if ($Type -notlike '*QRCode' -and $ErrorCorrection) { '-ErrorCorrection is only for QR codes. For {0}, use -Options with the names of bwip-js' -f $Type }
    elseif ($Type -eq 'MicroQRCode' -and $ErrorCorrection -eq 'High') { 'a Micro QR code has no error correction High. Use Quartile, or the type QRCode' }
    elseif ($Logo -and $Type -notin 'QRCode', 'Gs1QRCode') { '-Logo is only for the types QRCode and Gs1QRCode. Others cannot be read with a covered middle' }
    elseif ($Logo -and $ErrorCorrection -and $ErrorCorrection -ne 'High') { '-Logo needs the error correction High, because it covers a part of the code' }
    if ($problem) { throw [System.ArgumentException]::new("${Command}: $problem.") }

    # as the browser looks it up, however the app wrote it
    if ($ErrorCorrection) { 'Low', 'Medium', 'Quartile', 'High' | Where-Object { $_ -eq $ErrorCorrection } } elseif ($Logo) { 'High' } elseif ($Type -eq 'MicroQRCode') { 'Low' } elseif ($Type -like '*QRCode') { 'Medium' }
}

function Set-UDBarcode {
    <#
    .SYNOPSIS
        Changes the content of a code on the page.
    .DESCRIPTION
        The new content is checked like that of New-UDBarcode. Colours, logo and the other settings stay.
    .PARAMETER Id
        The component's -Id.
    .PARAMETER Value
        The new content.
    .PARAMETER Type
        The type of the code, as New-UDBarcode has it. The content is checked for it, so it has to be right.
        Default: QRCode.
    .PARAMETER ErrorCorrection
        The error correction, when New-UDBarcode was given one, or High when the code has a logo.
    .EXAMPLE
        Set-UDBarcode -Id 'label' -Type Code128 -Value 'INV-0043'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$Value,
        [string]$Type = 'QRCode',
        [ValidateSet('Low', 'Medium', 'Quartile', 'High')][string]$ErrorCorrection
    )
    $Type = Get-UDBarcodeType -Command 'Set-UDBarcode' -Type $Type
    Assert-UDBarcodeValue -Command 'Set-UDBarcode' -Type $Type -Value $Value -ErrorCorrection $ErrorCorrection
    if ($PSCmdlet.ShouldProcess($Id, 'Set the content')) {
        $properties = @{ value = $Value; codeType = $Type }
        if ($ErrorCorrection) { $properties.errorCorrection = $ErrorCorrection }
        Set-UDElement -Id $Id -Properties $properties
    }
}

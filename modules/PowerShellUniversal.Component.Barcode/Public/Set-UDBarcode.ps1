function Set-UDBarcode {
    <#
    .SYNOPSIS
        Changes the content of a code on the page.
    .DESCRIPTION
        The new content is checked like that of New-UDBarcode. Colours, logo and the other settings stay,
        also the -Label and the -ExportFileName of New-UDBarcode: name them again when they belong to the content.
    .PARAMETER Id
        The component's -Id.
    .PARAMETER Type
        The type of the code, as New-UDBarcode has it. The content is checked for it, and another type changes the code.
    .PARAMETER Value
        The new content.
    .PARAMETER ErrorCorrection
        The error correction of a QR code. Without it, the code keeps the one it has, and the content has to fit the
        highest: the page does not tell PowerShell which it is. Name the one of New-UDBarcode for a longer content. A code with a logo
        always has High: leave the parameter out there, or a content can pass that the code cannot hold.
    .PARAMETER Label
        The new name of the code for screen readers. An empty text goes back to the type and the content.
    .PARAMETER ExportFileName
        The new name of the saved file, without its extension. An empty text goes back to barcode.
    .EXAMPLE
        Set-UDBarcode -Id 'label' -Type QRCode -Value 'https://example.com/assets/4712' -ExportFileName 'asset-4712'
    .EXAMPLE
        Set-UDBarcode -Id 'label' -Type Code128 -Value 'INV-0043'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][string]$Type,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Value,
        [ValidateSet('Low', 'Medium', 'Quartile', 'High')][string]$ErrorCorrection,
        [AllowEmptyString()][string]$Label,
        [AllowEmptyString()][string]$ExportFileName
    )
    $Type = Get-UDBarcodeType -Command 'Set-UDBarcode' -Type $Type
    $named = Get-UDBarcodeErrorCorrection -Command 'Set-UDBarcode' -Type $Type -ErrorCorrection $ErrorCorrection
    $level = if ($ErrorCorrection) { $named } elseif ($Type -eq 'MicroQRCode') { 'Quartile' } elseif ($Type -like '*QRCode') { 'High' }
    Assert-UDBarcodeValue -Command 'Set-UDBarcode' -Type $Type -Value $Value -ErrorCorrection $level
    if ($PSCmdlet.ShouldProcess($Id, 'Set the content')) {
        $properties = @{ value = $Value; codeType = $Type }
        if ($ErrorCorrection) { $properties.errorCorrection = $named }
        if ($PSBoundParameters.ContainsKey('Label')) { $properties.label = $Label }
        if ($PSBoundParameters.ContainsKey('ExportFileName')) { $properties.exportFileName = $ExportFileName }
        Set-UDElement -Id $Id -Properties $properties
    }
}

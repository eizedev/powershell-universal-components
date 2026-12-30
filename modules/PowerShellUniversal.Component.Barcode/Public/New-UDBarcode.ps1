function New-UDBarcode {
    <#
    .SYNOPSIS
        Shows a QR code or a barcode.
    .DESCRIPTION
        Without -Type it is a QR code. The code is drawn in the reader's browser, and the content goes to no
        other server.

        A content the type cannot hold, such as an umlaut in Code 128, is refused with an error. Code 39 takes
        $, %, / or + before a letter, such as +V, but many scanners read the two as one other character. Use Code128
        then, or switch that setting of the scanner off.

        Get-UDElement returns id, type and value.
    .PARAMETER Value
        The content, such as a web address or an article number. A GS1 type takes the application identifiers in
        brackets: (01)09521234543213(10)ABC. EAN-13, EAN-8, UPC-A and ITF-14 work out a missing check digit.
    .PARAMETER Type
        QRCode, MicroQRCode, DataMatrix, Aztec, Pdf417, Code128, Code39, Codabar, Ean13, Ean8, UpcA, Interleaved2of5,
        Itf14, Gs1Code128, Gs1DataMatrix or Gs1QRCode. Default: QRCode.
    .PARAMETER ErrorCorrection
        How much of a QR code may be dirty or covered: Low, Medium, Quartile or High. More makes the code larger.
        Default: Medium, with -Logo High. A Micro QR code starts with Low and has no High.
    .PARAMETER Logo
        The address of a picture for the middle of a QR code, or the picture itself as data:image/...
        Only for QRCode and Gs1QRCode, with the error correction High. From a server that is neither the app's own
        nor in -AllowedUrl it does not load: the code shows without it.
    .PARAMETER AllowedUrl
        The web addresses the logo may come from, each with everything below it, besides the app's own server.
    .PARAMETER Color
        The colour of the code, as CSS. Keep it dark: many scanners do not read a light code on a dark field.
    .PARAMETER BackgroundColor
        The colour of the field behind the code, as CSS. Keep it light.
    .PARAMETER NoText
        Leaves out the text under a barcode.
    .PARAMETER Label
        What the code is for, for screen readers. Without it, its type and content.
    .PARAMETER OnClick
        Runs when the reader clicks the code. $EventData has type and value. It comes from the browser:
        treat it like user input.
    .PARAMETER Options
        Options in the names of bwip-js, handed on unchanged, such as @{ height = 15 }. For what has no parameter.
    .PARAMETER Export
        The formats readers can save the code in: Png, Svg. Default: both.
    .PARAMETER NoExport
        Leaves out the button that saves the code as a picture.
    .PARAMETER ExportFileName
        The name of the saved file, without extension. Default: barcode.
    .PARAMETER NoFullscreen
        Leaves out the button for the full screen. Where the browser has none, as Safari on an iPhone, the code fills the browser window.
    .PARAMETER NoCard
        Shows the code without surface, frame and outer spacing.
    .PARAMETER Labels
        Texts to replace, by name: export, exportPng, exportSvg, fullScreen, exitFullScreen, failed, exportFailed.
    .PARAMETER Locale
        Language of the buttons, such as de-DE. Default: the browser's.
    .PARAMETER Id
        The component's id, for Get-UDElement and Set-UDBarcode. Default: a new GUID.
    .PARAMETER Height
        Height of the component as CSS, such as 300px. The code keeps its proportions.
    .PARAMETER Width
        Width as CSS. Default: that of the code, at most the full width.
    .PARAMETER ClassName
        CSS class of the outer element. Tokens set on that class change this one code.
    .PARAMETER Style
        CSS of the outer element, such as @{ '--psu-barcode-square' = '4px' }.
    .EXAMPLE
        New-UDBarcode 'https://example.com/assets/4711'
    .EXAMPLE
        New-UDBarcode -Type Code128 -Value 'INV-0042'
    .EXAMPLE
        New-UDBarcode 'https://example.com' -Logo '/assets/logo.png' -Color '#0b3d91'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Export')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowEmptyString()][string]$Value,
        [ArgumentCompletions('QRCode', 'MicroQRCode', 'DataMatrix', 'Aztec', 'Pdf417', 'Code128', 'Code39', 'Codabar', 'Ean13', 'Ean8', 'UpcA', 'Interleaved2of5', 'Itf14', 'Gs1Code128', 'Gs1DataMatrix', 'Gs1QRCode')]
        [string]$Type = 'QRCode',
        [ValidateSet('Low', 'Medium', 'Quartile', 'High')][string]$ErrorCorrection,
        [ValidateNotNullOrEmpty()][string]$Logo,
        [ValidateScript({ Test-PSUComponentAddress $_ })][string[]]$AllowedUrl,
        [string]$Color,
        [string]$BackgroundColor,
        [switch]$NoText,
        [string]$Label,
        [Endpoint]$OnClick,
        [hashtable]$Options,
        [Parameter(ParameterSetName = 'Export')][ValidateSet('Png', 'Svg')][string[]]$Export = @('Png', 'Svg'),
        [Parameter(Mandatory, ParameterSetName = 'NoExport')][switch]$NoExport,
        [Parameter(ParameterSetName = 'Export')][string]$ExportFileName,
        [switch]$NoFullscreen,
        [switch]$NoCard,
        [hashtable]$Labels,
        [string]$Locale,
        [ValidateNotNullOrEmpty()][string]$Id = [guid]::NewGuid().ToString(),
        [string]$Height,
        [string]$Width,
        [string]$ClassName,
        [hashtable]$Style
    )

    if (-not $Script:AssetId) { throw 'PowerShellUniversal.Component.Barcode: the JavaScript bundle (index.<hash>.bundle.js) was not found next to the module.' }
    $Type = Get-UDBarcodeType -Command 'New-UDBarcode' -Type $Type
    $level = Get-UDBarcodeErrorCorrection -Command 'New-UDBarcode' -Type $Type -ErrorCorrection $ErrorCorrection -Logo:([bool]$Logo)
    Assert-UDBarcodeOption -Options $Options -Type $Type
    Assert-UDBarcodeValue -Command 'New-UDBarcode' -Type $Type -Value $Value -ErrorCorrection $level

    $props = @{
        assetId      = $Script:AssetId
        isPlugin     = $true
        type         = 'ud-barcode'
        id           = $Id
        value        = $Value
        # PSU takes the key type for the component
        codeType     = $Type
        export       = @(if (-not $NoExport) { $Export | ForEach-Object { $_.ToLowerInvariant() } | Select-Object -Unique })
        noText       = [bool]$NoText
        noFullscreen = [bool]$NoFullscreen
        noCard       = [bool]$NoCard
    }
    if ($level) { $props.errorCorrection = $level }
    # only what the app set, so the component's own defaults stay
    foreach ($name in 'Logo', 'AllowedUrl', 'Color', 'BackgroundColor', 'Label', 'Options', 'ExportFileName', 'Labels', 'Locale', 'Height', 'Width', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $props[(ConvertTo-PSUComponentPropName $name)] = $PSBoundParameters[$name] }
    }
    $props + (Register-PSUComponentEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet -Name 'OnClick')
}

function New-UDBarcode {
    <#
    .SYNOPSIS
        QR codes and barcodes for PowerShell Universal apps.
    .DESCRIPTION
        Data goes in as it comes from SQL (DataTable), REST (Invoke-RestMethod) or PowerShell.
        Get-UDElement returns id and selected, the index of the entry the reader clicked last.
    .PARAMETER Data
        The entries: a DataTable, objects, hashtables, or a script block that returns them.
    .PARAMETER OnClick
        Runs when the reader clicks an entry. $EventData has index and row. It comes from the browser:
        treat it like user input.
    .PARAMETER Options
        Options in the library's own names, handed on unchanged. For what has no parameter.
    .PARAMETER NoEnlarge
        Leaves out the button that lets the component fill the window.
    .PARAMETER NoFullscreen
        Leaves out the button for the full screen.
    .PARAMETER NoCard
        Shows the component without surface, frame and outer spacing.
    .PARAMETER Labels
        Texts to replace, by name: name, empty, enlarge, reduce, fullScreen, exitFullScreen.
    .PARAMETER Locale
        Language and formats, such as de-DE. Default: the browser's.
    .PARAMETER Id
        The component's id, for Get-UDElement and Set-UDBarcodeData. Default: a new GUID.
    .PARAMETER Height
        Height as CSS, such as 400px. Default: that of the content.
    .PARAMETER Width
        Width as CSS. Default: the full width.
    .PARAMETER ClassName
        CSS class of the outer element. Tokens set on that class change this one component.
    .PARAMETER Style
        CSS of the outer element, such as @{ '--psu-barcode-radius' = '0' }.
    .EXAMPLE
        New-UDBarcode -Data (Get-Process | Select-Object -First 5 Name, CPU)
    .EXAMPLE
        New-UDBarcode -Data $table -OnClick { Show-UDToast -Message "Entry $($EventData.index)" }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a hashtable for PSU to render; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Position = 0)][AllowNull()][object]$Data,
        [Endpoint]$OnClick,
        [System.Collections.IDictionary]$Options,
        [switch]$NoEnlarge,
        [switch]$NoFullscreen,
        [switch]$NoCard,
        [System.Collections.IDictionary]$Labels,
        [string]$Locale,
        [ValidateNotNullOrEmpty()][string]$Id = [guid]::NewGuid().ToString(),
        [string]$Height,
        [string]$Width,
        [string]$ClassName,
        [hashtable]$Style
    )

    if (-not $Script:AssetId) { throw 'PowerShellUniversal.Component.Barcode: the JavaScript bundle (index.<hash>.bundle.js) was not found next to the module.' }
    Assert-UDBarcodeOption -Options $Options

    $props = @{
        assetId      = $Script:AssetId
        isPlugin     = $true
        type         = 'ud-barcode'
        id           = $Id
        data         = ConvertTo-PSUComponentData -InputObject $Data
        noEnlarge    = [bool]$NoEnlarge
        noFullscreen = [bool]$NoFullscreen
        noCard       = [bool]$NoCard
    }
    # only what the app set, so the component's own defaults stay
    foreach ($name in 'Options', 'Labels', 'Locale', 'Height', 'Width', 'ClassName', 'Style') {
        if ($PSBoundParameters.ContainsKey($name)) { $props[(ConvertTo-PSUComponentPropName $name)] = $PSBoundParameters[$name] }
    }
    $props + (Register-PSUComponentEvent -Bound $PSBoundParameters -Id $Id -Cmdlet $PSCmdlet -Name 'OnClick')
}

<#
    Showcase app for PowerShellUniversal.Component.Barcode: labels for devices, the codes of a delivery, all
    types, and a page to try your own content. All data is invented. It needs no files and no network.

    Use it through the module (an app's content is then: New-UDBarcodeShowcase), or copy this folder
    and let an app's content run this file: & '<folder>/Showcase.ps1'.
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'The page files use them')]
param()

$devices = @(
    [pscustomobject]@{ Name = 'srv-web01'; Kind = 'Server'; Site = 'Berlin'; Serial = 'SRV-WEB01-7Q4K' }
    [pscustomobject]@{ Name = 'srv-db02'; Kind = 'Server'; Site = 'Berlin'; Serial = 'SRV-DB02-1M8X' }
    [pscustomobject]@{ Name = 'sw-core01'; Kind = 'Switch'; Site = 'Paris'; Serial = 'SWC-CORE01-55TZ' }
    [pscustomobject]@{ Name = 'ap-floor3'; Kind = 'Access point'; Site = 'Paris'; Serial = 'APX-FLOOR3-09LD' }
    [pscustomobject]@{ Name = 'prn-hall'; Kind = 'Printer'; Site = 'Oslo'; Serial = 'PRN-HALL-33VB' }
    [pscustomobject]@{ Name = 'nb-field07'; Kind = 'Notebook'; Site = 'Oslo'; Serial = 'NBK-FIELD07-6RHC' }
)

# type, what it is for, and a content
$types = @(
    @{ Type = 'QRCode'; For = 'Links, and all a phone reads'; Value = 'https://example.com/assets/4711' }
    @{ Type = 'MicroQRCode'; For = 'Very little text on very little room'; Value = 'RACK-07' }
    @{ Type = 'DataMatrix'; For = 'Small parts and electronics'; Value = 'PN 8841-B / SN 000127' }
    @{ Type = 'Aztec'; For = 'Tickets'; Value = 'TICKET 7F3A 2027-03-14 SEAT 12C' }
    @{ Type = 'Pdf417'; For = 'Shipping papers and identity cards'; Value = 'Shipment 20270314-88, 3 parcels, Oslo' }
    @{ Type = 'Code128'; For = 'Serial, order and inventory numbers'; Value = 'INV-0042' }
    @{ Type = 'Code39'; For = 'Older scanners and labels'; Value = 'SHELF-12' }
    @{ Type = 'Codabar'; For = 'Libraries and laboratories'; Value = 'A40156B' }
    @{ Type = 'Ean13'; For = 'Articles in shops'; Value = '4006381333931' }
    @{ Type = 'Ean8'; For = 'Small articles in shops'; Value = '96385074' }
    @{ Type = 'UpcA'; For = 'Articles in shops in North America'; Value = '036000291452' }
    @{ Type = 'Interleaved2of5'; For = 'Cartons and warehouses'; Value = '00123456' }
    @{ Type = 'Itf14'; For = 'Cartons of articles'; Value = '15400141288763' }
    @{ Type = 'Gs1Code128'; For = 'Pallets and cartons in trade'; Value = '(01)09521234543213(10)LOT42' }
    @{ Type = 'Gs1DataMatrix'; For = 'Medicine, food and parts with batch and date'; Value = '(01)09521234543213(17)271231(10)LOT42' }
    @{ Type = 'Gs1QRCode'; For = 'The same for phones'; Value = '(01)09521234543213(21)SN000127' }
)

# the picture in the middle of the QR codes; from a file it would be an address, such as '/assets/logo.png'
$logo = 'data:image/svg+xml,' + [uri]::EscapeDataString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#0b3d91"/><path d="M6 7h12v4H6zM6 13h12v4H6z" fill="#fff"/><circle cx="8.5" cy="9" r="1" fill="#0b3d91"/><circle cx="8.5" cy="15" r="1" fill="#0b3d91"/></svg>')

$intro = @{ Variant = 'body1'; Style = @{ margin = '8px 0 24px' } }

New-UDApp -Title 'Barcodes for PowerShell Universal' -Pages @(
    . (Join-Path $PSScriptRoot 'Devices.ps1')
    . (Join-Path $PSScriptRoot 'Warehouse.ps1')
    . (Join-Path $PSScriptRoot 'Types.ps1')
    . (Join-Path $PSScriptRoot 'Try.ps1')
)

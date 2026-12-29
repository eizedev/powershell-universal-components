<#
    Examples of the barcode pages (docs/barcode/), in the format of examples.ps1: Build-Site.ps1 runs each block with
    the real New-UDBarcode.
#>

@(
    #region Barcode
    @{ Section = 'Barcode'; Title = 'How does a phone open the page of a device?'; Text = 'Point the camera of your phone at it. The button below the code saves it as a picture.'; Code = {
            New-UDBarcode 'https://powershell-universal-components.eize.dev/barcode/' -Label 'Opens the documentation of the barcode module'
        }
    }
    @{ Section = 'Barcode'; Title = 'How does a hand scanner read a serial number?'; Text = 'A barcode in Code 128. The text below it is for people.'; Code = {
            New-UDBarcode -Type Code128 -Value 'SRV-WEB01-7Q4K'
        }
    }
    @{ Section = 'Barcode'; Title = 'How does the code fit our brand?'; Text = 'A logo in the middle and a dark colour of your own. The code still reads, because it gets the error correction High.'; Code = {
            $logo = 'data:image/svg+xml,' + [uri]::EscapeDataString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#0b3d91"/><path d="M6 7h12v4H6zM6 13h12v4H6z" fill="#fff"/><circle cx="8.5" cy="9" r="1" fill="#0b3d91"/><circle cx="8.5" cy="15" r="1" fill="#0b3d91"/></svg>')
            New-UDBarcode 'https://example.com/assets/4711' -Logo $logo -Color '#0b3d91' -Label 'Opens asset 4711'
        }
    }
    @{ Section = 'Barcode'; Title = 'What goes on a small part?'; Text = 'A DataMatrix holds the same text on less room than a QR code.'; Code = {
            New-UDBarcode -Type DataMatrix -Value 'PN 8841-B / SN 000127'
        }
    }
    @{ Section = 'Barcode'; Title = 'Which article is it?'; Text = 'An EAN-13 from its first 12 digits. The check digit at the end is worked out.'; Code = {
            New-UDBarcode -Type Ean13 -Value '400638133393'
        }
    }
    @{ Section = 'Barcode'; Title = 'What is in the parcel, and until when is it good?'; Text = 'A GS1 code holds several facts: (01) the article, (17) the expiry date, (10) the batch.'; Code = {
            New-UDBarcode -Type Gs1DataMatrix -Value '(01)09521234543213(17)271231(10)LOT42'
        }
    }
    @{ Section = 'Barcode'; Title = 'What happens on a click?'; Text = 'The script gets the type and the value. Here it would open the ticket.'; Code = {
            New-UDBarcode 'https://example.com/tickets/INC-1042' -Label 'Ticket INC-1042' -OnClick {
                Invoke-UDRedirect -Url $EventData.value -OpenInNewWindow
            }
        }
    }
    @{ Section = 'Barcode'; Title = 'How do I set height and margin of the bars?'; Text = 'What has no parameter goes through -Options, in the names of bwip-js.'; Code = {
            New-UDBarcode -Type Code39 -Value 'SHELF-12' -Options @{ height = 8; textxalign = 'left' }
        }
    }
    @{ Section = 'Barcode'; Title = 'How do I give one code its own look?'; Text = 'The tokens of the table work in -Style for one code, and on a class for several.'; Code = {
            New-UDBarcode 'https://example.com/wifi' -NoFullscreen -Style @{ '--psu-barcode-square' = '4px'; '--psu-barcode-radius' = '16px'; '--psu-barcode-border' = '#0b3d91'; '--psu-barcode-ink' = '#0b3d91' }
        }
    }
    #endregion
)

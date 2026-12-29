# Quick start: a QR code and a barcode, no files or API needed. Deploy as an app's script.
New-UDApp -Title 'Barcode' -Content {
    New-UDStack -Direction 'column' -Spacing 2 -Content {
        New-UDBarcode 'https://example.com/assets/4711' -Label 'Opens asset 4711' -OnClick {
            Show-UDToast -Message "You clicked $($EventData.value)."
        }
        New-UDBarcode -Type Code128 -Value 'INV-0042'
    }
}

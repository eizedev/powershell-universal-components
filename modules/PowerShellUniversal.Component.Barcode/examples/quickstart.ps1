# Quick start: a few entries, no files or API needed. Deploy as an app's script.
New-UDApp -Title 'Barcode' -Content {
    New-UDBarcode -Data @(
        [pscustomobject]@{ Name = 'Berlin'; Servers = 42 }
        [pscustomobject]@{ Name = 'Paris'; Servers = 17 }
    ) -OnClick {
        Show-UDToast -Message "You chose entry $($EventData.index)."
    }
}

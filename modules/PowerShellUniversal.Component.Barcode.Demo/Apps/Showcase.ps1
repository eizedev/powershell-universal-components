# The showcase app: plain PSU around the component, the simple case first.
New-UDApp -Title 'Barcode' -Content {
    New-UDStack -Direction 'column' -Spacing 2 -Content {
        New-UDTypography -Text 'Barcode' -Variant 'h4'
        New-UDBarcode -Data @(
            [pscustomobject]@{ Name = 'Berlin'; Servers = 42 }
            [pscustomobject]@{ Name = 'Paris'; Servers = 17 }
        ) -OnClick {
            Show-UDToast -Message "You chose entry $($EventData.index)."
        }
    }
}

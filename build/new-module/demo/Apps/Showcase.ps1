# The showcase app: plain PSU around the component, the simple case first.
New-UDApp -Title 'Sample' -Content {
    New-UDStack -Direction 'column' -Spacing 2 -Content {
        New-UDTypography -Text 'Sample' -Variant 'h4'
        New-UDSample -Locale en-GB -Data @(
            [pscustomobject]@{ Name = 'Berlin'; Servers = 42 }
            [pscustomobject]@{ Name = 'Paris'; Servers = 17 }
        ) -OnClick {
            Show-UDToast -Message "You chose entry $($EventData.index)."
        }
    }
}

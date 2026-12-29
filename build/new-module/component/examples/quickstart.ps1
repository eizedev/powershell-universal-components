# Quick start: a few entries, no files or API needed. Deploy as an app's script.
New-UDApp -Title 'Sample' -Content {
    New-UDSample -Locale en-GB -Data @(
        [pscustomobject]@{ Name = 'Berlin'; Servers = 42 }
        [pscustomobject]@{ Name = 'Paris'; Servers = 17 }
    ) -OnClick {
        Show-UDToast -Message "You chose entry $($EventData.index)."
    }
}

# Quick start: three pages, an action, the design and a search on the server, no files or API needed. Deploy as an app's script.
$pages = @(
    New-UDPage -Name 'Home' -Url '/home' -DefaultHomePage -Content { New-UDTypography -Text 'Press Ctrl+K, or Cmd+K on a Mac.' }
    New-UDPage -Name 'Reports' -Url '/reports' -Content { New-UDTypography -Text 'Reports' }
    New-UDPage -Name 'Settings' -Url '/settings' -Content { New-UDTypography -Text 'Settings' }
)
New-UDApp -Title 'Command palette' -Pages $pages -HeaderContent {
    New-UDCommandPalette -Id 'palette' -Locale en-GB -Pages $pages -Items {
        New-UDCommandItem -Text 'Say hello' -Section 'Actions' -OnClick { Show-UDToast -Message 'Hello' }
        New-UDCommandItem -Text 'Dark design' -Section 'Design' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant dark }
        New-UDCommandItem -Text 'Light design' -Section 'Design' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant light }
    } -Sources (New-UDCommandSource -Name 'Commands' -Prefix 'cmd' -OnSearch {
            Get-Command -Name "*$([WildcardPattern]::Escape($EventData.Search))*" -CommandType Cmdlet | Select-Object -First $EventData.PageSize | ForEach-Object {
                New-UDCommandItem -Text $_.Name -Description $_.Source -OnClick { Show-UDToast -Message "You chose $($EventData.Name)" }
            }
        })
}

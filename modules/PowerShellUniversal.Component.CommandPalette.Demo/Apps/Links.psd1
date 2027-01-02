# Entries of the command palette as data: each has the parameters of New-UDCommandItem. A script here is code of the
# app, so this file belongs with the app and not with its data.
@{
    Items = @(
        @{ Text = 'Documentation'; Section = 'Help'; Keywords = 'manual', 'handbook'; Href = 'https://powershell-universal-components.eize.dev/'; InHelp = $true }
        @{ Text = 'PowerShell Universal'; Section = 'Help'; Keywords = 'devolutions', 'psu'; Href = 'https://docs.devolutions.net/powershell-universal' }
        @{ Text = 'What time is it on the server?'; Section = 'Help'; Keywords = 'clock', 'date'; OnClick = { Show-UDToast -Message "It is $(Get-Date -Format 'HH:mm:ss') on the server." -Duration 5000 } }
    )
}

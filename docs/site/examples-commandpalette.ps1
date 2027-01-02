<#
    Examples of the command palette pages (docs/commandpalette/), in the format of examples.ps1: Build-Site.ps1 runs
    each block with the real command, and each search once with an empty text. src/commandpalette.js filters what it
    found, after the time the script took.
#>

@(
    #region Command palette
    @{ Section = 'Command palette'; Title = 'How does someone find a page without the menu?'; Text = 'Click Search and type rep, or machines: that is another word for Servers. In an app, Ctrl+K opens the palette too, or Cmd+K on a Mac.'; Code = {
            New-UDCommandPalette -Id 'palette' -Pages @(
                @{ Name = 'Servers'; Url = '/servers'; Keywords = 'machines', 'hosts' }
                @{ Name = 'Reports'; Url = '/reports'; Description = 'Numbers of the month' }
                @{ Name = 'Settings'; Url = '/settings' }
            )
        }
    }
    @{ Section = 'Command palette'; Title = 'How does an action ask before it runs?'; Text = 'Choose Restart the web shop. The arrow key to the right opens Design, the one to the left goes back.'; Code = {
            New-UDCommandPalette -Id 'palette' -Items {
                New-UDCommandItem -Text 'Restart the web shop' -Section 'Actions' -Keywords 'reboot' -ConfirmText 'Restart it now? It is away for two minutes.' -OnClick { Restart-WebShop }
                New-UDCommandItem -Text 'Design' -Section 'Personal' -Items {
                    New-UDCommandItem -Text 'Light' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant light }
                    New-UDCommandItem -Text 'Dark' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant dark }
                }
            }
        }
    }
    @{ Section = 'Command palette'; Title = 'How does one search find servers, people and tickets?'; Text = 'Type web, or a MAC address such as 00:00:5E. The tickets take two seconds, and the others do not wait.'; Code = {
            $servers = @(
                @{ Name = 'srv-web01'; Site = 'Berlin'; Ip = '192.0.2.11'; Mac = '00:00:5E:00:53:11'; Owner = 'Ana Silva' }
                @{ Name = 'srv-web02'; Site = 'Paris'; Ip = '192.0.2.12'; Mac = '00:00:5E:00:53:12'; Owner = 'Tom Weber' }
                @{ Name = 'srv-db01'; Site = 'Berlin'; Ip = '192.0.2.21'; Mac = '00:00:5E:00:53:21'; Owner = 'Tom Weber' }
            )
            New-UDCommandPalette -Id 'palette' -Sources @(
                New-UDCommandSource -Name 'Servers' -Prefix 'srv' -OnSearch {
                    $text = [WildcardPattern]::Escape($EventData.Search)
                    $servers | Where-Object { "$($_.Name) $($_.Ip) $($_.Mac)" -like "*$text*" } | ForEach-Object {
                        New-UDCommandItem -Text $_.Name -Description $_.Site -Href "/servers/$($_.Name)" -Details ([ordered]@{
                                'IP address' = $_.Ip; 'MAC address' = $_.Mac; Owner = $_.Owner
                            })
                    }
                }
                New-UDCommandSource -Name 'People' -Prefix 'who' -OnSearch {
                    'Ana Silva', 'Tom Weber', 'Mia Webb' -like "*$([WildcardPattern]::Escape($EventData.Search))*" | ForEach-Object {
                        New-UDCommandItem -Text $_ -OnClick { Show-UDToast -Message "You chose $($EventData.Name)" }
                    }
                }
                New-UDCommandSource -Name 'Tickets' -Prefix 'tic' -OnSearch {
                    Start-Sleep -Seconds 2
                    'Web shop is slow', 'New screen for Mia Webb' -like "*$([WildcardPattern]::Escape($EventData.Search))*" | ForEach-Object {
                        New-UDCommandItem -Text $_ -Href '/tickets'
                    }
                }
            )
        }
    }
    @{ Section = 'Command palette'; Title = 'How do I give one palette its own look?'; Text = 'A narrower window in the colours of a brand.'; Code = {
            New-UDCommandPalette -Id 'palette' -Width 480 -Style @{
                '--psu-commandpalette-accent' = '#0f766e'; '--psu-commandpalette-radius' = '12px'
            } -Items {
                New-UDCommandItem -Text 'New order' -Description 'Opens the form' -OnClick { Show-UDToast -Message 'New order' }
                New-UDCommandItem -Text 'Help' -Href 'https://docs.devolutions.net/powershell-universal'
            }
        }
    }
    #endregion
)

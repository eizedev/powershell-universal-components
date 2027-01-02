# The command palette of the showcase app. The app's header runs this file with the pages of the app.
param([object[]]$Pages)

# PSU hands a script the variables its text names. The header's names only this file, so the data is loaded here
. (Join-Path $PSScriptRoot 'Data.ps1')
$links = (Import-PowerShellDataFile -LiteralPath (Join-Path $PSScriptRoot 'Links.psd1')).Items

#region items
$items = @(
    # entries with the address of a page add to it: other words for it, and keys that open it
    New-UDCommandItem -Text 'Overview' -Href '/overview' -Keywords 'home', 'start' -Shortcut 'g o'
    New-UDCommandItem -Text 'Servers' -Href '/servers' -Keywords 'machines', 'hosts', 'vm' -Shortcut 'g s'
    New-UDCommandItem -Text 'Order a server' -Href '/order' -Keywords 'new', 'request', 'buy'

    New-UDCommandItem -Text 'What needs me?' -Description 'Servers with a problem' -Section 'Actions' -Icon (New-UDIcon -Icon Bell) -OnClick {
        $waiting = @($servers | Where-Object State -NotIn 'Running', 'Off')
        Show-UDModal -Header { New-UDTypography -Variant h6 -Text 'What needs you' } -Content {
            foreach ($server in $waiting) { New-UDElement -Tag p -Content { "$($server.Name): $($server.State)" } }
        } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
    }
    New-UDCommandItem -Text 'Restart all web servers' -Description 'Asks before it starts' -Section 'Actions' -Icon (New-UDIcon -Icon Rotate) -Keywords 'reboot' -ConfirmText 'Restart srv-web01 and srv-web02? The web shop is away for about two minutes.' -OnClick {
        Show-UDToast -Message 'The web servers restart (only in this showcase).' -Duration 5000
    }
    New-UDCommandItem -Text 'Newest PowerShell' -Description 'Asks the API of GitHub' -Section 'Actions' -Icon (New-UDIcon -Icon CloudArrowDown) -Keywords 'version', 'release', 'api' -OnClick {
        $text = try {
            $release = Invoke-RestMethod -Uri 'https://api.github.com/repos/PowerShell/PowerShell/releases/latest' -TimeoutSec 10 -OperationTimeoutSeconds 10
            "$($release.name), published $(([datetime]$release.published_at).ToString('yyyy-MM-dd'))"
        }
        catch { "GitHub does not answer: $($_.Exception.Message)" }
        Show-UDModal -Header { New-UDTypography -Variant h6 -Text 'Newest PowerShell' } -Content { New-UDElement -Tag p -Content { $text } } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
    }

    New-UDCommandItem -Text 'Design' -Description 'Light, dark or another theme' -Section 'Personal' -Icon (New-UDIcon -Icon Palette) -Keywords 'theme', 'colours' -Items {
        New-UDCommandItem -Text 'Light' -Keywords 'bright' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant light }
        New-UDCommandItem -Text 'Dark' -Keywords 'night' -OnClick { Set-UDTheme -Name 'AntDesign' -Variant dark }
        New-UDCommandItem -Text 'Cobalt' -OnClick { Set-UDTheme -Name 'Cobalt2' -Variant dark }
        New-UDCommandItem -Text 'As the app' -Keywords 'reset' -OnClick { Reset-UDTheme }
    }

    New-UDCommandItem -Text 'Show me around' -Description 'A tour of the portal' -Section 'Help' -InHelp -Icon (New-UDIcon -Icon Route) -Keywords 'tour', 'help' -OnClick { Start-UDTour -Id 'portal' }
    New-UDCommandItem -Text 'How do I order a server?' -Description 'A tour through the form' -Section 'Help' -InHelp -Icon (New-UDIcon -Icon Route) -Keywords 'tour', 'help' -OnClick { Start-UDTour -Id 'order' }
    $links
)
#endregion

New-UDCommandPalette -Id 'palette' -Locale en-GB -Pages $Pages -Items $items -Sources @(
    #region servers
    New-UDCommandSource -Name 'Servers' -Prefix 'srv' -Description 'By name, site, what it does, IP or MAC address' -Examples 'web', 'Zurich', '203.0.113.53' -Icon (New-UDIcon -Icon Server) -PageSize 5 -OnSearch {
        $text = [WildcardPattern]::Escape($EventData.Search)
        $hits = @($servers | Where-Object { "$($_.Name) $($_.Site) $($_.Role) $($_.Ip) $($_.Mac)" -like "*$text*" })
        $hits | Select-Object -First $EventData.PageSize | ForEach-Object {
            $server = $_
            New-UDCommandItem -Text $server.Name -Description "$($server.Role), $($server.Site)" -Icon (New-UDIcon -Icon Server) -Details ([ordered]@{
                    State = $server.State; 'IP address' = $server.Ip; 'MAC address' = $server.Mac; System = $server.System; Owner = $server.Owner
                }) -Items @(
                New-UDCommandItem -Text 'Open' -Href "/servers/$($server.Name)"
                New-UDCommandItem -Text 'Copy the IP address' -Description $server.Ip -CopyText $server.Ip
                New-UDCommandItem -Text 'Restart' -ConfirmText "Restart $($server.Name) now? Whoever works on it is disconnected." -OnClick {
                    Show-UDToast -Message "$($server.Name) restarts (only in this showcase)." -Duration 5000
                }
            )
        } | Out-UDCommandData -TotalCount $hits.Count -Href "/servers?search=$([uri]::EscapeDataString($EventData.Search))"
    }
    #endregion

    #region people
    New-UDCommandSource -Name 'People' -Prefix 'who' -Description 'By name, account or phone number' -Examples 'meyer', '0103' -Icon (New-UDIcon -Icon User) -OnSearch {
        $text = [WildcardPattern]::Escape($EventData.Search)
        $people | Where-Object { "$($_.Name) $($_.Account) $($_.Phone)" -like "*$text*" } | ForEach-Object {
            $person = $_
            New-UDCommandItem -Text $person.Name -Description $person.Department -Icon (New-UDIcon -Icon User) -Details ([ordered]@{
                    Account = $person.Account; Mail = $person.Mail; Phone = $person.Phone; Office = $person.Office
                }) -Items @(
                New-UDCommandItem -Text 'Copy the mail address' -Description $person.Mail -CopyText $person.Mail
                New-UDCommandItem -Text 'Reset the password' -ConfirmText "Send $($person.Name) a new password?" -OnClick {
                    Show-UDToast -Message "$($person.Name) gets a new password (only in this showcase)." -Duration 5000
                }
            )
        }
    }
    #endregion

    #region customers
    New-UDCommandSource -Name 'Customers' -Prefix 'cust' -Description 'By name, number, city or contact' -Examples 'Webster', 'C-1003', 'Zurich' -Icon (New-UDIcon -Icon Building) -OnSearch {
        $text = [WildcardPattern]::Escape($EventData.Search)
        $customers | Where-Object { "$($_.Number) $($_.Name) $($_.City) $($_.Contact)" -like "*$text*" } | ForEach-Object {
            New-UDCommandItem -Text $_.Name -Description "$($_.Number), $($_.City)" -Icon (New-UDIcon -Icon Building) -Href "/customers/$($_.Number)" -Details ([ordered]@{
                    Contact = $_.Contact; Contract = $_.Contract; 'Customer since' = $_.Since
                })
        }
    }
    #endregion

    #region tickets
    New-UDCommandSource -Name 'Tickets' -Prefix 'tic' -Description 'By number, title or customer' -Examples 'T-4711', 'printer' -Icon (New-UDIcon -Icon Ticket) -OnSearch {
        $text = [WildcardPattern]::Escape($EventData.Search)
        $tickets | Where-Object { "$($_.Number) $($_.Title) $($_.Customer)" -like "*$text*" } | ForEach-Object {
            $ticket = $_
            New-UDCommandItem -Text $ticket.Title -Description $ticket.Number -Icon (New-UDIcon -Icon Ticket) -Details ([ordered]@{
                    Customer = $ticket.Customer; Priority = $ticket.Priority; State = $ticket.State; 'Assigned to' = $ticket.Assigned
                }) -OnClick {
                Show-UDModal -Header { New-UDTypography -Variant h6 -Text $ticket.Number } -Content {
                    New-UDElement -Tag p -Content { $ticket.Title }
                    New-UDElement -Tag p -Content { "$($ticket.Customer), priority $($ticket.Priority)" }
                } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
            }
        }
    }
    #endregion

    #region slow
    # slow on purpose, to see that the others do not wait for it
    New-UDCommandSource -Name 'Archive' -Prefix 'arc' -Description 'Old reports. Slow on purpose: it answers after five seconds' -Icon (New-UDIcon -Icon BoxArchive) -OnSearch {
        Start-Sleep -Seconds 5
        New-UDCommandItem -Text "Report about $($EventData.Search)" -Description 'Found after five seconds. This source is slow on purpose' -Icon (New-UDIcon -Icon BoxArchive) -Href '/overview'
    }
    # does not work on purpose, to see what the reader gets to know. It is asked only when somebody chooses it
    New-UDCommandSource -Name 'Old phone book' -Prefix 'old' -Description 'Searches only when you choose it. Out of order on purpose' -Icon (New-UDIcon -Icon Phone) -PrefixOnly -OnSearch { throw 'The old phone book was switched off.' }
    #endregion
)

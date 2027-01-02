# Someone calls about a server: the helpdesk finds it from any page, by its name or its address, and acts on it.
# The data is made up.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.CommandPalette
# - PowerShellUniversal.Component.Tour
#
# How the parts work together:
# - The palette stands in the header, so Ctrl+K (Cmd+K on a Mac) opens it on every page. -Pages brings the pages of the app.
# - Each New-UDCommandSource searches in one place, here in a list. In your app, ask a database, a directory or an API.
#   They run at the same time, and no one waits for the slowest.
# - -Description and -Examples say what can be searched in one place, once the reader chose it. The help (the key ?) has the description too.
# - -Details shows what the helpdesk needs to know. -Items offers what it can do. -ConfirmText asks first.
# - An IP address in the table of servers opens the palette with a search for it.

$servers = @(
    [pscustomobject]@{ Name = 'srv-web01'; Role = 'Web shop'; Site = 'Berlin'; Ip = '192.0.2.11'; Mac = '00:00:5E:00:53:11'; State = 'Running'; Owner = 'Ana Silva' }
    [pscustomobject]@{ Name = 'srv-web02'; Role = 'Web shop'; Site = 'Paris'; Ip = '192.0.2.12'; Mac = '00:00:5E:00:53:12'; State = 'Does not answer'; Owner = 'Ana Silva' }
    [pscustomobject]@{ Name = 'srv-sql01'; Role = 'Orders'; Site = 'Berlin'; Ip = '192.0.2.21'; Mac = '00:00:5E:00:53:21'; State = 'Running'; Owner = 'Tom Weber' }
    [pscustomobject]@{ Name = 'srv-file01'; Role = 'Files'; Site = 'Zurich'; Ip = '192.0.2.31'; Mac = '00:00:5E:00:53:31'; State = 'Running'; Owner = 'Mia Keller' }
    # three name servers answer on one address, each at its site
    [pscustomobject]@{ Name = 'srv-dns01'; Role = 'Name server'; Site = 'Berlin'; Ip = '203.0.113.53'; Mac = '00:00:5E:00:53:41'; State = 'Running'; Owner = 'Tom Weber' }
    [pscustomobject]@{ Name = 'srv-dns02'; Role = 'Name server'; Site = 'Paris'; Ip = '203.0.113.53'; Mac = '00:00:5E:00:53:42'; State = 'Running'; Owner = 'Tom Weber' }
    [pscustomobject]@{ Name = 'srv-dns03'; Role = 'Name server'; Site = 'Zurich'; Ip = '203.0.113.53'; Mac = '00:00:5E:00:53:43'; State = 'Running'; Owner = 'Tom Weber' }
)
$tickets = @(
    [pscustomobject]@{ Number = 'INC-2041'; Title = 'Web shop shows an error'; Customer = 'Webber Foods'; Priority = 'High'; State = 'New' }
    [pscustomobject]@{ Number = 'INC-2040'; Title = 'Printer on floor 2 is offline'; Customer = 'Northwind'; Priority = 'Low'; State = 'In progress' }
    [pscustomobject]@{ Number = 'INC-2038'; Title = 'New screen for the reception'; Customer = 'Contoso'; Priority = 'Normal'; State = 'Waiting' }
    [pscustomobject]@{ Number = 'INC-2035'; Title = 'Webcam does not start'; Customer = 'Fabrikam'; Priority = 'Normal'; State = 'New' }
)
$customers = @(
    [pscustomobject]@{ Name = 'Webber Foods'; City = 'Hamburg'; Contact = 'Lena Wolf'; Phone = '+49 40 5550 0142' }
    [pscustomobject]@{ Name = 'Northwind'; City = 'London'; Contact = 'Sam Hill'; Phone = '+44 20 7946 0123' }
)

$frame = @{ style = @{ padding = '24px 48px' } }
# each page shows the tour, so it can start anywhere
$tour = New-UDTour -Id 'around' -Locale en-GB -Steps {
    New-UDTourStep -Element 'palette' -Title 'Find anything' -Text 'Press Ctrl+K on any page and type a name, a number or an address.' -Page '/tickets'
    New-UDTourStep -Element 'ticketTable' -Side Top -Title 'The tickets' -Text 'They are in the palette too. Type a word of the title.' -Page '/tickets'
}
$pages = @(
    New-UDPage -Name 'Tickets' -Url '/tickets' -DefaultHomePage -Icon (New-UDIcon -Icon Ticket) -Content {
        New-UDElement -Tag div -Attributes $frame -Content {
            $tour
            New-UDTypography -Variant h5 -Text 'Tickets'
            New-UDTable -Id 'ticketTable' -Data $tickets -ShowSort -Columns @(
                New-UDTableColumn -Property Number -Title 'Number'
                New-UDTableColumn -Property Title -Title 'Title'
                New-UDTableColumn -Property Customer -Title 'Customer'
                New-UDTableColumn -Property Priority -Title 'Priority'
                New-UDTableColumn -Property State -Title 'State' -Render { New-UDChip -Label $EventData.State }
            )
        }
    }
    New-UDPage -Name 'Servers' -Url '/servers' -Icon (New-UDIcon -Icon Server) -Content {
        New-UDElement -Tag div -Attributes $frame -Content {
            $tour
            New-UDTypography -Variant h5 -Text 'Servers'
            New-UDTable -Data $servers -ShowSort -Columns @(
                New-UDTableColumn -Property Name -Title 'Name'
                New-UDTableColumn -Property Role -Title 'Role'
                New-UDTableColumn -Property Site -Title 'Site'
                New-UDTableColumn -Property Ip -Title 'IP address' -Render {
                    $address = $EventData.Ip
                    New-UDLink -Text $address -OnClick { Show-UDCommandPalette -Id 'palette' -Search "srv:$address" }
                }
                New-UDTableColumn -Property State -Title 'State'
            )
        }
    }
)

New-UDApp -Title 'Helpdesk' -Pages $pages -HeaderContent {
    New-UDCommandPalette -Id 'palette' -Locale en-GB -Pages $pages -Items {
        # an entry with the address of a page adds to it: here the keys that open it
        New-UDCommandItem -Text 'Servers' -Href '/servers' -Shortcut 'g s'
        New-UDCommandItem -Text 'New ticket' -Section 'Actions' -Icon (New-UDIcon -Icon Plus) -OnClick { Show-UDToast -Message 'A form would open here.' }
        New-UDCommandItem -Text 'Light design' -Section 'Design' -Icon (New-UDIcon -Icon Sun) -OnClick { Set-UDTheme -Name 'AntDesign' -Variant light }
        New-UDCommandItem -Text 'Dark design' -Section 'Design' -Icon (New-UDIcon -Icon Moon) -OnClick { Set-UDTheme -Name 'AntDesign' -Variant dark }
        New-UDCommandItem -Text 'Show me around' -Description 'A short tour' -Section 'Help' -InHelp -Icon (New-UDIcon -Icon Route) -Keywords 'tour' -OnClick { Start-UDTour -Id 'around' }
    } -Sources @(
        New-UDCommandSource -Name 'Servers' -Prefix 'srv' -Description 'By name, IP or MAC address' -Examples 'web', '203.0.113.53' -Icon (New-UDIcon -Icon Server) -OnSearch {
            $text = [WildcardPattern]::Escape($EventData.Search)
            $servers | Where-Object { "$($_.Name) $($_.Ip) $($_.Mac)" -like "*$text*" } | ForEach-Object {
                $server = $_
                New-UDCommandItem -Text $server.Name -Description "$($server.Role), $($server.Site)" -Icon (New-UDIcon -Icon Server) -Details ([ordered]@{
                        State = $server.State; 'IP address' = $server.Ip; 'MAC address' = $server.Mac; Owner = $server.Owner
                    }) -Items @(
                    New-UDCommandItem -Text 'Restart' -ConfirmText "Restart $($server.Name) now?" -OnClick {
                        Show-UDToast -Message "$($server.Name) restarts." -Duration 6000
                    }
                    New-UDCommandItem -Text 'Copy the IP address' -Description $server.Ip -CopyText $server.Ip
                )
            }
        }
        New-UDCommandSource -Name 'Customers' -Prefix 'cust' -Description 'By name, contact or phone number' -Examples 'Northwind', '0142' -Icon (New-UDIcon -Icon Building) -OnSearch {
            $text = [WildcardPattern]::Escape($EventData.Search)
            $customers | Where-Object { "$($_.Name) $($_.Contact) $($_.Phone)" -like "*$text*" } | ForEach-Object {
                New-UDCommandItem -Text $_.Name -Description $_.City -Icon (New-UDIcon -Icon Building) -Details ([ordered]@{ Contact = $_.Contact; Phone = $_.Phone })
            }
        }
        New-UDCommandSource -Name 'Tickets' -Prefix 'inc' -Description 'By number, title or customer' -Examples 'INC-2041', 'printer' -Icon (New-UDIcon -Icon Ticket) -OnSearch {
            $text = [WildcardPattern]::Escape($EventData.Search)
            Start-Sleep -Milliseconds 900   # a ticket system that takes its time
            $tickets | Where-Object { "$($_.Number) $($_.Title) $($_.Customer)" -like "*$text*" } | ForEach-Object {
                New-UDCommandItem -Text $_.Title -Description $_.Number -Icon (New-UDIcon -Icon Ticket) -Href '/tickets' -Details ([ordered]@{
                        Customer = $_.Customer; Priority = $_.Priority; State = $_.State
                    })
            }
        }
        New-UDCommandSource -Name 'Archive' -Prefix 'arc' -Description 'Reports of the last years, on a slow disk' -Icon (New-UDIcon -Icon BoxArchive) -OnSearch {
            Start-Sleep -Seconds 5
            New-UDCommandItem -Text "Report about $($EventData.Search)" -Description '2024' -Icon (New-UDIcon -Icon BoxArchive) -Href '/tickets'
        }
    )
}

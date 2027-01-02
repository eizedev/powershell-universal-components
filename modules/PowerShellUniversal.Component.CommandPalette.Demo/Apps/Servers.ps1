# The page "Servers" of the showcase app, and one page per server, which the palette opens.

New-UDPage -Name 'Servers' -Url '/servers' -Icon (New-UDIcon -Icon Server) -Content {
    . $tours
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Servers'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'The palette knows each of them by its name, its site, what it does and its addresses. Click on an IP address to search for it: three servers share 203.0.113.53.' }
        # the palette's "Show all" leads here with the text of the search
        $search = [string]$Query['search']
        $listed = if ($search) { @($servers | Where-Object { "$($_.Name) $($_.Site) $($_.Role) $($_.Ip) $($_.Mac)" -like "*$([WildcardPattern]::Escape($search))*" }) } else { $servers }
        if ($search) { New-UDAlert -Severity info -Text "$($listed.Count) servers for: $search" }
        New-UDElement -Tag div -Id 'serverTable' -Content {
            New-UDTable -Data $listed -ShowSearch -ShowSort -ShowPagination -PageSize 10 -Columns @(
                New-UDTableColumn -Property Name -Title 'Name'
                New-UDTableColumn -Property Role -Title 'Role'
                New-UDTableColumn -Property Site -Title 'Site'
                New-UDTableColumn -Property Ip -Title 'IP address' -Render {
                    # the palette opens with this address in its field
                    $address = $EventData.Ip
                    New-UDLink -Text $address -OnClick { Show-UDCommandPalette -Id 'palette' -Search "srv:$address" }
                }
                New-UDTableColumn -Property State -Title 'State'
            )
        }
    }
}

New-UDPage -Name 'Server' -Url '/servers/:server' -Content {
    . $tours
    $shown = $servers | Where-Object Name -EQ $server
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        if ($shown) {
            New-UDTypography -Variant h5 -Text $shown.Name
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { "$($shown.Role) in $($shown.Site), looked after by: $($shown.Owner). $($shown.Ip), $($shown.System)" }
            New-UDChip -Label $shown.State
        }
        else { New-UDAlert -Severity warning -Text 'There is no such server.' }
    }
}

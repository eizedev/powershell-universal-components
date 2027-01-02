# The page "Customers" of the showcase app, and one page per customer, which the palette opens.

New-UDPage -Name 'Customers' -Url '/customers' -Icon (New-UDIcon -Icon Building) -Content {
    . $tours
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Customers'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'Type "cust:" and a part of the name into the palette to search only here.' }
        New-UDTable -Data $customers -ShowSort -Columns @(
            New-UDTableColumn -Property Number -Title 'Number'
            New-UDTableColumn -Property Name -Title 'Name'
            New-UDTableColumn -Property City -Title 'City'
            New-UDTableColumn -Property Contact -Title 'Contact'
        )
    }
}

New-UDPage -Name 'Customer' -Url '/customers/:number' -Content {
    . $tours
    $shown = $customers | Where-Object Number -EQ $number
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        if ($shown) {
            New-UDTypography -Variant h5 -Text $shown.Name
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { "$($shown.Number) in $($shown.City), contact: $($shown.Contact), contract: $($shown.Contract)" }
        }
        else { New-UDAlert -Severity warning -Text 'There is no such customer.' }
    }
}

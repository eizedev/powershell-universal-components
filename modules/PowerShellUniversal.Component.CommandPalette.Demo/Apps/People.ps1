# The page "People" of the showcase app.

New-UDPage -Name 'People' -Url '/people' -Icon (New-UDIcon -Icon Users) -Content {
    . $tours
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'People'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'Type a name, an account or a phone number into the palette to copy an address or reset a password.' }
        New-UDTable -Data $people -ShowSort -Columns @(
            New-UDTableColumn -Property Name -Title 'Name'
            New-UDTableColumn -Property Account -Title 'Account'
            New-UDTableColumn -Property Department -Title 'Department'
            New-UDTableColumn -Property Phone -Title 'Phone'
        )
    }
}

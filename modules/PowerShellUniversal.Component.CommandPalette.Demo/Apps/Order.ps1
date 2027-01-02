# The page "Order a server" of the showcase app: a form with a tour, which the palette starts from any page.

New-UDPage -Name 'Order a server' -Url '/order' -Icon (New-UDIcon -Icon CartPlus) -Content {
    . $tours
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Order a server'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'Not sure how? Type "order" into the palette and let a tour show you.' }
        New-UDElement -Tag div -Attributes @{ style = @{ display = 'flex'; flexDirection = 'column'; alignItems = 'flex-start'; gap = '16px'; maxWidth = '360px' } } -Content {
            New-UDSelect -Id 'site' -Label 'Site' -DefaultValue 'berlin' -Option {
                New-UDSelectOption -Name 'Berlin' -Value 'berlin'
                New-UDSelectOption -Name 'Paris' -Value 'paris'
                New-UDSelectOption -Name 'Zurich' -Value 'zurich'
            }
            New-UDTextbox -Id 'name' -Label 'Name'
            New-UDButton -Id 'sendOrder' -Text 'Order' -OnClick { Show-UDToast -Message 'In this showcase the order goes nowhere.' }
        }
    }
}

# The page "Order" of the showcase app: a form that the tour "Your first order" leads through.

New-UDPage -Name 'Order' -Url '/order' -Content {
    . $guide
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Order a machine'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'How does someone learn a form? The tour waits until each step is done, and PowerShell checks the name before it goes on.' }
        New-UDElement -Tag div -Attributes $row.Clone() -Content {
            New-UDButton -Id 'startOrder' -Text 'Show me how' -Variant outlined -OnClick { Start-UDTour -Id 'firstOrder' }
        }
        New-UDElement -Tag div -Id 'orderForm' -Attributes @{ style = @{ display = 'flex'; flexDirection = 'column'; alignItems = 'flex-start'; gap = '16px'; maxWidth = '360px' } } -Content {
            New-UDSelect -Id 'site' -Label 'Site' -DefaultValue 'berlin' -Option {
                New-UDSelectOption -Name 'Berlin' -Value 'berlin'
                New-UDSelectOption -Name 'Paris' -Value 'paris'
                New-UDSelectOption -Name 'Lab' -Value 'lab'
            }
            New-UDTextbox -Id 'name' -Label 'Name'
            New-UDSwitch -Id 'backup' -Label 'Backup every night'
            New-UDButton -Id 'sendOrder' -Text 'Order' -OnClick {
                $name = (Get-UDElement -Id 'name').value
                # the server checks again: a tour is no lock, and the browser may send anything, such as a list
                $isRight = $name -is [string] -and $name -cmatch $nameRule
                $answer = $isRight ? "The machine $name is ordered." : 'Please type a name of 3 to 15 small letters, digits and hyphens.'
                Set-UDElement -Id 'result' -Content { New-UDAlert -Severity ($isRight ? 'success' : 'error') -Text $answer }
            }
        }
        New-UDElement -Tag div -Id 'result' -Attributes @{ style = @{ marginTop = '16px'; maxWidth = '480px' } }
        & $codePanel -File 'Guide.ps1' -Region order
    }
}

# A type and a content of the reader's own. What does not fit is said in the page.
New-UDPage -Name 'Try it' -Url '/try' -Content {
    New-UDTypography -Text 'Does my content fit?' -Variant 'h5'
    New-UDTypography @intro -Text 'Type a content and choose Show. Try an umlaut with Code128, or an EAN-13 with a wrong last digit.'
    # PSU 2027.1 puts the chosen text at the edge of the box. This gives it the space of a text box, also on PSU 2026.2
    $selectSpace = @{
        '& .MuiSelect-select.MuiSelect-select' = @{ display = 'flex'; alignItems = 'center'; paddingLeft = '11px' }
        '& .MuiSelect-select .MuiListItemText-root' = @{ margin = 0 }
    }
    New-UDStack -Direction 'column' -Spacing 2 -Content {
        New-UDSelect -Id 'tryType' -Label 'Type' -DefaultValue 'Code128' -Sx $selectSpace -Option {
            foreach ($entry in $types) { New-UDSelectOption -Name $entry.Type -Value $entry.Type }
        }
        New-UDTextbox -Id 'tryValue' -Label 'Content' -Value 'INV-0042' -FullWidth
        New-UDButton -Id 'tryShow' -Text 'Show' -OnClick {
            $Page:Type = (Get-UDElement -Id 'tryType').value
            $Page:Value = (Get-UDElement -Id 'tryValue').value
            Sync-UDElement -Id 'tryResult'
        }
        New-UDDynamic -Id 'tryResult' -Content {
            try {
                $code = @{ Type = $Page:Type ? $Page:Type : 'Code128'; Value = $null -ne $Page:Value ? $Page:Value : 'INV-0042' }
                New-UDBarcode @code -Id 'tryCode' -Locale en-GB
            }
            catch {
                New-UDAlert -Severity 'error' -Text $_.Exception.Message
            }
        }
    }
}

# The page "Machines" of the showcase app: a list of machines, with hints and a highlight.

$machines = @(
    [pscustomobject]@{ Name = 'srv-web01'; Site = 'Berlin'; Owner = 'Web team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-web02'; Site = 'Berlin'; Owner = 'Web team'; State = 'Restart needed' }
    [pscustomobject]@{ Name = 'srv-sql01'; Site = 'Paris'; Owner = 'Data team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-lab07'; Site = 'Lab'; Owner = 'Test team'; State = 'Off' }
)

New-UDPage -Name 'Machines' -Url '/machines' -DefaultHomePage -Content {
    . $guide
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Machines'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'How does an app explain itself? On the first visit a tour starts. After it, two hints wait at the buttons, and the checklist keeps the tours at hand.' }
        New-UDElement -Tag div -Attributes $row.Clone() -Content {
            New-UDButton -Id 'newMachine' -Text 'New machine' -OnClick { Invoke-UDRedirect -Url '/order' }
            New-UDButton -Id 'export' -Text 'Export' -Variant outlined -OnClick { Show-UDToast -Message 'The showcase exports nothing.' }
            #region highlight
            New-UDButton -Id 'attention' -Text 'What needs me?' -Variant outlined -OnClick {
                Show-UDHighlight -Id 'look' -Element 'state-srv-web02' -Text 'srv-web02 has updates that need a restart.'
            }
            New-UDHighlight -Locale en-GB -Id 'look' -Title 'Why a restart?' -Side Left -Content {
                New-UDLink -Text 'Read the documentation' -Url 'https://powershell-universal-components.eize.dev/tour/' -OpenInNewWindow
            }
            #endregion
        }
        # the tour points at the table with its search box, so both are in one element
        New-UDElement -Tag div -Id 'machineList' -Attributes @{ style = @{ paddingRight = '8px' } } -Content {
            New-UDTable -Id 'machineTable' -Data $machines -ShowSearch -ShowSort -Columns @(
                New-UDTableColumn -Property Name -Title 'Name'
                New-UDTableColumn -Property Site -Title 'Site'
                New-UDTableColumn -Property Owner -Title 'Owner'
                New-UDTableColumn -Property State -Title 'State' -Render { New-UDChip -Id "state-$($EventData.Name)" -Label $EventData.State }
            )
        }
        #region hints
        New-UDHintGroup -Locale en-GB -Id 'news' -Hints {
            New-UDHint -Element 'export' -Title 'New: export' -Text 'Saves the list with the filters you have set.'
            New-UDHint -Element 'attention' -Title 'Too many rows?' -Text 'This button shows the machine that needs you.'
        }
        #endregion
        & $codePanel -File 'Guide.ps1' -Region welcome -Title 'Code of the tour'
        & $codePanel -File 'Guide.ps1' -Region checklist -Title 'Code of the checklist'
        & $codePanel -File 'Machines.ps1' -Region hints -Title 'Code of the hints'
        & $codePanel -File 'Machines.ps1' -Region highlight -Title 'Code of the highlight'
    }
}

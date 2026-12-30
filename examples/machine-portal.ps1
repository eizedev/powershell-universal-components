# The first day in a new portal: a checklist, and a tour that waits for a click and goes on in a modal.
# The data is made up.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Tour
#
# How the parts work together:
# - A tour step points at an element by its -Id. New-UDElement gives an -Id to what has none.
# - -AdvanceOn Click waits until the reader clicks "New machine". The next steps explain the modal it opens.
# - The checklist starts the tour and ticks it off. -Storage None forgets everything on reload, which suits a
#   demonstration. Without it, each browser remembers what is done.

$machines = @(
    [pscustomobject]@{ Name = 'srv-app07'; Site = 'Berlin'; Owner = 'App team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-file01'; Site = 'Berlin'; Owner = 'Storage team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-sql01'; Site = 'Paris'; Owner = 'Data team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-web01'; Site = 'Berlin'; Owner = 'Web team'; State = 'Running' }
    [pscustomobject]@{ Name = 'srv-web02'; Site = 'Berlin'; Owner = 'Web team'; State = 'Restart needed' }
)
New-UDApp -Title 'Machine portal' -Pages @(
    New-UDPage -Name 'Machine portal' -Url '/machines' -DefaultHomePage -Content {
        New-UDElement -Tag div -Attributes @{ style = @{ padding = '24px 48px' } } -Content {
            New-UDTypography -Variant h5 -Text 'Machines'
            New-UDElement -Tag div -Attributes @{ style = @{ margin = '16px 0' } } -Content {
                New-UDButton -Id 'newMachine' -Text 'New machine' -OnClick {
                    Show-UDModal -MaxWidth sm -FullWidth -Header { New-UDTypography -Variant h6 -Text 'New machine' } -Content {
                        New-UDElement -Tag div -Id 'nameField' -Content { New-UDTextbox -Id 'name' -Label 'Name' -FullWidth }
                        New-UDElement -Tag div -Id 'siteField' -Attributes @{ style = @{ marginTop = '16px' } } -Content {
                            New-UDSelect -Id 'site' -Label 'Site' -FullWidth -DefaultValue 'berlin' -Option {
                                New-UDSelectOption -Name 'Berlin' -Value 'berlin'
                                New-UDSelectOption -Name 'Paris' -Value 'paris'
                            }
                        }
                    } -Footer { New-UDButton -Id 'orderMachine' -Text 'Order' -OnClick { Hide-UDModal } }
                }
            }
            New-UDElement -Tag div -Id 'machineList' -Content {
                New-UDTable -Id 'machineTable' -Data $machines -ShowSearch -ShowSort -Columns @(
                    New-UDTableColumn -Property Name -Title 'Name'
                    New-UDTableColumn -Property Site -Title 'Site'
                    New-UDTableColumn -Property Owner -Title 'Owner'
                    New-UDTableColumn -Property State -Title 'State' -Render { New-UDChip -Id "state-$($EventData.Name)" -Label $EventData.State }
                )
            }
        }
        New-UDTour -Id 'welcome' -Storage None -Locale en-GB -Steps {
            New-UDTourStep -Element 'machineList' -Side Top -Title 'Your machines' `
                -Text 'One row per machine. Search and sort work as in every table.'
            New-UDTourStep -Element 'state-srv-web02' -Side Left -Title 'What needs you' -Text 'This machine waits for a restart.'
            New-UDTourStep -Element 'newMachine' -Title 'Order a machine' -Text 'Try it: the tour waits for you.' `
                -Instruction 'Click New machine.' -AdvanceOn Click
            New-UDTourStep -Element 'nameField' -Title 'Give it a name' -Text 'Small letters, digits and hyphens, such as srv-web03.'
            New-UDTourStep -Element 'orderMachine' -Title 'Send it' -Text 'That is all. Your machine is ready within the hour.'
        } -OnFinish { Hide-UDModal } -OnClose { Hide-UDModal }
        New-UDChecklist -Id 'firstDay' -Storage None -Locale en-GB -Open -LauncherText 'Your first day' -Items {
            New-UDChecklistItem -Name 'tour' -Title 'Take the tour' -Text 'Five steps, half a minute' -Tour 'welcome'
            New-UDChecklistItem -Name 'order' -Title 'Order your first machine' -AllowManual
            New-UDChecklistItem -Name 'team' -Title 'Say hello to the team' -AllowManual
        }
    }
)

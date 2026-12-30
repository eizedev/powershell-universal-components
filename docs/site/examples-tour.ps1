<#
    Examples of the tour pages (docs/tour/), in the format of examples.ps1: Build-Site.ps1 runs each block with
    the real commands. Each is a small page with components to point at (TourExample.ps1). Nothing starts by
    itself here, and -Storage None forgets with the page.
#>

@(
    #region Tour
    @{ Section = 'Tour'; Title = 'How does a new colleague find their way around?'; Text = 'Press Show me around. The arrow keys and Escape work too.'; Code = {
            New-UDTextbox -Id 'search' -Label 'Search'
            New-UDButton -Id 'newOrder' -Text 'New order'
            New-UDButton -Id 'export' -Text 'Export' -Variant outlined
            New-UDButton -Id 'help' -Text 'Show me around' -Variant outlined -OnClick { Start-UDTour -Id 'welcome' }

            New-UDTour -Id 'welcome' -Steps {
                New-UDTourStep -Title 'Welcome' -Text 'Three steps, half a minute.'
                New-UDTourStep -Element 'search' -Title 'Search' -Text 'Finds a machine by its name or its owner.'
                New-UDTourStep -Element 'newOrder' -Title 'Order' -Text 'Every new machine starts here.'
                New-UDTourStep -Element 'help' -Title 'Any time again' -Text 'This button brings the tour back.' -Side Left
            }
        }
    }
    @{ Section = 'Tour'; Title = 'How does someone learn a form by using it?'; Text = 'The tour waits until each step is done. Choose Paris first, or click beside the field, to see what it says.'; Code = {
            New-UDSelect -Id 'site' -Label 'Site' -DefaultValue 'berlin' -Option {
                New-UDSelectOption -Name 'Berlin' -Value 'berlin'
                New-UDSelectOption -Name 'Paris' -Value 'paris'
                New-UDSelectOption -Name 'Lab' -Value 'lab'
            }
            New-UDTextbox -Id 'machine' -Label 'Name'
            New-UDButton -Id 'send' -Text 'Order'
            New-UDButton -Id 'learn' -Text 'Show me how' -Variant outlined -OnClick { Start-UDTour -Id 'firstOrder' }

            New-UDTour -Id 'firstOrder' -Steps {
                New-UDTourStep -Element 'site' -Title 'Site' -Instruction 'Choose Lab.' -AdvanceOn Change -ExpectedValue 'Lab' -Feedback 'Please choose Lab for this first order.'
                New-UDTourStep -Element 'machine' -Title 'Name' -Instruction 'Type srv- and two digits.' -AdvanceOn Input -ExpectedPattern '^srv-\d\d$'
                New-UDTourStep -Element 'send' -Title 'Send it' -Instruction 'Click Order.' -AdvanceOn Click
                New-UDTourStep -Title 'That was it' -Text 'You have made your first order.'
            }
        }
    }
    @{ Section = 'Tour'; Title = 'What is new on this page?'; Text = 'Click a point. The page stays usable meanwhile. Got it takes the hint away, Show again brings both back.'; Code = {
            New-UDButton -Id 'saveList' -Text 'Save as Excel' -Variant outlined
            New-UDButton -Id 'filter' -Text 'Filter' -Variant outlined
            New-UDButton -Id 'again' -Text 'Show again' -OnClick { Set-UDHintGroup -Id 'news' -Restore }

            New-UDHintGroup -Id 'news' -Storage None -Hints {
                New-UDHint -Element 'saveList' -Title 'New: Excel' -Text 'The file keeps the filters you have set.'
                New-UDHint -Element 'filter' -Title 'Several values' -Text 'A filter takes more than one value now.'
            }
        }
    }
    @{ Section = 'Tour'; Title = 'Which field is it about?'; Text = 'A script lights up one component, here from a button.'; Code = {
            New-UDTextbox -Id 'owner' -Label 'Owner'
            New-UDTextbox -Id 'change' -Label 'Change number'
            New-UDButton -Id 'where' -Text 'What is missing?' -Variant outlined -OnClick { Show-UDHighlight -Id 'look' -Element 'change' }

            New-UDHighlight -Id 'look' -Title 'Change number' -Text 'Production needs one, such as CHG0041872.' -Content {
                New-UDLink -Text 'How changes work' -Url '#which-field-is-it-about'
            }
        }
    }
    @{ Section = 'Tour'; Title = 'What does a new colleague do first?'; Text = 'The button First steps is in the bottom right corner of this page. The first item starts a tour and gets its tick at the end of it.'; Code = {
            New-UDButton -Id 'inbox' -Text 'Inbox'
            New-UDButton -Id 'reports' -Text 'Reports' -Variant outlined
            New-UDButton -Id 'openList' -Text 'Open the list' -Variant outlined -OnClick { Set-UDChecklist -Id 'firstSteps' -Open }

            New-UDTour -Id 'twoButtons' -Steps {
                New-UDTourStep -Element 'inbox' -Title 'Inbox' -Text 'What waits for you.'
                New-UDTourStep -Element 'reports' -Title 'Reports' -Text 'What happened last month.'
            }
            New-UDChecklist -Id 'firstSteps' -Storage None -CompleteTitle 'All done' -Items {
                New-UDChecklistItem -Title 'Take the tour' -Text 'Two steps' -Tour 'twoButtons'
                New-UDChecklistItem -Title 'Read how it works' -Href 'https://powershell-universal-components.eize.dev/tour/'
                New-UDChecklistItem -Title 'Say hello to the team' -AllowManual
            }
        }
    }
    @{ Section = 'Tour'; Title = 'How does a tour take my app''s colours?'; Text = 'An accent, round corners and a green page around it. -Style sets them for this tour only.'; Code = {
            New-UDButton -Id 'green' -Text 'Start' -OnClick { Start-UDTour -Id 'greenTour' }

            New-UDTour -Id 'greenTour' -OverlayColor '#0b3d2e' -Style @{
                '--psu-tour-accent'       = '#1b7a35'
                '--psu-tour-on-accent'    = '#ffffff'
                '--psu-tour-background'   = '#f4fbf6'
                '--psu-tour-text'         = '#12331d'
                '--psu-tour-muted'        = '#3f5d49'
                '--psu-tour-radius'       = '16px'
                '--psu-tour-radius-small' = '16px'
            } -Steps {
                New-UDTourStep -Element 'green' -Title 'Our colours' -Text 'In every step of this tour.'
                New-UDTourStep -Title 'And in the middle' -Text 'A step without -Element stands here.'
            }
        }
    }
    #endregion
)

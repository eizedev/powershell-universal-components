# The page "Building blocks" of the showcase app: each block alone, with its code.

New-UDPage -Name 'Building blocks' -Url '/blocks' -Content {
    . $guide
    New-UDElement -Tag div -Attributes $column.Clone() -Content {
        New-UDTypography -Variant h5 -Text 'Building blocks'
        New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'What can each part do alone? Every button starts one of them.' }

        New-UDCard -Id 'cardModal' -Title 'A tour into a modal' -Content {
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'A step can open what it points at. This tour opens a modal and goes on inside it.' }
            #region modal
            New-UDTour -Locale en-GB -Id 'modalTour' -OverlayOpacity 0.35 -Steps {
                New-UDTourStep -Element 'startModal' -Title 'The button' -Text 'The next step opens a modal.'
                New-UDTourStep -Element 'reason' -Side Right -Title 'In the modal' -Text 'A tour works here too.' -OnEnter {
                    Show-UDModal -Header { New-UDTypography -Variant h6 -Text 'Restart srv-web02' } -Content { New-UDTextbox -Id 'reason' -Label 'Reason' } -Footer { New-UDButton -Text 'Close' -OnClick { Hide-UDModal } }
                }
            } -OnFinish { Hide-UDModal } -OnClose { Hide-UDModal }
            New-UDButton -Id 'startModal' -Text 'Start the tour' -OnClick { Start-UDTour -Id 'modalTour' }
            #endregion
            & $codePanel -File 'Blocks.ps1' -Region modal
        }

        New-UDCard -Id 'cardContent' -Title 'PSU components in a window' -Content {
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'Below the text there is room for any PSU component, such as a picture or a link.' }
            #region content
            New-UDHighlight -Locale en-GB -Id 'withContent' -Element 'updateState' -Side Right -Title 'Why a restart?' -Text 'Updates wait since Monday. The restart takes two minutes.' -Content {
                New-UDLink -Text 'Read the documentation' -Url 'https://powershell-universal-components.eize.dev/tour/' -OpenInNewWindow
            }
            New-UDButton -Id 'startContent' -Text 'Show the window' -OnClick { Show-UDHighlight -Id 'withContent' }
            New-UDChip -Id 'updateState' -Label 'srv-web02: restart needed'
            #endregion
            & $codePanel -File 'Blocks.ps1' -Region content
        }

        New-UDCard -Id 'cardLook' -Title 'A look of its own' -Content {
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'Set the colours once for the whole app, or for a single tour.' }
            #region look
            New-UDTour -Locale en-GB -Id 'lookTour' -HideProgress -SmoothScroll -OverlayColor '#0b3d2e' -OverlayClick Next -Style @{ '--psu-tour-accent' = '#1b7a35'; '--psu-tour-on-accent' = '#ffffff'; '--psu-tour-radius' = '16px' } -Labels @{ next = 'Go on'; done = 'Thanks' } -Steps {
                New-UDTourStep -Element 'cardLook' -Title 'Own colours' -Text 'The page is dimmed in green, and a click on it leads on.'
                New-UDTourStep -Element 'startLook' -Side Right -Title 'Own texts' -Text 'The buttons say what you want.'
            }
            New-UDButton -Id 'startLook' -Text 'Start the tour' -OnClick { Start-UDTour -Id 'lookTour' }
            #endregion
            & $codePanel -File 'Blocks.ps1' -Region look
        }

        New-UDCard -Id 'cardHints' -Title 'Hints that come back' -Content {
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'A hint stays away after a click on Got it. The second button brings it back.' }
            #region hints
            New-UDHintGroup -Locale en-GB -Id 'moreHints' -Overlay -Hints {
                New-UDHint -Name 'open' -Element 'openHint' -Title 'A hint' -Text 'It waits here until you have read it.'
            }
            New-UDButton -Id 'openHint' -Text 'Open the hint' -OnClick { Set-UDHintGroup -Id 'moreHints' -Open 'open' }
            New-UDButton -Id 'restoreHint' -Text 'Bring it back' -Variant outlined -OnClick { Set-UDHintGroup -Id 'moreHints' -Restore }
            #endregion
            & $codePanel -File 'Blocks.ps1' -Region hints
        }

        New-UDCard -Id 'cardReset' -Title 'Start over' -Content {
            New-UDElement -Tag p -Attributes $intro.Clone() -Content { 'The tour starts again on the page Machines, and the checklist is empty.' }
            #region reset
            New-UDButton -Id 'startOver' -Text 'Start over' -Variant outlined -OnClick {
                Reset-UDTour -Id 'welcome'
                Set-UDChecklist -Id 'firstSteps' -Reset
                Show-UDToast -Message 'Open the page Machines to see the tour again.'
            }
            #endregion
            & $codePanel -File 'Blocks.ps1' -Region reset
        }
    }
}

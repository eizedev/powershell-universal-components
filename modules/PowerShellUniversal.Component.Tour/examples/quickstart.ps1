<#
    Quick start: a small page that explains itself on the first visit. Use it as an app's content
    (admin console > Apps > create). The tour starts once per browser; the button brings it back.
#>

New-UDApp -Title 'Machines' -Content {
    New-UDStack -Direction row -Spacing 2 -AlignItems center -Content {
        New-UDTextbox -Id 'search' -Label 'Search'
        New-UDButton -Id 'newOrder' -Text 'New order' -OnClick { Show-UDToast -Message 'Here a form would open.' }
        New-UDButton -Text 'Show me around' -Variant outlined -OnClick { Start-UDTour -Id 'welcome' }
    }

    New-UDTour -Id 'welcome' -AutoStart -Steps {
        New-UDTourStep -Title 'Welcome' -Text 'Two places to know, then you are ready.'
        New-UDTourStep -Element 'search' -Title 'Search' -Text 'Finds a machine by its name or its owner.'
        New-UDTourStep -Element 'newOrder' -Title 'Order' -Instruction 'Click New order.' -AdvanceOn Click
    }
}

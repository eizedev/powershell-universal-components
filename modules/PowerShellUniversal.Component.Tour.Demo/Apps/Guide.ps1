# The tours and the checklist of the showcase app. Each page runs this file, see Showcase.ps1.

#region welcome
New-UDTour -Id 'welcome' -AutoStart -Steps {
    New-UDTourStep -Title 'Welcome to the machine portal' -Text 'Five short steps show where everything is. Leave at any time with Escape; the checklist at the bottom right brings the tour back.' -Page '/machines'
    New-UDTourStep -Element 'machineList' -Side Top -Title 'Your machines' -Text 'One row per machine. Search and sort work as in every table.' -Page '/machines'
    New-UDTourStep -Element 'state-srv-web02' -Side Left -Title 'What needs you' -Text 'This machine waits for a restart.' -Page '/machines'
    New-UDTourStep -Element 'newMachine' -Title 'Order a machine' -Text 'It opens the form. The tour goes there now.' -Page '/machines'
    New-UDTourStep -Element 'orderForm' -Side Right -Title 'The order form' -Text 'Three fields. The checklist has a tour that fills them in with you.' -Page '/order'
}
#endregion

#region order
New-UDTour -Id 'firstOrder' -Steps {
    New-UDTourStep -Element 'newMachine' -Title 'Your first order' -Instruction 'Click New machine.' -AdvanceOn Click -Page '/machines'
    New-UDTourStep -Name 'site' -Element 'site' -Title 'Site' -Text 'The lab is free of charge.' -Instruction 'Choose Lab.' -AdvanceOn Change -ExpectedValue 'Lab' -Feedback 'Please choose Lab for this first order.' -AdvanceDelay 500 -Page '/order'
    New-UDTourStep -Element 'name' -Title 'Name' -Text 'Small letters, digits and hyphens. Try srv-web01 to see what happens to a name that is taken.' -Page '/order' -OnCheck {
        if ($EventData.value -notmatch '^[a-z][a-z0-9-]{2,14}$') { return 'Please type 3 to 15 small letters, digits and hyphens.' }
        if ($EventData.value -in 'srv-web01', 'srv-web02', 'srv-sql01') { return "$($EventData.value) is taken. Please type another name." }
    }
    New-UDTourStep -Element 'sendOrder' -Title 'Send it' -Text 'In this showcase the order goes nowhere.' -Instruction 'Click Order.' -AdvanceOn Click -Page '/order'
    New-UDTourStep -Element 'orderResult' -Title 'That was it' -Text 'Your order is on its way.' -Page '/order'
} -OnFinish { Show-UDToast -Message 'The first order is done.' }
#endregion

#region checklist
New-UDChecklist -Id 'firstSteps' -Text 'Get to know the portal.' -CompleteTitle 'All done' -CompleteText 'You know the portal now.' -Items {
    New-UDChecklistItem -Name 'tour' -Title 'Take the tour' -Text 'Five steps, half a minute' -Tour 'welcome'
    New-UDChecklistItem -Name 'order' -Title 'Order your first machine' -Text 'With a tour that waits for you' -Tour 'firstOrder'
    New-UDChecklistItem -Name 'blocks' -Title 'See each building block' -Href '/blocks'
}
#endregion

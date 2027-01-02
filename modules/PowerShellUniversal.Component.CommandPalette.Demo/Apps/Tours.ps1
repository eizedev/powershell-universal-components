# The tours of the showcase app. Each page runs this file, see Showcase.ps1.

New-UDTour -Locale en-GB -Id 'portal' -Steps {
    New-UDTourStep -Title 'The IT portal' -Text 'Three short steps. You can start this tour again from the command palette.' -Page '/overview'
    New-UDTourStep -Element 'palette' -Title 'Everything in one place' -Text 'Press Ctrl+K, or Cmd+K on a Mac, and type what you need: a page, a server, a person or an action.' -Page '/overview'
    New-UDTourStep -Element 'serverTable' -Side Top -Title 'The servers' -Text 'The same servers are in the palette. Type web02 there and press Enter.' -Page '/servers'
}
New-UDTour -Locale en-GB -Id 'order' -Steps {
    New-UDTourStep -Element 'site' -Side Right -Title 'Where' -Text 'Choose the site first.' -Page '/order'
    New-UDTourStep -Element 'name' -Side Right -Title 'Name' -Text 'Small letters, digits and hyphens, such as srv-web03.' -Page '/order'
    New-UDTourStep -Element 'sendOrder' -Title 'Send it' -Text 'In this showcase the order goes nowhere.' -Page '/order'
}

function New-UDChecklistItem {
    <#
    .SYNOPSIS
        One item of a checklist.
    .DESCRIPTION
        A click opens a page or runs a script, and ticks the item. With -Tour, it starts the tour, and the item is ticked
        when that is finished. An item without any of them is ticked by hand with -AllowManual, or from a script.
    .PARAMETER Title
        What there is to do.
    .PARAMETER Text
        A line below it.
    .PARAMETER Name
        The item's name: for Set-UDChecklist, and what the browser remembers it by. Without it, -Title.
    .PARAMETER Tour
        The -Id of a New-UDTour the item starts. The item is done once this tour is finished, however it started,
        also earlier or on another page. The tour needs the checklist's -Storage and -StorageKey for that.
    .PARAMETER Href
        A page of the app, such as '/orders', or a web address, which opens in a new tab.
    .PARAMETER OnClick
        Runs on a click. $EventData has id, item, completed (the names), done and total.
    .PARAMETER Completed
        The item is already done, such as when the server knows it.
    .PARAMETER NoAutoComplete
        A click does not tick the item. Set-UDChecklist -Complete does, once the work is really done.
    .PARAMETER AllowManual
        The reader can tick this item by hand.
    .EXAMPLE
        New-UDChecklistItem -Title 'Take the tour' -Text 'Half a minute' -Tour 'welcome'
    .EXAMPLE
        New-UDChecklistItem -Name 'order' -Title 'Order your first machine' -Href '/orders' -NoAutoComplete
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Title,
        [Parameter(Position = 1)][string]$Text,
        [ValidateNotNullOrEmpty()][string]$Name,
        [ValidateNotNullOrEmpty()][string]$Tour,
        [string]$Href,
        [Endpoint]$OnClick,
        [switch]$Completed,
        [switch]$NoAutoComplete,
        [switch]$AllowManual
    )
    if ($Tour -and $Href) { Stop-UDTourCommand -Id 'Item' -Message 'New-UDChecklistItem: give -Tour or -Href. A tour opens the pages of its steps itself.' }
    if ($Href -and $Href -notmatch '^(/(?![/\\])|https?://)[^\x00-\x1f]*$') { Stop-UDTourCommand -Id 'Item' -Message "New-UDChecklistItem: -Href takes a page such as '/orders' or an address with https://." }
    $item = @{ part = 'checklistItem'; name = $Name ? $Name : $Title }
    Add-UDTourProp -Component $item -Bound $PSBoundParameters -Name Title, Text, Tour, Href, Completed, NoAutoComplete, AllowManual
    # New-UDChecklist registers it, since only its own props reach PSU as endpoints
    if ($OnClick) { $item.onClick = $OnClick }
    $item
}

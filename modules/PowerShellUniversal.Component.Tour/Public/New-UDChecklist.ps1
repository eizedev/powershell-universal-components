function New-UDChecklist {
    <#
    .SYNOPSIS
        First steps that tick themselves off, in a corner of the page.
    .DESCRIPTION
        A button opens the list. Put it on every page where it should show, or into the app's header, which stays.
        Get-UDElement returns id, open, completed (the names), done and total.
    .PARAMETER Id
        The list's name: for Set-UDChecklist, and what the browser remembers it by.
    .PARAMETER Items
        The items from New-UDChecklistItem, or a script block that returns them.
    .PARAMETER Title
        The heading. Without it, "First steps" in the reader's language.
    .PARAMETER Text
        A line below the heading.
    .PARAMETER LauncherText
        The text of the button that opens the list. Without it, the heading.
    .PARAMETER CompleteTitle
        The heading once everything is done.
    .PARAMETER CompleteText
        The line below it then.
    .PARAMETER CompleteLauncherText
        The text of the button then.
    .PARAMETER Position
        The corner of the window: BottomRight (without it), BottomLeft, TopRight or TopLeft.
    .PARAMETER OffsetX
        The distance to the side, in pixels.
    .PARAMETER OffsetY
        The distance to the top or bottom, in pixels.
    .PARAMETER Open
        Open on the first visit. After that it is as the reader left it.
    .PARAMETER NoLauncher
        No button: only the list, and Set-UDChecklist -Open once the reader closed it.
    .PARAMETER AllowManual
        The reader can tick every item by hand.
    .PARAMETER HideWhenComplete
        Goes away once everything is done.
    .PARAMETER Version
        A new value shows it again to everyone, such as after a change: '2' or '2027-01'.
    .PARAMETER Storage
        Where it is remembered: LocalStorage (without it), the reader's browser on this device, or None.
    .PARAMETER StorageKey
        Keeps people apart who share one browser, such as $User. It is part of the name in the browser's storage.
        An empty one, such as $User without a sign-in, warns and keeps nobody apart.
    .PARAMETER OnItemComplete
        Runs when an item is done. $EventData has id, item, completed (the names), done and total.
    .PARAMETER OnComplete
        Runs when everything is done, with the same $EventData and no item.
    .PARAMETER Locale
        The language of the module's own texts, such as de-DE. Without it, the browser's. English and German are built in.
    .PARAMETER Labels
        Texts to replace: checklist, close, checklistProgress ('{done} of {total}'), launcherProgress, markDone and itemDone (for screen readers).
    .PARAMETER ClassName
        A CSS class for the list and its button.
    .PARAMETER Style
        CSS for the element around both.
    .EXAMPLE
        New-UDChecklist -Id 'firstSteps' -Open -HideWhenComplete -Items {
            New-UDChecklistItem -Title 'Take the tour' -Text 'Half a minute' -Tour 'welcome'
            New-UDChecklistItem -Name 'order' -Title 'Order your first machine' -Href '/orders' -NoAutoComplete
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, Position = 1)][object]$Items,
        [string]$Title,
        [string]$Text,
        [string]$LauncherText,
        [string]$CompleteTitle,
        [string]$CompleteText,
        [string]$CompleteLauncherText,
        [ValidateSet('BottomRight', 'BottomLeft', 'TopRight', 'TopLeft')][string]$Position,
        [ValidateRange(0, [int]::MaxValue)][int]$OffsetX,
        [ValidateRange(0, [int]::MaxValue)][int]$OffsetY,
        [switch]$Open,
        [switch]$NoLauncher,
        [switch]$AllowManual,
        [switch]$HideWhenComplete,
        [string]$Version,
        [ValidateSet('LocalStorage', 'None')][string]$Storage,
        [string]$StorageKey,
        [Endpoint]$OnItemComplete,
        [Endpoint]$OnComplete,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style
    )
    Assert-UDTourLabel -Command 'New-UDChecklist' -Labels $Labels -Known 'checklist', 'close', 'checklistProgress', 'launcherProgress', 'markDone', 'itemDone'
    $parts = Get-UDTourPart -InputObject $Items -Kind checklistItem -Hint 'New-UDChecklist: -Items takes the items of New-UDChecklistItem.'
    if (-not $parts.Count) { Stop-UDTourCommand -Id 'Parts' -Message 'New-UDChecklist: -Items has no item.' }
    Assert-UDTourName -Command 'New-UDChecklist' -Name $parts.name
    $component = New-UDTourComponent -Type 'ud-checklist' -Id $Id
    Add-UDTourProp -Component $component -Bound $PSBoundParameters -Name Title, Text, LauncherText, CompleteTitle, CompleteText, CompleteLauncherText, Position, OffsetX, OffsetY, Open, NoLauncher, AllowManual, HideWhenComplete, Version, Storage, StorageKey, Locale, Labels, ClassName, Style -Endpoint OnItemComplete, OnComplete -Cmdlet $PSCmdlet
    $component.items = Register-UDTourPartEndpoint -Component $component -Part $parts -Name onClick -Prefix item -Cmdlet $PSCmdlet
    $component
}

function New-UDTour {
    <#
    .SYNOPSIS
        A guided tour: windows that explain the app, one component after another.
    .DESCRIPTION
        The command shows nothing by itself. Put it anywhere on the page, or in the app's header when its steps are on
        several pages. It starts with -AutoStart, with Start-UDTour or from a checklist or a hint.
        Get-UDElement returns id, active, state (running, finished, closed, stopped), step, index and count.
    .PARAMETER Id
        The tour's name: for Start-UDTour, and what the browser remembers it by. Keep it when the app changes.
    .PARAMETER Steps
        The steps from New-UDTourStep, or a script block that returns them.
    .PARAMETER AutoStart
        Starts by itself for a reader who has not seen it, on the page of its first step. A tour closed early
        counts as seen.
    .PARAMETER AutoStartDelay
        How long to wait before that, in milliseconds.
    .PARAMETER RepeatUntilFinished
        With -AutoStart: a tour closed early comes back on the next visit, at the step where the reader left.
    .PARAMETER Version
        A new value shows it again to everyone, such as after a change: '2' or '2027-01'.
    .PARAMETER Storage
        Where it is remembered: LocalStorage (without it), the reader's browser on this device, or None.
    .PARAMETER StorageKey
        Keeps people apart who share one browser, such as $User. It is part of the name in the browser's storage.
        An empty one, such as $User without a sign-in, warns and keeps nobody apart.
    .PARAMETER OnStart
        Runs when the tour starts. $EventData has id, step (the step's -Name), index (from 0) and count.
    .PARAMETER OnStep
        Runs when a step shows, with the same $EventData.
    .PARAMETER OnFinish
        Runs when the reader reached the end. $EventData also has reason: finished.
    .PARAMETER OnClose
        Runs when the tour ended early. reason is close, escape, overlay (a click beside it),
        page (the reader went to another page) or stopped (Stop-UDTour, another tour or a highlight).
    .PARAMETER Buttons
        The buttons to show. An empty list shows none; the step then needs -AdvanceOn or Step-UDTour.
    .PARAMETER HideProgress
        Leaves out "2 of 5".
    .PARAMETER NoClose
        The reader cannot leave early: no close button, no Escape. Use it with care, and without steps with
        -Instruction or -OnCheck at an element that can go away: the reader may be stuck there.
    .PARAMETER NoKeyboard
        The arrow keys and Escape do nothing. Tab and Enter still work.
    .PARAMETER OverlayClick
        What a click on the dimmed page does: None (without it), Next or Close.
    .PARAMETER LockScroll
        The reader cannot scroll the page during the tour.
    .PARAMETER SmoothScroll
        The page glides to the next element instead of jumping.
    .PARAMETER NoAnimation
        The light and the window change without motion. A reader who asked the system for less motion never sees any.
    .PARAMETER Duration
        How long the light takes to the next element, in milliseconds.
    .PARAMETER Side
        For all steps without their own: Top, Right, Bottom (without it), Left or Over.
    .PARAMETER Align
        For all steps without their own: Start (without it), Center or End.
    .PARAMETER Interaction
        For all steps without their own: see New-UDTourStep.
    .PARAMETER ScrollTo
        For all steps without their own: Center, Start, End, Nearest or None.
    .PARAMETER Focus
        For all steps without their own: see New-UDTourStep.
    .PARAMETER WaitForElement
        How long to wait for an element that is not on the page yet, in milliseconds: 10000 without it.
        0 does not wait.
    .PARAMETER WhenMissing
        For all steps without their own: see New-UDTourStep.
    .PARAMETER AdvanceDelay
        For all steps without their own: see New-UDTourStep.
    .PARAMETER OverlayColor
        The colour over the rest of the page. Without it, the app's --psu-tour-overlay.
    .PARAMETER OverlayOpacity
        How strongly it covers the page, from 0 to 1.
    .PARAMETER StagePadding
        The space around the element, in pixels.
    .PARAMETER StageRadius
        The radius of its corners, in pixels.
    .PARAMETER PopoverOffset
        The space between the element and the window, in pixels.
    .PARAMETER Locale
        The language of the module's own texts, such as de-DE. Without it, the browser's. English and German are built in.
    .PARAMETER Labels
        Texts to replace: next, previous, done, close, progress ('{current} of {total}'), actionNeeded, waiting,
        checkFailed.
    .PARAMETER ClassName
        A CSS class for the window.
    .PARAMETER Style
        CSS for the window, such as @{ maxWidth = '480px' }.
    .EXAMPLE
        New-UDTour -Id 'welcome' -AutoStart -Steps {
            New-UDTourStep -Title 'Welcome' -Text 'Three steps, half a minute.'
            New-UDTourStep -Element 'search' -Title 'Search' -Text 'Finds a machine by name or address.'
            New-UDTourStep -Element 'newOrder' -Title 'Order' -Instruction 'Click New order.' -AdvanceOn Click
        }
    .EXAMPLE
        New-UDButton -Text 'Show me around' -OnClick { Start-UDTour -Id 'welcome' }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [Parameter(Mandatory, Position = 1)][object]$Steps,
        [switch]$AutoStart,
        [ValidateRange(0, [int]::MaxValue)][int]$AutoStartDelay,
        [switch]$RepeatUntilFinished,
        [string]$Version,
        [ValidateSet('LocalStorage', 'None')][string]$Storage,
        [string]$StorageKey,
        [Endpoint]$OnStart,
        [Endpoint]$OnStep,
        [Endpoint]$OnFinish,
        [Endpoint]$OnClose,
        [AllowEmptyCollection()][ValidateSet('Next', 'Previous', 'Close')][string[]]$Buttons,
        [switch]$HideProgress,
        [switch]$NoClose,
        [switch]$NoKeyboard,
        [ValidateSet('None', 'Next', 'Close')][string]$OverlayClick,
        [switch]$LockScroll,
        [switch]$SmoothScroll,
        [switch]$NoAnimation,
        [ValidateRange(0, [int]::MaxValue)][int]$Duration,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left', 'Over')][string]$Side,
        [ValidateSet('Start', 'Center', 'End')][string]$Align,
        [ValidateSet('Element', 'Hover', 'None', 'Page')][string]$Interaction,
        [ValidateSet('Center', 'Start', 'End', 'Nearest', 'None')][string]$ScrollTo,
        [ValidateSet('Popover', 'Element', 'None')][string]$Focus,
        [ValidateRange(0, [int]::MaxValue)][int]$WaitForElement,
        [ValidateSet('Show', 'Skip', 'Previous', 'PreviousAction')][string]$WhenMissing,
        [ValidateRange(0, [int]::MaxValue)][int]$AdvanceDelay,
        [string]$OverlayColor,
        [ValidateRange(0.0, 1.0)][double]$OverlayOpacity,
        [ValidateRange(0, [int]::MaxValue)][int]$StagePadding,
        [ValidateRange(0, [int]::MaxValue)][int]$StageRadius,
        [ValidateRange(0, [int]::MaxValue)][int]$PopoverOffset,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [hashtable]$Labels,
        [string]$ClassName,
        [hashtable]$Style
    )
    Assert-UDTourLabel -Command 'New-UDTour' -Labels $Labels -Known 'next', 'previous', 'done', 'close', 'progress', 'actionNeeded', 'waiting', 'checkFailed'
    if ($NoClose -and ($OverlayClick -eq 'Close' -or 'Close' -in $Buttons)) { Stop-UDTourCommand -Id 'NoClose' -Message 'New-UDTour: -NoClose excludes -OverlayClick Close and -Buttons Close.' }
    if (-not $AutoStart) {
        foreach ($parameter in 'RepeatUntilFinished', 'AutoStartDelay') {
            if ($PSBoundParameters.ContainsKey($parameter)) { Stop-UDTourCommand -Id 'AutoStart' -Message "New-UDTour: -$parameter needs -AutoStart." }
        }
    }
    $parts = Get-UDTourPart -InputObject $Steps -Kind tourStep -Hint 'New-UDTour: -Steps takes the steps of New-UDTourStep.'
    if (-not $parts.Count) { Stop-UDTourCommand -Id 'Parts' -Message 'New-UDTour: -Steps has no step.' }
    if ($NoClose -and 'Close' -in $parts.buttons) { Stop-UDTourCommand -Id 'NoClose' -Message 'New-UDTour: -NoClose excludes a step with -Buttons Close.' }
    Assert-UDTourName -Command 'New-UDTour' -Name $parts.name
    $component = New-UDTourComponent -Type 'ud-tour' -Id $Id
    Add-UDTourProp -Component $component -Bound $PSBoundParameters -Name AutoStart, AutoStartDelay, RepeatUntilFinished, Version, Storage, StorageKey, Buttons, HideProgress, NoClose, NoKeyboard, OverlayClick, LockScroll, SmoothScroll, NoAnimation, Duration, Side, Align, Interaction, ScrollTo, Focus, WaitForElement, WhenMissing, AdvanceDelay, OverlayColor, OverlayOpacity, StagePadding, StageRadius, PopoverOffset, Locale, Labels, ClassName, Style -Endpoint OnStart, OnStep, OnFinish, OnClose -Cmdlet $PSCmdlet
    $component.steps = Register-UDTourPartEndpoint -Component $component -Part $parts -Name onCheck, onEnter -Prefix step -Cmdlet $PSCmdlet
    $component
}

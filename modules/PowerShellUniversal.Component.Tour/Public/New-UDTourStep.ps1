function New-UDTourStep {
    <#
    .SYNOPSIS
        One step of a guided tour.
    .DESCRIPTION
        A step points at a component of the page and says something about it. With -AdvanceOn the reader does it
        in the app: clicks the button, chooses the value.
    .PARAMETER Text
        What the step says. A line break stays; HTML is shown as text.
    .PARAMETER Title
        The heading of the step.
    .PARAMETER Element
        What the step points at: the -Id of a PSU component, or a CSS selector such as '.MuiAppBar-root'.
        An -Id is looked up first. With none on the page, a text with a space or one of # . [ ] > : is tried as a selector.
        Without it, the window stands in the middle of the page. New-UDDynamic has no element of its own: name a component in it.
    .PARAMETER Name
        The step's name, for Start-UDTour -Step and in $EventData.step. -RepeatUntilFinished finds the step by it when the steps have changed.
    .PARAMETER Content
        PSU components below the text, such as a picture or a link.
    .PARAMETER Page
        The page of the app the step is on, such as '/orders', without the app's own address. The tour opens it.
    .PARAMETER Side
        Where the window stands beside the element: Top, Right, Bottom (without it), Left, or Over it. It moves when
        there is no room.
    .PARAMETER Align
        Which edge of the element the window lines up with: Start (without it), Center or End.
    .PARAMETER Buttons
        The buttons to show. An empty list shows none; the step then needs -AdvanceOn or Step-UDTour.
    .PARAMETER DisabledButtons
        Buttons that are there but do nothing.
    .PARAMETER NextText
        The text of the button to the next step.
    .PARAMETER PreviousText
        The text of the button to the step before.
    .PARAMETER DoneText
        The text of the button when this is the last step.
    .PARAMETER Instruction
        What the reader has to do now, such as 'Click New order'. "Next" then waits until it is done:
        -AdvanceOn in the browser, or Step-UDTour from a script.
    .PARAMETER AdvanceOn
        What the reader does at the element to go on. Change also sees a choice in PSU's lists and date pickers.
    .PARAMETER ExpectedValue
        The values that are right, in any case. A checkbox or switch has 'true' or 'false', a list or a radio
        group the text it shows or its value.
    .PARAMETER ExpectedPattern
        A regular expression the value has to match, in any case, such as '^SRV-\d+$'. The browser reads it, so
        write it as for JavaScript.
    .PARAMETER Key
        With -AdvanceOn KeyPress, the key that counts, such as Enter. Without it, any key but Tab, Escape, Shift and
        their like.
    .PARAMETER RequireAction
        The reader has to do what -AdvanceOn names once, also when the element holds the expected value already.
        Without it, such a step asks for nothing. The same choice counts again, a text has to be typed anew. With
        -ExpectedValue 'true', a ticked box has to be unticked first, so say so in -Instruction. Without -Instruction,
        the window says to do the step in the page. A step the reader did and went back to on the same page asks for
        nothing.
    .PARAMETER Strict
        Counts only an action the reader really made, not one a script on the page fired.
    .PARAMETER Feedback
        What the window says when the value is wrong or the reader clicks elsewhere.
    .PARAMETER OnCheck
        Runs before the tour leaves the step for the next one. $EventData has id, step, index, count and value.
        Return $false, or a text that says why, and the reader stays. It does not run when the element did not come.
    .PARAMETER OnEnter
        Runs before the step shows, such as to open a tab or a modal the step points into. $EventData as in -OnCheck,
        without value.
    .PARAMETER Interaction
        What the reader can use meanwhile: Element (the element itself, without it), Hover (the element
        shows its tooltip but takes no click), None, or Page (everything).
    .PARAMETER AllowElement
        More elements the reader can use during the step, as in -Element. PSU's opened lists always work.
    .PARAMETER ScrollTo
        Where the element comes to rest when the page scrolls to it: Center, Start, End or Nearest. None does not
        scroll.
    .PARAMETER Focus
        What gets the keyboard focus: Popover (the window, without it), Element, or None.
    .PARAMETER WaitForElement
        How long to wait for an element that is not on the page yet, in milliseconds: 10000 without it.
        0 does not wait.
    .PARAMETER WhenMissing
        When the element does not come: Show (the window in the middle of the page, with Next), Skip the step,
        go back to the Previous step, or to the PreviousAction step, whose action opens the element.
    .PARAMETER AdvanceDelay
        How long an action step shows that it is done before the tour goes on, in milliseconds.
    .PARAMETER ClassName
        A CSS class for the window.
    .PARAMETER Style
        CSS for the window, such as @{ maxWidth = '480px' }.
    .EXAMPLE
        New-UDTourStep -Element 'newOrder' -Title 'Order something' -Text 'Every order starts here.' -Side Left
    .EXAMPLE
        New-UDTourStep -Element 'site' -Title 'Site' -Instruction 'Choose Berlin.' -AdvanceOn Change -ExpectedValue 'Berlin' -Feedback 'Please choose Berlin.'
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Position = 1)][string]$Text,
        [Parameter(Position = 0)][string]$Title,
        [ValidateNotNullOrEmpty()][string]$Element,
        [ValidateNotNullOrEmpty()][string]$Name,
        [scriptblock]$Content,
        [ValidatePattern('^/')][string]$Page,
        [ValidateSet('Top', 'Right', 'Bottom', 'Left', 'Over')][string]$Side,
        [ValidateSet('Start', 'Center', 'End')][string]$Align,
        [AllowEmptyCollection()][ValidateSet('Next', 'Previous', 'Close')][string[]]$Buttons,
        [ValidateSet('Next', 'Previous', 'Close')][string[]]$DisabledButtons,
        [string]$NextText,
        [string]$PreviousText,
        [string]$DoneText,
        [string]$Instruction,
        [ValidateSet('Click', 'DoubleClick', 'RightClick', 'Input', 'Change', 'Focus', 'Leave', 'KeyPress', 'Submit')][string[]]$AdvanceOn,
        [string[]]$ExpectedValue,
        [string]$ExpectedPattern,
        [string]$Key,
        [switch]$RequireAction,
        [switch]$Strict,
        [string]$Feedback,
        [Endpoint]$OnCheck,
        [Endpoint]$OnEnter,
        [ValidateSet('Element', 'Hover', 'None', 'Page')][string]$Interaction,
        [string[]]$AllowElement,
        [ValidateSet('Center', 'Start', 'End', 'Nearest', 'None')][string]$ScrollTo,
        [ValidateSet('Popover', 'Element', 'None')][string]$Focus,
        [ValidateRange(0, [int]::MaxValue)][int]$WaitForElement,
        [ValidateSet('Show', 'Skip', 'Previous', 'PreviousAction')][string]$WhenMissing,
        [ValidateRange(0, [int]::MaxValue)][int]$AdvanceDelay,
        [string]$ClassName,
        [hashtable]$Style
    )
    if (-not ($Title -or $Text -or $Content)) { Stop-UDTourCommand -Id 'Step' -Message 'New-UDTourStep: a step needs -Title, -Text or -Content.' }
    if ($AdvanceOn -and -not $Element) { Stop-UDTourCommand -Id 'Step' -Message 'New-UDTourStep: -AdvanceOn needs -Element, the component the reader uses.' }
    foreach ($parameter in 'ExpectedValue', 'ExpectedPattern', 'Key', 'RequireAction', 'Strict', 'AdvanceDelay') {
        if ($PSBoundParameters.ContainsKey($parameter) -and -not $AdvanceOn) { Stop-UDTourCommand -Id 'Step' -Message "New-UDTourStep: -$parameter needs -AdvanceOn." }
    }
    if ($Key -and 'KeyPress' -notin $AdvanceOn) { Stop-UDTourCommand -Id 'Step' -Message 'New-UDTourStep: -Key needs -AdvanceOn KeyPress.' }
    if ($ExpectedValue -and $ExpectedPattern) { Stop-UDTourCommand -Id 'Step' -Message 'New-UDTourStep: give -ExpectedValue or -ExpectedPattern.' }
    if ($ExpectedPattern) { Assert-UDTourPattern -Pattern $ExpectedPattern }
    $step = @{ part = 'tourStep' }
    Add-UDTourProp -Component $step -Bound $PSBoundParameters -Name Text, Title, Element, Name, Page, Side, Align, Buttons, DisabledButtons, NextText, PreviousText, DoneText, Instruction, AdvanceOn, ExpectedValue, ExpectedPattern, Key, RequireAction, Strict, Feedback, Interaction, AllowElement, ScrollTo, Focus, WaitForElement, WhenMissing, AdvanceDelay, ClassName, Style
    if ($Content) { $step.content = @(& $Content) }
    # New-UDTour registers them, since only its own props reach PSU as endpoints
    if ($OnCheck) { $step.onCheck = $OnCheck }
    if ($OnEnter) { $step.onEnter = $OnEnter }
    $step
}

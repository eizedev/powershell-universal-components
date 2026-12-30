function Step-UDTour {
    <#
    .SYNOPSIS
        Leads a running tour to its next step.
    .DESCRIPTION
        For what only the server knows, such as a saved form: the step waits with -Instruction, and the script goes on
        after its work. Does nothing while the tour does not run, or while a script of -OnEnter still runs.
        Checks neither the value of the step nor its -OnCheck: those are for a reader who goes on.
        A check that still runs is waited for, and its answer then does not count.
    .PARAMETER Id
        The -Id of New-UDTour.
    .PARAMETER From
        Goes on only when the tour is at the step with this -Name.
    .EXAMPLE
        New-UDForm -Id 'order' -Content { New-UDTextbox -Id 'name' } -OnSubmit {
            Save-Order $EventData
            Step-UDTour -Id 'welcome' -From 'saveOrder'
        }
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [ValidateNotNullOrEmpty()][string]$From
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Next step')) { Send-UDTourCommand -Id $Id -Action next -Value ($From ? @{ from = $From } : @{}) }
}

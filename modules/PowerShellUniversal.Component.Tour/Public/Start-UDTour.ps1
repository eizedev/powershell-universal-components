function Start-UDTour {
    <#
    .SYNOPSIS
        Starts a guided tour on the reader's page.
    .DESCRIPTION
        Also a tour the reader has already seen. The tour's New-UDTour has to be on the page. One tour runs at a time:
        another one that runs, or a highlight, ends.
    .PARAMETER Id
        The -Id of New-UDTour.
    .PARAMETER Step
        The -Name of the step to start with.
    .EXAMPLE
        New-UDButton -Text 'Show me around' -OnClick { Start-UDTour -Id 'welcome' }
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Id,
        [ValidateNotNullOrEmpty()][string]$Step
    )
    if ($PSCmdlet.ShouldProcess($Id, 'Start tour')) { Send-UDTourCommand -Id $Id -Action start -Value ($Step ? @{ step = $Step } : @{}) }
}

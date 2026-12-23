function Set-UDSurvey {
    <#
    .SYNOPSIS
        Changes a survey on the page: answers, step, messages at fields, or loads its lists again.
    .DESCRIPTION
        For a script outside the form, such as a button that fills it. The rest of the form stays as it is.
    .PARAMETER Id
        The survey's -Id.
    .PARAMETER Context
        Answers to set, by field name. Fields that are not named keep their answer. $null clears
        one, switches a Switch off and gives a repeating group its smallest number of new entries.
        This command does not know the form: everything named here goes to the browser, which leaves out
        what the form does not use. Select the fields first when a row holds more than the reader may see.
    .PARAMETER ActiveStep
        The name of the step to show.
    .PARAMETER FieldError
        Messages at fields, from New-UDSurveyError.
    .PARAMETER ReloadOptions
        Loads all lists of the form again. Answers stay while the new list offers them.
    .EXAMPLE
        New-UDButton -Text 'Use my last order' -OnClick { Set-UDSurvey -Id order -Context (Get-LastOrder -User $User) }
    .OUTPUTS
        None.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([void])]
    param(
        [Parameter(Mandatory)][string]$Id,
        [AllowNull()][object]$Context,
        [string]$ActiveStep,
        [object[]]$FieldError,
        [switch]$ReloadOptions
    )
    $command = [ordered]@{}
    # JSON text: PSU would change the case of the field names inside an object
    if ($PSBoundParameters.ContainsKey('Context')) { $command.context = ConvertTo-UDSurveyContext $Context }
    if ($ActiveStep) { $command.activeStep = $ActiveStep }
    if ($FieldError) {
        foreach ($item in $FieldError) { if ($item -isnot [System.Collections.IDictionary] -or $item['type'] -ne 'ud-survey-error') { Stop-UDSurvey -Id 'FieldError' -Message '-FieldError takes the output of New-UDSurveyError.' } }
        $command.fieldError = @($FieldError)
    }
    if ($ReloadOptions) { $command.reloadOptions = $true }
    if (-not $command.Count) { Stop-UDSurvey -Id 'Nothing' -Message 'Give -Context, -ActiveStep, -FieldError or -ReloadOptions.' }
    # a new value each time, so the same call twice works twice
    $command.id = [guid]::NewGuid().ToString()
    if ($PSCmdlet.ShouldProcess($Id, 'Change survey')) {
        Set-UDElement -Id $Id -Properties @{ command = ConvertTo-Json -InputObject $command -Depth 30 -Compress }
    }
}

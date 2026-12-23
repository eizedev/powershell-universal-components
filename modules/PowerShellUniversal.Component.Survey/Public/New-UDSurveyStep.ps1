function New-UDSurveyStep {
    <#
    .SYNOPSIS
        One step of a survey.
    .PARAMETER Name
        The step's name: $EventData.CurrentStep in the survey's scripts. Default: step1, step2, ...
    .PARAMETER Label
        The title above the fields and in the progress bar.
    .PARAMETER Content
        New-UDSurveyField and New-UDSurveyGroup.
    .PARAMETER VisibleIf
        Leaves the step out while the condition does not hold, e.g. { $Context.kind -eq 'database' }. No
        script receives its answers then. See New-UDSurveyField -VisibleIf.
    .EXAMPLE
        New-UDSurveyStep -Label Storage -VisibleIf { $Context.kind -eq 'database' } -Content {
            New-UDSurveyField -Name size -Label 'Size in GB' -Type Number -Minimum 10
        }
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDSurvey.Step)
    #>
    # returns an object; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [ValidateScript({ Test-UDSurveyName $_ })][string]$Name,
        [string]$Label,
        [Parameter(Mandatory)][scriptblock]$Content,
        [AllowNull()][object]$VisibleIf
    )
    $children = @(Get-UDSurveyContent -Content $Content -Kind Group, Field -Command 'New-UDSurveyStep')
    $definition = [ordered]@{ name = $Name; title = $Label; navigationTitle = $Label; visibleIf = ConvertTo-UDSurveyCondition $VisibleIf; elements = @($children.Definition) }
    New-UDSurveyElement -Kind Step -Definition $definition -Lists (Join-UDSurveyList -Element $children)
}

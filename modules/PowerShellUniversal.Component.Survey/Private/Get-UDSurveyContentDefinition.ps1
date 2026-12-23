function Get-UDSurveyContentDefinition {
    <#
    .SYNOPSIS
        A form built with the commands as one checked SurveyJS definition and its list scripts.
    .PARAMETER Content
        -Content of New-UDSurvey: steps, or groups and fields for a form of one step.
    .EXAMPLE
        Get-UDSurveyContentDefinition -Content { New-UDSurveyField -Name host }
    .OUTPUTS
        System.Management.Automation.PSCustomObject with Definition (ordered dictionary), Lists and Info
        (Get-UDSurveyDefinitionInfo).
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][scriptblock]$Content)

    $elements = @(Get-UDSurveyContent -Content $Content -Kind Step, Group, Field -Command 'New-UDSurvey')
    $steps = @($elements | Where-Object { $_.PSObject.TypeNames -contains 'UDSurvey.Step' })
    if (-not $steps.Count) { $steps = @(New-UDSurveyElement -Kind Step -Definition ([ordered]@{ name = ''; elements = @($elements.Definition) }) -Lists (Join-UDSurveyList -Element $elements)) }
    elseif ($steps.Count -ne $elements.Count) { Stop-UDSurvey -Id 'Content' -Message 'New-UDSurvey -Content: put every field and group into a New-UDSurveyStep, or use no steps at all.' }
    $number = 0
    $pages = foreach ($step in $steps) {
        $number++
        $page = [ordered]@{ name = "step$number" }
        foreach ($key in $step.Definition.Keys) { if ($step.Definition[$key]) { $page[$key] = $step.Definition[$key] } }
        $page
    }
    $definition = [ordered]@{ pages = @($pages) }
    $info = Get-UDSurveyDefinitionInfo -Definition (ConvertTo-Json -InputObject $definition -Depth 40 -Compress)
    Assert-UDSurveyCondition -Info $info
    [pscustomobject]@{ Definition = $definition; Lists = (Join-UDSurveyList -Element $steps); Info = $info }
}

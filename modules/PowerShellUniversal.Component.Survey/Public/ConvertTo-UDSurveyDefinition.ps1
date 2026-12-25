function ConvertTo-UDSurveyDefinition {
    <#
    .SYNOPSIS
        The SurveyJS JSON of a form built with the commands, to store, share or edit it.
    .DESCRIPTION
        New-UDSurvey -Definition shows the same form from the JSON. A definition holds no PowerShell: a
        warning names the list scripts, which -LoadOptions of New-UDSurvey takes by field name.
    .PARAMETER Content
        What New-UDSurvey takes as -Content.
    .EXAMPLE
        ConvertTo-UDSurveyDefinition -Content { New-UDSurveyField -Name host -Required } | Set-Content ./form.json
    .OUTPUTS
        System.String: the definition as JSON text.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][scriptblock]$Content)

    $form = Get-UDSurveyContentDefinition -Content $Content
    if ($form.Lists.Count) {
        $names = $form.Lists.Keys | Sort-Object
        Write-Warning ('The definition holds no list scripts. Give them to New-UDSurvey: -LoadOptions @{{ {0} }}. Their -DependsOn, -ValueProperty and -LabelProperty belong there too.' -f (($names | ForEach-Object { ($_.Contains('.') ? "'$_'" : $_) + ' = { ... }' }) -join '; '))
    }
    ConvertTo-Json -InputObject $form.Definition -Depth 40
}

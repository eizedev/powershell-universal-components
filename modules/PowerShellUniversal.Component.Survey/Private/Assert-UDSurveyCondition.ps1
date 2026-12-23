function Assert-UDSurveyCondition {
    <#
    .SYNOPSIS
        Checks that the conditions of a form built with the commands name fields it has.
    .DESCRIPTION
        In the browser a misspelt name is only an empty field, and the condition never holds. Also stops
        on -contains with a field that holds one value: PowerShell compares there, SurveyJS would search
        the text.
    .PARAMETER Info
        Get-UDSurveyDefinitionInfo's result.
    .EXAMPLE
        Assert-UDSurveyCondition -Info $info
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][pscustomobject]$Info)

    foreach ($expression in $Info.Expressions) {
        # texts in quotes may hold braces of their own
        $text = $expression.Text -replace '''(?>(?:\\[''"]|[^''])*)''', "''"
        foreach ($match in [regex]::Matches($text, '\{#?(?<panel>panel\.)?(?<name>[^{}.\[]+)[^{}]*\}(?<contains>\s+(not)?contains\s)?')) {
            $name = $match.Groups['name'].Value
            if (-not $match.Groups['panel'].Success -and $name -in 'panel', 'parentPanel', 'item', 'row', 'survey', 'page') { continue }
            $group = $match.Groups['panel'].Success ? $expression.Group : ''
            if ($match.Groups['panel'].Success -and -not $group) { Stop-UDSurvey -Id 'Condition' -Message ('A condition of {0} uses $Item.{1}, but {0} is in no repeating group. Use $Context.{1}.' -f $expression.Owner, $name) }
            $field = $Info.Elements | Where-Object { $_.IsField -and $_.Name -eq $name -and [string]$_.Group -eq $group } | Select-Object -First 1
            if (-not $field) {
                $inner = $Info.Elements | Where-Object { $_.IsField -and $_.Name -eq $name -and $_.Group } | Select-Object -First 1
                $hint = if ($inner -and $expression.Group -eq $inner.Group) { ' Inside the group {0} it is $Item.{1}.' -f $inner.Group, $name } elseif ($inner) { ' It is a field of the repeating group {0}, which has one per entry.' -f $inner.Group }
                Stop-UDSurvey -Id 'Condition' -Message ('A condition of {0} names the field {1}, which the form does not have.{2}' -f $expression.Owner, $name, $hint)
            }
            if ($match.Groups['contains'].Success -and $field.Type -notin 'tagbox', 'checkbox') { Stop-UDSurvey -Id 'Condition' -Message ('A condition of {0} uses -contains with {1}, which holds one value. Use -eq, or -in for a fixed list.' -f $expression.Owner, $name) }
        }
    }
}

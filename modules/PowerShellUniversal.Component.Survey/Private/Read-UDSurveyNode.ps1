function Read-UDSurveyNode {
    <#
    .SYNOPSIS
        Checks one object of a definition and everything below it, and collects its fields.
    .DESCRIPTION
        Follows definition-keys.json: which keys the object's class has, which of them hold other
        objects and which hold expressions.
    .PARAMETER Node
        The object, from ConvertFrom-Json -AsHashtable.
    .PARAMETER Class
        Its class.
    .PARAMETER Path
        Its place in the JSON, e.g. pages[0].elements[1].
    .PARAMETER Result
        Get-UDSurveyDefinitionInfo's result, which this function fills.
    .PARAMETER Group
        The repeating group around the object, if any.
    .PARAMETER Place
        Where its answers stand among those of the form (Add-UDSurveyAnswerName).
    .PARAMETER CellType
        For a column: the cell type of its matrix.
    .EXAMPLE
        Read-UDSurveyNode -Node $definition -Class survey -Path '' -Result $result
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$Node,
        [Parameter(Mandatory)][string]$Class,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Path,
        [Parameter(Mandatory)][pscustomobject]$Result,
        [string]$Group,
        [string]$Place = '',
        [string]$CellType
    )
    $keys = Get-UDSurveyClassKey -Class $Class
    if ($Class -eq 'matrixdropdowncolumn') {
        $cell = $Node['cellType'] -and $Node['cellType'] -ne 'default' ? [string]$Node['cellType'] : $CellType
        if ($Script:DefinitionKeys.elements -ccontains $cell) { $keys = $keys.Clone(); foreach ($pair in (Get-UDSurveyClassKey -Class $cell).GetEnumerator()) { $keys[$pair.Key] = $pair.Value } }
    }
    # what SurveyJS has and this module does not; a matrix or a column names the type of its cells
    $missing = @{ file = 'files cannot be uploaded with this module yet'; richtext = 'the rich text field does not work with this module yet; use the type "comment"' }
    if ($missing[[string]$Node['cellType']]) { $Result.Problems.Add(('{0}: {1}.' -f $Path, $missing[[string]$Node['cellType']])) }
    if ($Class -eq 'page') { $Result.Steps.Add([string]$Node['name']) }
    if ($Script:DefinitionKeys.elements -ccontains $Class -and $Node['name']) {
        $Result.Elements.Add([pscustomobject]@{ Name = [string]$Node['name']; Type = $Class; Group = $Group; Path = $Path; HasChoices = $keys.ContainsKey('choicesByUrl'); IsField = ($Class -notin 'panel', 'html', 'image') })
    }
    $below = $Class -eq 'paneldynamic' -or $keys.ContainsKey('detailElements') ? ($Group ? "$Group/" : '') + $Node['name'] : $Group
    $answers = Read-UDSurveyAnswerName -Node $Node -Class $Class -Place $Place -Names $Result.Names
    foreach ($key in @($Node.Keys)) {
        $keyPath = $Path ? "$Path.$key" : $key
        if ($key -ceq 'type' -and $Class -eq 'matrixdropdowncolumn') { $Result.Problems.Add(('{0}: a column names the type of its cells with "cellType".' -f $keyPath)); continue }
        if ($key -ceq 'type' -or ($Class -eq 'survey' -and $key -ceq '$schema')) { continue }
        if (-not $keys.ContainsKey($key)) {
            $close = @($keys.Keys | Where-Object { $_ -eq $key })
            $Result.Problems.Add(('{0}: SurveyJS knows no key "{1}" here.{2}' -f $keyPath, $key, ($close ? " Did you mean ""$($close[0])""?" : '')))
            continue
        }
        # the module has no component of the app's own; the browser takes them out (Components/definition.js)
        if ($key -cin 'itemComponent', 'inputFieldComponent') { $Result.Ignored.Add($keyPath); continue }
        $holds = $keys[$key]
        # the text of an option, a row or a column without a value is its value
        $means = $key -ceq 'text' -and $keys.ContainsKey('value') -and -not $Node.Contains('value') ? 'value' : $key
        $problem = Get-UDSurveyKeyProblem -Key $means -Value $Node[$key]
        if ($problem) { $Result.Problems.Add(('{0}: {1}.' -f $keyPath, $problem)); continue }
        if ($holds -eq '?') {
            $text = [string]$Node[$key]
            if ([string]::IsNullOrWhiteSpace($text)) { continue }
            $Result.Expressions.Add([pscustomobject]@{ Path = $keyPath; Text = $text; Group = $Group; Owner = [string]$Node['name'] })
            $problem = Get-UDSurveyExpressionProblem -Expression $text
            if ($problem) { $Result.Problems.Add(('{0}: the expression {1}: {2}' -f $keyPath, $problem, $text)) }
        }
        elseif ($Class -eq 'regexvalidator' -and $key -ceq 'regex') {
            $problem = Get-UDSurveyPatternProblem -Pattern ([string]$Node[$key])
            if ($problem) { $Result.Problems.Add(('{0}: {1}' -f $keyPath, $problem)) }
        }
        elseif ($holds -eq '~') {
            # apps make options from data: a name in braces there must not send an answer of -Context to the browser
            if ($key -cne 'text' -or $Path -notmatch '(^|\.)(choices|rateValues)(\[\d+\])?$') { $Result.Texts.Add($Node[$key]) }
        }
        elseif ($holds) {
            $isList = $Node[$key] -is [System.Collections.IList]
            $index = 0
            foreach ($child in $Node[$key]) {
                $childPath = $isList ? "$keyPath[$index]" : $keyPath
                $index++
                # an option, a row or a column may be the bare value, or 'value|text'
                if ($child -isnot [System.Collections.IDictionary]) {
                    $problem = Get-UDSurveyKeyProblem -Key 'value' -Value $child
                    if ($problem) { $Result.Problems.Add(('{0}: {1}.' -f $childPath, $problem)) }
                    if ($key -cnotin 'choices', 'rateValues') { $Result.Texts.Add(("$child" -split '\|', 2)[1]) }
                    continue
                }
                $childClass = Get-UDSurveyChildClass -Node $child -Holds $holds
                if (-not $childClass) { $Result.Problems.Add(('{0}: SurveyJS knows no type "{1}" here.' -f $childPath, $child['type'])); continue }
                if ($missing[$childClass]) { $Result.Problems.Add(('{0}: {1}.' -f $childPath, $missing[$childClass])); continue }
                Read-UDSurveyNode -Node $child -Class $childClass -Path $childPath -Result $Result -Group $below -Place $answers -CellType ($Node['cellType'] ? [string]$Node['cellType'] : 'dropdown')
            }
        }
    }
}

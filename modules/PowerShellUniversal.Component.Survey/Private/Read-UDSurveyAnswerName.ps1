function Read-UDSurveyAnswerName {
    <#
    .SYNOPSIS
        Notes the names under which one object of a definition keeps answers.
    .PARAMETER Node
        The object, from ConvertFrom-Json -AsHashtable.
    .PARAMETER Class
        Its class.
    .PARAMETER Place
        Where its answers stand (Add-UDSurveyAnswerName).
    .PARAMETER Names
        Get-UDSurveyDefinitionInfo's Names, which this function fills.
    .EXAMPLE
        Read-UDSurveyAnswerName -Node $node -Class 'text' -Place '' -Names $result.Names
    .OUTPUTS
        System.String: the place of the answers of what the object holds.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$Node,
        [Parameter(Mandatory)][string]$Class,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Place,
        [Parameter(Mandatory)][AllowEmptyCollection()][System.Collections.Generic.Dictionary[string, object]]$Names
    )
    if ($Node['setToName']) { Add-UDSurveyAnswerName -Names $Names -Place '' -Name $Node['setToName'] }
    $isField = $Script:DefinitionKeys.elements -ccontains $Class -and $Class -notin 'panel', 'html', 'image'
    if (-not $isField -and $Class -notin 'matrixdropdowncolumn', 'multipletextitem', 'calculatedvalue') { return $Place }
    $name = $Node['valueName'] ? [string]$Node['valueName'] : [string]$Node['name']
    if (-not $name) { return $Place }
    Add-UDSurveyAnswerName -Names $Names -Place $Place -Name $name
    $below = $Place ? "$Place/$name" : $name
    # the entries of a list whose values are objects
    if ($Node['valuePropertyName']) { Add-UDSurveyAnswerName -Names $Names -Place $below -Name $Node['valuePropertyName'] }
    if ($Class -eq 'matrix') {
        # 'r1|Row one' is a value and its text
        foreach ($row in $Node['rows']) {
            $value = [string]($row -is [System.Collections.IDictionary] ? $row['value'] : ($row -split '\|')[0])
            if ($value) { Add-UDSurveyAnswerName -Names $Names -Place $below -Name $value }
        }
    }
    if ($Class -eq 'matrixdropdown') {
        Add-UDSurveyAnswerName -Names $Names -Place $below -Name '*'
        $below = "$below/*"
    }
    # a column and an item hold one value
    $Class -in 'paneldynamic', 'matrixdynamic', 'matrixdropdown', 'multipletext' ? $below : $Place
}

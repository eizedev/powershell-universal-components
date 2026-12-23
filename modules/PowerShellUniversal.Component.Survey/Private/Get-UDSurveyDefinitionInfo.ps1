function Get-UDSurveyDefinitionInfo {
    <#
    .SYNOPSIS
        Checks a definition and returns what New-UDSurvey needs to know about it.
    .DESCRIPTION
        Stops on text that is not JSON, on keys, types and functions SurveyJS does not know, on broken
        expressions, and on two fields of one name (names that differ only in case included).
    .PARAMETER Definition
        The definition as JSON text.
    .EXAMPLE
        (Get-UDSurveyDefinitionInfo -Definition $json).Steps
    .OUTPUTS
        System.Management.Automation.PSCustomObject with Steps, Elements, Expressions, Problems, Ignored
        (keys the form does not use), Texts
        (what SurveyJS fills answers into), and
        the names of the answers: Names (what the form holds) and Reads (what its texts and conditions
        use), both by the place of the answer (Add-UDSurveyAnswerName).
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][string]$Definition)

    try { $root = ConvertFrom-Json -InputObject $Definition -AsHashtable }
    catch { Stop-UDSurvey -Id 'DefinitionJson' -Message ('The definition is not valid JSON: {0}' -f $_.Exception.Message) }
    if ($root -isnot [System.Collections.IDictionary]) { Stop-UDSurvey -Id 'DefinitionJson' -Message 'The definition must be a JSON object with "pages" or "elements".' }
    $result = [pscustomobject]@{
        Steps = [System.Collections.Generic.List[string]]::new(); Elements = [System.Collections.Generic.List[object]]::new()
        Expressions = [System.Collections.Generic.List[object]]::new(); Problems = [System.Collections.Generic.List[string]]::new()
        Ignored = [System.Collections.Generic.List[string]]::new(); Texts = [System.Collections.Generic.List[object]]::new()
        Names = [System.Collections.Generic.Dictionary[string, object]]::new([StringComparer]::OrdinalIgnoreCase)
        Reads = [System.Collections.Generic.Dictionary[string, object]]::new([StringComparer]::OrdinalIgnoreCase)
    }
    Read-UDSurveyNode -Node $root -Class 'survey' -Path '' -Result $result
    if ($result.Problems.Count) {
        $more = $result.Problems.Count -gt 10 ? "`n... and $($result.Problems.Count - 10) more" : ''
        Stop-UDSurvey -Id 'Definition' -Message ("The definition of the survey has errors:`n{0}{1}" -f (($result.Problems | Select-Object -First 10) -join "`n"), $more)
    }
    if ($result.Ignored.Count) { Write-Warning ('New-UDSurvey ignores these keys of the definition: {0}. It has no components of your own.' -f ($result.Ignored -join ', ')) }
    foreach ($same in $result.Elements | Where-Object IsField | Group-Object -Property Group, Name | Where-Object Count -GT 1) {
        Stop-UDSurvey -Id 'DuplicateName' -Message ('The name {0} is used more than once ({1}). Names must differ in more than case.' -f $same.Group[0].Name, ($same.Group.Path -join ', '))
    }
    foreach ($same in $result.Steps | Where-Object { $_ } | Group-Object | Where-Object Count -GT 1) { Stop-UDSurvey -Id 'DuplicateName' -Message ('Two steps are named {0}.' -f $same.Name) }
    if (-not $result.Elements.Count) { Stop-UDSurvey -Id 'Empty' -Message 'The survey has no fields.' }
    $reads = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($name in Get-UDSurveyPlaceholder -Value ($result.Texts + $result.Expressions.Text)) { $null = $reads.Add($name) }
    if ($reads.Count -gt 1000) { Stop-UDSurvey -Id 'Definition' -Message ('The texts and conditions of the survey read {0} different names in braces; 1000 are allowed.' -f $reads.Count) }
    foreach ($name in $reads) { Add-UDSurveyAnswerName -Names $result.Reads -Placeholder $name }
    $result
}

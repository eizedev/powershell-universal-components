function ConvertTo-UDPivotHelpQuestion {
    <#
    .SYNOPSIS
        The own questions of New-UDPivotReport -HelpQuestions as the entries of pivotkit-react's
        helpTopics.own.
    .DESCRIPTION
        Each question is a hashtable with Id, Question and Answer, and optionally Group, Docs, Show (the
        id of an element of the page that Show me rings) and ShowText (what the card says there). An
        unknown key, a missing one, a wrong id or an id given twice is an error here; pivotkit-react
        checks the lengths and leaves out a question that breaks them, with a warning in the browser
        console.
    .PARAMETER Question
        The value of -HelpQuestions: a list of hashtables, or nothing.
    .EXAMPLE
        ConvertTo-UDPivotHelpQuestion -Question @(@{ Id = 'access'; Question = 'Who may see this data?'; Answer = 'Your team lead grants access.'; Show = 'access-form' })
    .OUTPUTS
        System.Management.Automation.PSCustomObject, one per question.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([AllowNull()][AllowEmptyCollection()][object[]]$Question)
    $seen = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    $index = 0
    foreach ($entry in @($Question | Where-Object { $null -ne $_ })) {
        $where = '-HelpQuestions[{0}]' -f $index++
        if ($entry -isnot [System.Collections.IDictionary]) { throw ('{0}: expected a hashtable with Id, Question and Answer.' -f $where) }
        $known = $Script:HelpQuestionKeys
        foreach ($key in $entry.Keys) {
            if ($key -notin $known) { throw ('{0}: unknown key "{1}"; the keys are {2}.' -f $where, $key, ($known -join ', ')) }
        }
        $id = [string]$entry['Id']
        if ($id -notmatch $Script:HelpIdPattern) { throw ('{0}: Id "{1}" must be 1 to 64 letters, digits, "-" or "_".' -f $where, $id) }
        if ($id -in $Script:HelpTopicIds) { throw ('{0}: Id "{1}" is a built-in question''s; give your question an id of its own.' -f $where, $id) }
        if (-not $seen.Add($id)) { throw ('{0}: Id "{1}" is given twice.' -f $where, $id) }
        $out = [ordered]@{
            id       = $id
            question = ConvertTo-UDPivotHelpText -Value $entry['Question'] -Name ('{0}.Question' -f $where)
            answer   = ConvertTo-UDPivotHelpText -Value $entry['Answer'] -Name ('{0}.Answer' -f $where)
        }
        if ($entry.Contains('Group')) { $out['group'] = ConvertTo-UDPivotHelpText -Value $entry['Group'] -Name ('{0}.Group' -f $where) }
        if ($entry.Contains('Docs')) {
            $docs = $entry['Docs']
            if ($docs -is [bool] -and -not $docs) { $out['docs'] = $false }
            else { $out['docs'] = Test-UDPivotHelpAddress -Address $docs -Name ('{0}.Docs' -f $where) }
        }
        if ($entry.Contains('Show')) {
            $target = [string]$entry['Show']
            if ($target -notmatch $Script:HelpIdPattern) { throw ('{0}: Show "{1}" must be the id of an element of the page: 1 to 64 letters, digits, "-" or "_".' -f $where, $target) }
            $show = [ordered]@{ target = $target }
            if ($entry.Contains('ShowText')) { $show['text'] = ConvertTo-UDPivotHelpText -Value $entry['ShowText'] -Name ('{0}.ShowText' -f $where) }
            $out['show'] = [pscustomobject]$show
        }
        elseif ($entry.Contains('ShowText')) { throw ('{0}: ShowText needs Show, the id of the element it is about.' -f $where) }
        [pscustomobject]$out
    }
}

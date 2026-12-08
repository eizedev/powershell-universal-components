function Get-UDPivotHelpProp {
    <#
    .SYNOPSIS
        The props of New-UDPivotReport for the report's help "How do I...?": where it is, its
        questions and its docs links.
    .DESCRIPTION
        -Help becomes pivotkit-react's help (on, more, off). -HelpTopics and -HelpQuestions become its
        helpTopics, as JSON text, since PSU would camelCase the ids of the questions. -HelpDocs becomes
        its docsUrl: helpDocsUrl (an address, or $false for no links), or helpDocsMap (JSON text of
        question id -> address), which the bundle turns into pivotkit's function of the id. -HelpLink
        becomes its helpLink, the link below the help's list; without it a -HelpDocs hashtable sends
        helpLink $false, as pivotkit would send that link to its own docs. Without -HelpTopics every
        built-in question shows but those in $Script:HelpTopicsLeftOut.
    .PARAMETER Bound
        New-UDPivotReport's $PSBoundParameters.
    .EXAMPLE
        $props += Get-UDPivotHelpProp -Bound $PSBoundParameters
    .OUTPUTS
        System.Collections.Hashtable: the props to add.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound)
    $props = @{}
    if ($Bound['Help']) { $props['help'] = ([string]$Bound['Help']).ToLowerInvariant() }
    if ($Bound['Help'] -eq 'Off') {
        foreach ($name in 'HelpTopics', 'HelpQuestions', 'HelpDocs', 'HelpLink') {
            if ($Bound.ContainsKey($name)) { throw ('-{0} needs the help: -Help Off shows no questions.' -f $name) }
        }
        return $props
    }
    $topics = @($Bound['HelpTopics'])
    if ($Bound.ContainsKey('HelpTopics') -and $topics.Count -gt 1 -and ($topics -contains 'All' -or $topics -contains 'None')) {
        throw '-HelpTopics: All or None alone, or a list of question ids.'
    }
    # assigned in each branch: an if expression would unroll a list of one id into a string
    if (-not $Bound.ContainsKey('HelpTopics') -or $topics[0] -eq 'All') { $builtIn = @($Script:HelpTopicIds | Where-Object { $_ -notin $Script:HelpTopicsLeftOut }) }
    # an empty list names no question, as None does
    elseif ($topics.Count -eq 0 -or $topics[0] -eq 'None') { $builtIn = $false }
    # each id in pivotkit's spelling and order, whatever case and order it was given in
    else { $builtIn = @($Script:HelpTopicIds | Where-Object { $_ -in $topics }) }
    $own = @(ConvertTo-UDPivotHelpQuestion -Question $Bound['HelpQuestions'])
    if ($builtIn -is [bool] -and $own.Count -eq 0) { throw '-HelpTopics None (or an empty list) leaves the help without a question: give -HelpQuestions, or -Help Off.' }
    $helpTopics = [ordered]@{ builtIn = $builtIn; own = $own }
    $props['helpTopics'] = ConvertTo-UDPivotJsonText -InputObject $helpTopics -Name '-HelpQuestions' -MaxLength $Script:MaxHelpLength -MaxDepth 6
    if ($Bound.ContainsKey('HelpDocs')) {
        $docs = ConvertTo-UDPivotDocsUrl -HelpDocs $Bound['HelpDocs'] -OwnId @($own | ForEach-Object { $_.id })
        if ($docs -is [System.Collections.IDictionary]) { $props['helpDocsMap'] = ConvertTo-UDPivotJsonText -InputObject $docs -Name '-HelpDocs' -MaxLength $Script:MaxHelpLength -MaxDepth 2 }
        else { $props['helpDocsUrl'] = $docs }
    }
    if ($Bound.ContainsKey('HelpLink')) { $props['helpLink'] = ConvertTo-UDPivotHelpLink -HelpLink $Bound['HelpLink'] }
    # an operator who points the questions to his own pages gets no link to pivotkit's English docs
    elseif ($props.ContainsKey('helpDocsMap')) { $props['helpLink'] = $false }
    $props
}

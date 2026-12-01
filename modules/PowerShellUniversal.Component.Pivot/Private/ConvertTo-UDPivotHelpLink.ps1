function ConvertTo-UDPivotHelpLink {
    <#
    .SYNOPSIS
        New-UDPivotReport -HelpDocs as pivotkit-react's docsUrl: an address, $false, or a table of
        question id -> address.
    .DESCRIPTION
        Off gives $false: no "Read more in the docs" links. An address is the base the page's path and
        anchor of each built-in question follow, as for pivotkit's own docs. A hashtable names the
        address per question id, built-in or one of -HelpQuestions; questions it does not name have no
        link, own questions with Docs keep theirs.
    .PARAMETER HelpDocs
        Off (or $false), an address, or a hashtable of question id -> address.
    .PARAMETER OwnId
        The ids of the own questions (-HelpQuestions).
    .EXAMPLE
        ConvertTo-UDPivotHelpLink -HelpDocs @{ filter = 'https://intranet.example/reports/filter' } -OwnId @()
    .OUTPUTS
        System.String, System.Boolean or System.Collections.Specialized.OrderedDictionary.
    #>
    [CmdletBinding()]
    [OutputType([string], [bool], [System.Collections.Specialized.OrderedDictionary])]
    param(
        [AllowNull()][object]$HelpDocs,
        [AllowEmptyCollection()][string[]]$OwnId
    )
    # Off, or $false as an own question's Docs takes it
    if (($HelpDocs -is [string] -and $HelpDocs -eq 'Off') -or ($HelpDocs -is [bool] -and -not $HelpDocs)) { return $false }
    if ($HelpDocs -is [System.Collections.IDictionary]) {
        $map = [ordered]@{}
        foreach ($key in $HelpDocs.Keys) {
            # a built-in id in pivotkit's spelling; an own id as given (pivotkit compares them exactly)
            $id = @($Script:HelpTopicIds | Where-Object { $_ -eq $key })[0]
            if (-not $id) { $id = @($OwnId | Where-Object { $_ -ceq $key })[0] }
            if (-not $id) { throw ('-HelpDocs: "{0}" is no question; give a built-in question''s id ({1}) or one of -HelpQuestions.' -f $key, ($Script:HelpTopicIds -join ', ')) }
            $map[$id] = Test-UDPivotHelpAddress -Address $HelpDocs[$key] -Name ('-HelpDocs.{0}' -f $key)
        }
        return $map
    }
    if ($HelpDocs -is [string] -or $HelpDocs -is [uri]) { return Test-UDPivotHelpAddress -Address $HelpDocs -Name '-HelpDocs' }
    throw '-HelpDocs: expected Off, an address, or a hashtable of question id -> address.'
}

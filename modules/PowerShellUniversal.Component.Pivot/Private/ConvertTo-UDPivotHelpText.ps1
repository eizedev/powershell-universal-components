function ConvertTo-UDPivotHelpText {
    <#
    .SYNOPSIS
        A text of an own help question: one text for every language, or a hashtable with en and de.
    .DESCRIPTION
        pivotkit-react shows a text without de in English, also in a German report, and marks it as
        English there. Empty texts are an error; pivotkit-react checks the length and refuses markup.
    .PARAMETER Value
        A string, or a hashtable with the keys en and (optionally) de.
    .PARAMETER Name
        Where the value came from, for the error message.
    .EXAMPLE
        ConvertTo-UDPivotHelpText -Value @{ en = 'Who may see this data?'; de = 'Wer darf diese Daten sehen?' } -Name '-HelpQuestions[0].Question'
    .OUTPUTS
        System.String, or System.Management.Automation.PSCustomObject with en and de.
    #>
    [CmdletBinding()]
    [OutputType([string], [pscustomobject])]
    param(
        [AllowNull()][object]$Value,
        [Parameter(Mandatory)][string]$Name
    )
    if ($Value -is [string]) {
        if ([string]::IsNullOrWhiteSpace($Value)) { throw ('{0}: no text.' -f $Name) }
        return $Value
    }
    if ($Value -is [System.Collections.IDictionary]) {
        $out = [ordered]@{}
        foreach ($key in $Value.Keys) {
            if ($key -notin 'en', 'de') { throw ('{0}: unknown language "{1}"; give en, and de for German.' -f $Name, $key) }
            if ($Value[$key] -isnot [string] -or [string]::IsNullOrWhiteSpace($Value[$key])) { throw ('{0}.{1}: no text.' -f $Name, $key) }
            # pivotkit-react reads the keys in lower case
            $out[$key.ToLowerInvariant()] = $Value[$key]
        }
        if (-not $out.Contains('en')) { throw ('{0}: needs en, the English text.' -f $Name) }
        return [pscustomobject]$out
    }
    throw ('{0}: expected a text, or a hashtable with en and de.' -f $Name)
}

<#
.SYNOPSIS
    Runs each search of a command palette example once, with an empty text, and keeps what it found.
.DESCRIPTION
    The site has no server that could search. Build-Site.ps1 dot-sources this file and calls the function where the
    example's variables still exist; commandpalette.js then filters the hits by what the reader types.
.PARAMETER Component
    What New-UDCommandPalette returned.
.EXAMPLE
    Get-CommandSearchAnswer -Component $props
.OUTPUTS
    System.Collections.Hashtable: the prop of each search to its items and the milliseconds the script took.
#>
function Get-CommandSearchAnswer {
    param([Parameter(Mandatory)][hashtable]$Component)

    $answers = @{}
    foreach ($source in $Component.sources) {
        $EventData = [pscustomobject]@{ text = '>' }
        # the text of the endpoint again: made in the module, it would not see the example's variables. The module is
        # loaded from its folder here, so its name alone finds nothing
        $script = [scriptblock]::Create(($Component[$source.onSearch].ScriptBlock.ToString() -replace '(?m)^Import-Module PowerShellUniversal\.Component\.CommandPalette$'))
        $watch = [System.Diagnostics.Stopwatch]::StartNew()
        $answer = & $script
        if ($answer.state -ne 'done') { throw "The search of $($source.name) ended with $($answer.state)." }
        # a script block returns no more than it took; a fast one answers at once
        $answers[$source.onSearch] = @{ items = @($answer.items); milliseconds = if ($watch.ElapsedMilliseconds -ge 1000) { [int]$watch.ElapsedMilliseconds } else { 0 } }
    }
    $answers
}

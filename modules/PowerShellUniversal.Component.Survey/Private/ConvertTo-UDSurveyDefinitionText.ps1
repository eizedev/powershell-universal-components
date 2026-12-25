function ConvertTo-UDSurveyDefinitionText {
    <#
    .SYNOPSIS
        -Definition as JSON text, without the keys the module does not use.
    .DESCRIPTION
        Warns about the keys it leaves out: what the form does after Finish, where it keeps answers and what
        it calls is the app's decision, not the definition's.
    .PARAMETER Definition
        JSON text, its lines as Get-Content gives them, a hashtable or an object.
    .EXAMPLE
        ConvertTo-UDSurveyDefinitionText @{ elements = @(@{ type = 'text'; name = 'host' }) }
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory, Position = 0)][AllowEmptyCollection()][AllowEmptyString()][object]$Definition)

    if (-not @(@($Definition) | Where-Object { $_ -isnot [string] }).Count) {
        $text = @($Definition) -join "`n"
        if ([string]::IsNullOrWhiteSpace($text)) { Stop-UDSurvey -Id 'DefinitionJson' -Message 'The definition is empty.' }
    }
    elseif ($Definition -isnot [System.Collections.IDictionary] -and $Definition -isnot [System.Management.Automation.PSCustomObject]) {
        Stop-UDSurvey -Id 'DefinitionJson' -Message ('-Definition takes JSON text, the lines of Get-Content, a hashtable or an object, not {0}.' -f $Definition.GetType().Name)
    }
    else {
        # a warning means that levels are cut off, for example of an object that holds itself
        try { $text = ConvertTo-Json -InputObject $Definition -Depth 100 -Compress -WarningAction Stop 3>$null }
        catch { Stop-UDSurvey -Id 'DefinitionJson' -Message 'The definition cannot be written as JSON: it has more than 100 levels, or an object holds itself.' }
    }
    $node = ConvertFrom-UDSurveyJson -Json $text -Id 'DefinitionJson' -Name 'The definition'
    $ignored = @('navigateToUrl', 'navigateToUrlOnCondition', 'cookieName', 'surveyId', 'surveyPostId', 'clientId', 'showBrandInfo' | Where-Object { $node.Remove($_) })
    if ($ignored.Count) { Write-Warning ('New-UDSurvey ignores these keys of the definition: {0}. Use -OnFinish for what happens after the form.' -f ($ignored -join ', ')) }
    $node.ToJsonString()
}

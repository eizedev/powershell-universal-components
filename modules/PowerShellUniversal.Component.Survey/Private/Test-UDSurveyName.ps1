function Test-UDSurveyName {
    <#
    .SYNOPSIS
        Whether a text can name a field, group or step: letters, digits and _, not starting with a digit.
    .DESCRIPTION
        Conditions and scripts write the name as $Context.<name>. A few names mean something else in a
        SurveyJS expression and are refused.
    .PARAMETER Name
        The name.
    .EXAMPLE
        Test-UDSurveyName 'datacenter'
    .OUTPUTS
        System.Boolean: $true, or an error that says what is wrong.
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory, Position = 0)][AllowEmptyString()][string]$Name)

    if ($Name -notmatch '^[\p{L}_][\p{L}\p{N}_]*\z') { Stop-UDSurvey -Id 'Name' -Message ('"{0}" cannot be a name: use letters, digits and _, and start with a letter. -Label takes any text.' -f $Name) }
    if ($Name -in 'locale', 'self', 'questioncount') { Stop-UDSurvey -Id 'Name' -Message ('"{0}" cannot be a name: it means something else in SurveyJS expressions.' -f $Name) }
    $true
}

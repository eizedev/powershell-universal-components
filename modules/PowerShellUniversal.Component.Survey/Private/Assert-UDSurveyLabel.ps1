function Assert-UDSurveyLabel {
    <#
    .SYNOPSIS
        Stops on a key of -Labels the form does not have.
    .PARAMETER Labels
        New-UDSurvey's -Labels.
    .EXAMPLE
        Assert-UDSurveyLabel -Labels @{ next = 'Weiter' }
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][hashtable]$Labels)

    # LABEL_KEYS in Components/labels.js; tests/powershell/Survey.Tests.ps1 compares them
    $keys = 'back', 'next', 'review', 'edit', 'required', 'loading', 'waiting', 'listFailed', 'retry', 'checkFailed', 'finishFailed', 'pageGone', 'finished', 'notAllowed', 'step', 'select', 'add', 'remove'
    foreach ($key in $Labels.Keys) {
        if ($key -in $keys) { continue }
        $hint = $key -eq 'finish' ? 'The text of Finish is -FinishText.' : ('It takes {0}.' -f ($keys -join ', '))
        Stop-UDSurvey -Id 'Labels' -Message ('-Labels has no text "{0}". {1}' -f $key, $hint)
    }
}

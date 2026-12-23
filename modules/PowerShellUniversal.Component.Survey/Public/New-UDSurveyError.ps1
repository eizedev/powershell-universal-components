function New-UDSurveyError {
    <#
    .SYNOPSIS
        An error at a field, for -OnValidateStep, -OnFinish and Set-UDSurvey -FieldError.
    .DESCRIPTION
        The form shows the message at the field, goes to the field's step and stays filled. The message
        goes away when the reader changes the answer.
    .PARAMETER Field
        The field's name. In a repeating group with the entry, counted from 0: disks[0].gb. Without
        -Field the message stands above the step.
    .PARAMETER Message
        What is wrong and what to do.
    .EXAMPLE
        New-UDSurvey -Content { New-UDSurveyField -Name host -Required } -OnFinish {
            [string]$name = $EventData.Context.host
            if ($name -notmatch '^[a-z][a-z0-9-]{2,14}$') { return New-UDSurveyError -Field host -Message '3 to 15 small letters, digits and hyphens.' }
            if ($name -in (Get-HostName)) { return New-UDSurveyError -Field host -Message 'This name is taken.' }
            Add-Host -Name $name
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    # returns a value; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([string]$Field, [Parameter(Mandatory)][string]$Message)

    @{ type = 'ud-survey-error'; field = $Field; message = $Message }
}

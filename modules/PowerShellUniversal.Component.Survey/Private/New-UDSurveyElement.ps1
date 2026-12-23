function New-UDSurveyElement {
    <#
    .SYNOPSIS
        What New-UDSurveyStep, New-UDSurveyGroup and New-UDSurveyField return.
    .PARAMETER Kind
        Step, Group or Field.
    .PARAMETER Definition
        The SurveyJS JSON of the element. Keys without a value are removed.
    .PARAMETER Lists
        Field name to list script (New-UDSurveyList), of the element and everything in it.
    .EXAMPLE
        New-UDSurveyElement -Kind Field -Definition ([ordered]@{ type = 'text'; name = 'a' })
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDSurvey.<Kind>)
    #>
    # returns an object; changes no state
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][ValidateSet('Step', 'Group', 'Field')][string]$Kind, [Parameter(Mandatory)][System.Collections.IDictionary]$Definition, [hashtable]$Lists = @{})

    foreach ($key in @($Definition.Keys)) { if ($null -eq $Definition[$key] -or ($Definition[$key] -is [string] -and $Definition[$key] -eq '')) { $Definition.Remove($key) } }
    [pscustomobject]@{ PSTypeName = "UDSurvey.$Kind"; Definition = $Definition; Lists = $Lists }
}

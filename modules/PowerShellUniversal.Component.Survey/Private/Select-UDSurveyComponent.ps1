function Select-UDSurveyComponent {
    <#
    .SYNOPSIS
        Passes on what commands such as New-UDAlert return, out of lists of any depth, and nothing else.
    .DESCRIPTION
        Commands of PSU and of this module return hashtables, New-UDElement, New-UDImage and a few more an
        object of PSU's own. Text, other objects and rows of a table are not passed on. The text of this function also runs in the -OnFinish endpoint, so it calls no other.
    .PARAMETER InputObject
        What a script puts out.
    .EXAMPLE
        New-UDAlert -Text 'Done' | Select-UDSurveyComponent
    .OUTPUTS
        System.Collections.IDictionary, or an object of PSU's namespace UniversalDashboard.Models
    #>
    [CmdletBinding()]
    param([Parameter(ValueFromPipeline)][AllowNull()][object]$InputObject)
    begin {
        $select = {
            param($part)
            if ($null -eq $part) { return }
            if ($part -is [System.Collections.IDictionary] -or $part.PSObject.BaseObject.GetType().FullName.StartsWith('UniversalDashboard.Models.')) { $part }
            elseif ($part -is [System.Collections.IEnumerable] -and $part -isnot [string]) { foreach ($inner in $part) { & $select $inner } }
        }
    }
    process { & $select $InputObject }
}

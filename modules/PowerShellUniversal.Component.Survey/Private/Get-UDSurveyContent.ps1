function Get-UDSurveyContent {
    <#
    .SYNOPSIS
        Runs a -Content script and returns its steps, groups and fields; anything else is an error.
    .PARAMETER Content
        The script block.
    .PARAMETER Kind
        What is allowed in it: Step, Group, Field.
    .PARAMETER Command
        The command, for messages.
    .EXAMPLE
        Get-UDSurveyContent -Content $Content -Kind Group, Field -Command 'New-UDSurveyStep'
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type names UDSurvey.*)
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][scriptblock]$Content, [Parameter(Mandatory)][string[]]$Kind, [Parameter(Mandatory)][string]$Command)

    $output = @(& $Content | Where-Object { $null -ne $_ })
    $allowed = ($Kind | ForEach-Object { "New-UDSurvey$_" }) -join ', '
    foreach ($item in $output) {
        $itsKind = @($item.PSObject.TypeNames -like 'UDSurvey.*')[0] -replace '^UDSurvey\.'
        if ($itsKind -in $Kind) { $item; continue }
        if ($itsKind) { Stop-UDSurvey -Id 'Content' -Message ('{0} -Content takes {1}, not New-UDSurvey{2}.' -f $Command, $allowed, $itsKind) }
        $what = $item -is [System.Collections.IDictionary] -and $item['type'] ? "the component $($item['type'])" : "a value of type $($item.GetType().Name)"
        Stop-UDSurvey -Id 'Content' -Message ('{0} -Content takes {1}, not {2}. The browser builds the form, so other components cannot stand inside it: put them before or after New-UDSurvey, use -HelperText for a note at a field, or an "html" element in a -Definition.' -f $Command, $allowed, $what)
    }
    if (-not $output.Count) { Stop-UDSurvey -Id 'Empty' -Message "$Command -Content returned nothing." }
}

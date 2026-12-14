function New-UDEventCalendarLink {
    <#
    .SYNOPSIS
        A link or an action button for the detail panel of New-UDEventCalendar.
    .DESCRIPTION
        Use it as a value in the -Details of ConvertTo-UDEventCalendarData. One link shows as a field
        ("Ticket: CHG0041860"), several as a row of chips ("Machines"). With -Url the panel opens the
        address: an app path (/ops/assets/SRV-SQL01) in the page, an http(s) or mailto address in a new
        tab; any other scheme is refused in the browser. With -Action the panel calls the calendar's
        -OnAction with the action name and the event, so a script can open Show-UDModal or load more data.

        Build an app path from your own routes and escape the values in it ([uri]::EscapeDataString), not
        from text a user or an outside system wrote: such a path still leads wherever its text points
        inside the app.
    .PARAMETER Text
        The text of the link.
    .PARAMETER Url
        An app path starting with /, or an http(s) or mailto address.
    .PARAMETER Action
        The name -OnAction receives as $EventData.action.
    .EXAMPLE
        New-UDEventCalendarLink -Text 'CHG0041860' -Url '/ops/changes/CHG0041860'
    .EXAMPLE
        $machines = $_.Servers | ForEach-Object { New-UDEventCalendarLink -Text $_ -Action "machine:$_" }
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDEventCalendar.Link)
    #>
    # describes a link for the panel; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Url')]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory, Position = 0)][string]$Text,
        [Parameter(Mandatory, ParameterSetName = 'Url', Position = 1)][ValidatePattern('^(?![^\x00-\x1f\x7f]*[\x00-\x1f\x7f])(/(?![/\\])|https?://|mailto:)', ErrorMessage = '-Url "{0}" is not a link the panel opens: give an app path such as /ops/changes/1, an http(s) address or mailto:, without control characters.')][string]$Url,
        [Parameter(Mandatory, ParameterSetName = 'Action')][ValidateNotNullOrEmpty()][string]$Action
    )
    $link = [ordered]@{ PSTypeName = 'UDEventCalendar.Link'; text = $Text }
    if ($PSCmdlet.ParameterSetName -eq 'Url') { $link.url = $Url } else { $link.action = $Action }
    [pscustomobject]$link
}

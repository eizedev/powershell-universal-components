function New-UDEventCalendarLink {
    <#
    .SYNOPSIS
        A link or an action button for the detail panel of New-UDEventCalendar.
    .DESCRIPTION
        Use it as a value in the -Details of ConvertTo-UDEventCalendarData. One link shows as a field
        ("Ticket: CHG0041860"), several as a row of chips ("Machines"). With -Url the panel opens the
        address: an app path (/ops/assets/SRV-SQL01) in the page, an http(s) or mailto address in a new
        tab. With any other address, such as an empty or a javascript: one, the text shows without a link, and
        ConvertTo-UDEventCalendarData warns with the label it is under. With -Action the panel calls the calendar's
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
        New-UDEventCalendarLink -Text $_.Change -Url "/ops/changes/$([uri]::EscapeDataString($_.Change))"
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
        # [object], since the values often come from data: an error for a list or an empty value would cost
        # the event all its details
        [Parameter(Mandatory, Position = 0)][AllowNull()][AllowEmptyString()][AllowEmptyCollection()][object]$Text,
        [Parameter(Mandatory, ParameterSetName = 'Url', Position = 1)][AllowNull()][AllowEmptyString()][AllowEmptyCollection()][object]$Url,
        [Parameter(Mandatory, ParameterSetName = 'Action')][AllowNull()][AllowEmptyString()][AllowEmptyCollection()][object]$Action
    )
    $link = [ordered]@{ PSTypeName = 'UDEventCalendar.Link'; text = [string]$Text }
    # A link the panel would not open keeps only its text; ConvertTo-UDEventCalendarBlock finds it for the warning.
    if (@($Action).Count -eq 1 -and [string]$Action) { $link.action = [string]$Action }
    elseif (@($Url).Count -eq 1 -and [string]$Url -match '^(?![^\x00-\x1f\x7f]*[\x00-\x1f\x7f])(/(?![/\\])|https?://|mailto:)') { $link.url = [string]$Url }
    [pscustomobject]$link
}

function Assert-UDTourName {
    <#
    .SYNOPSIS
        Stops when two steps, hints or items have the same name.
    .DESCRIPTION
        The browser remembers hints and items by their names, and Start-UDTour finds a step by its name.
    .PARAMETER Command
        The command, for the message.
    .PARAMETER Name
        The names; a part without one counts as none.
    .EXAMPLE
        Assert-UDTourName -Command New-UDChecklist -Name $parts.name
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Command, [AllowNull()][AllowEmptyCollection()][AllowEmptyString()][string[]]$Name)
    $twice = $Name | Where-Object { $_ } | Group-Object | Where-Object Count -GT 1 | Select-Object -First 1
    if ($twice) { Stop-UDTourCommand -Id 'Name' -Message "${Command}: '$($twice.Name)' is there twice. Give each one a -Name of its own." }
}

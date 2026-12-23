function Get-UDPivotMissingCommand {
    <#
    .SYNOPSIS
        The commands of a store's code that nobody finds when the store is made: not a function of the app
        or of the code, no command of a module or program on this computer.
    .PARAMETER Name
        The commands the code calls.
    .PARAMETER Known
        The functions and aliases the store took, and the functions its code defines.
    .EXAMPLE
        Get-UDPivotMissingCommand -Name 'Get-Ticket', 'Get-Date' -Known @()   # Get-Ticket
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][string[]]$Name, [Parameter(Mandatory)][AllowEmptyCollection()][AllowEmptyString()][string[]]$Known)
    foreach ($command in $Name) {
        $plain = $command -replace '^(global|script|local|private):'
        # a path, a module's command (Module\Get-Name) or one of a character PowerShell looks up elsewhere
        if ($plain -in $Known -or $plain -match '[\\/~]' -or $plain.Length -lt 2) { continue }
        # a pattern finds a command of a module without loading the module
        $pattern = [wildcardpattern]::Escape($plain.Substring(0, $plain.Length - 1)) + '[' + $plain[-1] + ']'
        if (Get-Command -Name $pattern -ErrorAction Ignore) { continue }
        # a pattern finds no program or script file
        if ([wildcardpattern]::ContainsWildcardCharacters($plain)) { continue }
        if (-not (Get-Command -Name $plain -CommandType Application, ExternalScript -ErrorAction Ignore)) { $command }
    }
}

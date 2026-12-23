function Get-UDPivotAppCommand {
    <#
    .SYNOPSIS
        A function or an alias the code of an app defines; nothing for PowerShell's own and those of
        another module, which PowerShell loads where a script block runs.
    .PARAMETER SessionState
        The session state the app's code runs in.
    .PARAMETER Name
        The command's name, also with global: before it.
    .PARAMETER Module
        The module the app comes from, if any.
    .EXAMPLE
        $command = Get-UDPivotAppCommand -SessionState $PSCmdlet.SessionState -Name 'Get-Ticket'
    .OUTPUTS
        System.Management.Automation.FunctionInfo or AliasInfo
    #>
    [CmdletBinding()]
    [OutputType([System.Management.Automation.CommandInfo])]
    param([Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState, [Parameter(Mandatory)][string]$Name, [AllowNull()][psmoduleinfo]$Module)
    # a block without a session state of its own (GetScriptBlock) runs in the one it is given; Get-Item,
    # unlike Get-Command, loads no module for a name it does not know
    $find = { foreach ($drive in 'alias', 'function') { Get-Item -LiteralPath "${drive}:$($args[0])" -ErrorAction Ignore } }.Ast.GetScriptBlock()
    $command = $SessionState.InvokeCommand.InvokeScript($SessionState, $find, @(($Name -replace '^global:'))) | Select-Object -First 1
    $isOwn = $command -is [System.Management.Automation.AliasInfo] -and (Get-UDPivotOwnAlias)[$command.Name] -eq $command.Definition
    if (-not $command -or $isOwn -or ($command.Module -and $command.Module -ne $Module)) { return }
    $command
}

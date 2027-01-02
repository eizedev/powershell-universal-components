function Get-UDCommandScript {
    <#
    .SYNOPSIS
        A script without the second pair of braces a .psd1 file adds.
    .DESCRIPTION
        Import-PowerShellDataFile returns OnClick = { ... } as a script that returns the script.
    .PARAMETER Script
        A script block, or PSU's Endpoint.
    .EXAMPLE
        Get-UDCommandScript -Script $entry.OnClick
    .OUTPUTS
        System.Management.Automation.ScriptBlock, or what it got when there is nothing to take off.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Script)
    if ($Script -isnot [scriptblock]) { return $Script }
    $statements = @($Script.Ast.EndBlock.Statements)
    $inner = if ($statements.Count -eq 1 -and $statements[0] -is [System.Management.Automation.Language.PipelineAst]) { $statements[0].GetPureExpression() }
    if ($inner -is [System.Management.Automation.Language.ScriptBlockExpressionAst]) { return [scriptblock]::Create($inner.ScriptBlock.Extent.Text.Trim() -replace '^\{' -replace '\}$') }
    $Script
}

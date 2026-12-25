# The panel "Code of this example": the lines of a file between "#region <Region>" and "#endregion".
# Only for the showcase, leave it out of a copy.
param([Parameter(Mandatory)][string]$File, [Parameter(Mandatory)][string]$Region)

$source = Get-Content -LiteralPath (Join-Path $PSScriptRoot $File) -Raw
$found = [regex]::Match($source, "(?s)#region $Region\r?\n(?<indent> *)(?<lines>.+?)\r?\n *#endregion")
$code = $found.Groups['lines'].Value -replace "(?m)^$($found.Groups['indent'].Value)"
New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '16px' } } -Content {
    New-UDExpansionPanelGroup -Children {
        New-UDExpansionPanel -Title 'Code of this example' -Children { New-UDSyntaxHighlighter -Code $code -Language powershell }
    }
}

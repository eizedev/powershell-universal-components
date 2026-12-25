# A panel with code: the lines of a file between "#region <Region>" and "#endregion".
# Only for the showcase, leave it out of a copy.
# the script block of the panel uses -Title, which the analyzer does not see
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', 'Title')]
param([Parameter(Mandatory)][string]$File, [Parameter(Mandatory)][string]$Region, [string]$Title = 'Code of this example')

$source = Get-Content -LiteralPath (Join-Path $PSScriptRoot $File) -Raw
$found = [regex]::Match($source, "(?s)#region $Region\r?\n(?<indent> *)(?<lines>.+?)\r?\n *#endregion")
$code = $found.Groups['lines'].Value -replace "(?m)^$($found.Groups['indent'].Value)"
New-UDElement -Tag div -Attributes @{ style = @{ marginTop = '16px' } } -Content {
    New-UDExpansionPanelGroup -Children {
        New-UDExpansionPanel -Title $Title -Children { New-UDSyntaxHighlighter -Code $code -Language powershell }
    }
}

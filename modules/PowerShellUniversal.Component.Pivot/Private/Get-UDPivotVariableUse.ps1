function Get-UDPivotVariableUse {
    <#
    .SYNOPSIS
        What code does with a variable at one place: Set (an assignment, ++, a parameter, a loop), Item (an
        item or a property of its value is set, added or removed) or Read. A write further inside, as in
        $table.a.b = 1, is a Read: what is there is known only in the call.
    .PARAMETER Node
        The variable in the code, or a static property ([Class]::Name).
    .EXAMPLE
        (Get-UDPivotVariableUse -Node $node).Kind   # Item for $table in $table.count = 1
    .OUTPUTS
        PSCustomObject with Kind, IsCall (a method changes it) and Statement (the assignment, parameter or loop)
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.ExpressionAst]$Node)
    $part = $Node
    $depth = 0
    # up to what the variable is a part of: [int]$a, $a.b, $a[0], $a, $b = ...
    while ($true) {
        $whole = $part.Parent
        if ($whole -is [System.Management.Automation.Language.AttributedExpressionAst] -or $whole -is [System.Management.Automation.Language.ArrayLiteralAst]) { $part = $whole; continue }
        $isMember = $whole -is [System.Management.Automation.Language.MemberExpressionAst] -and $whole.Expression -eq $part
        if (-not $isMember -and -not ($whole -is [System.Management.Automation.Language.IndexExpressionAst] -and $whole.Target -eq $part)) { break }
        if ($whole -is [System.Management.Automation.Language.InvokeMemberExpressionAst]) {
            $isWrite = $depth -eq 0 -and "$($whole.Member)" -in $Script:StoreWriteMethods
            return [pscustomobject]@{ Kind = if ($isWrite) { 'Item' } else { 'Read' }; IsCall = $true; Statement = $whole }
        }
        $depth++
        $part = $whole
    }
    $isSet = ($whole -is [System.Management.Automation.Language.AssignmentStatementAst] -and $whole.Left -eq $part) -or
    ($whole -is [System.Management.Automation.Language.UnaryExpressionAst] -and "$($whole.TokenKind)" -match 'PlusPlus|MinusMinus') -or
    ($whole -is [System.Management.Automation.Language.ParameterAst] -and $whole.Name -eq $part) -or
    ($whole -is [System.Management.Automation.Language.ForEachStatementAst] -and $whole.Variable -eq $part)
    $kind = if (-not $isSet -or $depth -gt 1) { 'Read' } elseif ($depth) { 'Item' } else { 'Set' }
    [pscustomobject]@{ Kind = $kind; IsCall = $false; Statement = $whole }
}

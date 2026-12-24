function Resolve-UDPivotBlockType {
    <#
    .SYNOPSIS
        Makes a script block know the classes it names, and returns how it uses them other than to check
        a type.
    .DESCRIPTION
        A type name in code keeps the type it finds first. Where a copy of the block runs, PowerShell knows
        no class of the app; found here, in the app, the name works there too. A name in a text, as
        New-Object takes it, is looked up at each call and finds .NET types only.
    .PARAMETER SessionState
        The session state the app's code runs in.
    .PARAMETER Block
        The script block.
    .EXAMPLE
        Resolve-UDPivotBlockType -SessionState $PSCmdlet.SessionState -Block { [Ticket]::Last }   # Type Ticket, Member Last
    .OUTPUTS
        PSCustomObject with Type, Member (of [Type]::Member, $null for the type as a value), IsCall, IsNew and Change (what the block does with a static property, Get-UDPivotVariableUse)
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][System.Management.Automation.SessionState]$SessionState, [Parameter(Mandatory)][scriptblock]$Block)
    $nodes = foreach ($ast in Get-UDPivotBlockCode -Block $Block) { $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.TypeExpressionAst] -or $args[0] -is [System.Management.Automation.Language.TypeConstraintAst] }, $true) }
    # a block without a session state of its own (GetScriptBlock) runs in the one it is given
    $resolve = { foreach ($node in $args[0]) { $null = $node.TypeName.GetReflectionType() } }.Ast.GetScriptBlock()
    $null = $SessionState.InvokeCommand.InvokeScript($SessionState, $resolve, @(, @($nodes)))
    foreach ($node in $nodes) {
        if ($node -isnot [System.Management.Automation.Language.TypeExpressionAst]) { continue }
        $type = $node.TypeName.GetReflectionType()
        # a type the block loads itself is not known yet, and is none of the app; an array has no code of one
        if (-not $type -or $type.IsArray) { continue }
        $use = $node.Parent
        $isMember = $use -is [System.Management.Automation.Language.MemberExpressionAst] -and $use.Expression -eq $node
        $isCall = $use -is [System.Management.Automation.Language.InvokeMemberExpressionAst]
        # $x -is [Type] and [Type].Name run no code of it
        if (($isMember -and -not $use.Static) -or ($use -is [System.Management.Automation.Language.BinaryExpressionAst] -and $use.Operator -in 'Is', 'IsNot', 'As')) { continue }
        [pscustomobject]@{ Type = $type; Member = if ($isMember) { "$($use.Member)" }; IsCall = $isCall; IsNew = $isCall -and "$($use.Member)" -eq 'new'; Change = if ($isMember -and -not $isCall) { Get-UDPivotVariableUse -Node $use } }
    }
}

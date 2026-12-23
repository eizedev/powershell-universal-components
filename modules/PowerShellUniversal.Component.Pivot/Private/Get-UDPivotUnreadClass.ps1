function Get-UDPivotUnreadClass {
    <#
    .SYNOPSIS
        The classes with methods a script block names, also in [Ticket[]] or [List[Ticket]], whose code
        stands in another file or text, so nobody can tell what they use of the app.
    .PARAMETER Block
        The script block, after Resolve-UDPivotBlockType.
    .EXAMPLE
        Get-UDPivotUnreadClass -Block { [Ticket]::new().Read() }   # Ticket
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][scriptblock]$Block)
    $classes = Get-UDPivotFileClass -Block $Block
    foreach ($ast in Get-UDPivotBlockCode -Block $Block) {
        foreach ($node in $ast.FindAll({ $args[0] -is [System.Management.Automation.Language.TypeExpressionAst] -or $args[0] -is [System.Management.Automation.Language.TypeConstraintAst] }, $true)) {
            # $x -is [Ticket] runs no code of it
            if ($node.Parent -is [System.Management.Automation.Language.BinaryExpressionAst] -and $node.Parent.Operator -in 'Is', 'IsNot') { continue }
            $open = [System.Collections.Generic.Queue[type]]::new()
            $type = $node.TypeName.GetReflectionType()
            if ($type) { $open.Enqueue($type) }
            while ($open.Count) {
                $type = $open.Dequeue()
                if ($type.HasElementType) { $open.Enqueue($type.GetElementType()); continue }
                foreach ($part in $type.GetGenericArguments()) { $open.Enqueue($part) }
                if (-not $classes.ContainsKey($type.Name) -and (Test-UDPivotAppClass -Type $type) -and (Test-UDPivotAppBound -Value ([ref]$type))) { $type.Name }
            }
        }
    }
}

function Get-UDPivotBlockCode {
    <#
    .SYNOPSIS
        The code a script block runs: its own, and the methods and properties of the classes it names that
        stand in the same file or text, also through other classes.
    .DESCRIPTION
        A method finds the variables and functions of the app through the script block that calls it. A
        class of another file cannot be read here (Assert-UDPivotBlockType names it).
    .PARAMETER Block
        The script block.
    .EXAMPLE
        Get-UDPivotBlockCode -Block { [Ticket]::new().Read() }   # the block, then each member of Ticket
    .OUTPUTS
        System.Management.Automation.Language.Ast
    #>
    [CmdletBinding()]
    [OutputType([System.Management.Automation.Language.Ast])]
    param([Parameter(Mandatory)][scriptblock]$Block)
    $classes = Get-UDPivotFileClass -Block $Block
    $open = [System.Collections.Generic.Queue[System.Management.Automation.Language.Ast]]::new()
    $open.Enqueue($Block.Ast)
    while ($open.Count) {
        $current = $open.Dequeue()
        $current
        if (-not $classes.Count) { continue }
        foreach ($node in $current.FindAll({ $args[0] -is [System.Management.Automation.Language.TypeExpressionAst] -or $args[0] -is [System.Management.Automation.Language.TypeConstraintAst] }, $true)) {
            $names = [System.Collections.Generic.Queue[string]]::new([string[]]@(Get-UDPivotTypeName -Name $node.TypeName))
            while ($names.Count) {
                $name = $names.Dequeue()
                $class = $classes[$name]
                if (-not $class) { continue }
                $classes.Remove($name)
                foreach ($member in $class.Members) { $open.Enqueue($member) }
                foreach ($base in $class.BaseTypes) { foreach ($part in Get-UDPivotTypeName -Name $base.TypeName) { $names.Enqueue($part) } }
            }
        }
    }
}

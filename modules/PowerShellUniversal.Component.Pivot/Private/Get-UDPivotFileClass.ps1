function Get-UDPivotFileClass {
    <#
    .SYNOPSIS
        The classes of the file or text a script block stands in: a table of their code by name.
    .PARAMETER Block
        The script block.
    .EXAMPLE
        (Get-UDPivotFileClass -Block $Get).ContainsKey('Ticket')
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][scriptblock]$Block)
    $file = $Block.Ast
    while ($file.Parent) { $file = $file.Parent }
    $classes = @{}
    foreach ($class in $file.FindAll({ $args[0] -is [System.Management.Automation.Language.TypeDefinitionAst] -and $args[0].IsClass }, $true)) { $classes[$class.Name] = $class }
    $classes
}

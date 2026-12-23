function Get-UDSurveyChildClass {
    <#
    .SYNOPSIS
        The class of an object inside a definition, or nothing when its type is unknown.
    .PARAMETER Node
        The object.
    .PARAMETER Holds
        What the key around it holds, as in definition-keys.json: =class, or *base/suffix for objects
        that name their class in "type".
    .EXAMPLE
        Get-UDSurveyChildClass -Node @{ type = 'text' } -Holds '*question/'
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Node, [Parameter(Mandatory)][string]$Holds)

    if ($Holds[0] -eq '=') { return $Holds.Substring(1) }
    $base, $suffix = $Holds.Substring(1) -split '/', 2
    $type = [string]$Node['type']
    if ($base -eq 'question') { if ($Script:DefinitionKeys.elements -ccontains $type) { return $type }; return }
    foreach ($name in "$type$suffix", $type) {
        for ($class = $name; $class -and $Script:DefinitionKeys.types.ContainsKey($class); $class = $Script:DefinitionKeys.types[$class]['parent']) {
            if ($class -eq $base -and $name -ne $base) { return $name }
        }
    }
}

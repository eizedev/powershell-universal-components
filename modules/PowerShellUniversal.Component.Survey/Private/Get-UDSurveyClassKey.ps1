function Get-UDSurveyClassKey {
    <#
    .SYNOPSIS
        The keys an object of a SurveyJS class may have, its base classes' included.
    .PARAMETER Class
        The class as definition-keys.json names it, e.g. dropdown.
    .EXAMPLE
        (Get-UDSurveyClassKey -Class dropdown).ContainsKey('choices')
    .OUTPUTS
        System.Collections.Hashtable, case-sensitive: key to what it holds (build/survey-definition-keys.js).
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseLiteralInitializerForHashtable', '', Justification = 'SurveyJS keys are case-sensitive, a literal hashtable is not')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][string]$Class)

    if (-not $Script:ClassKeys) { $Script:ClassKeys = @{} }
    if (-not $Script:ClassKeys.ContainsKey($Class)) {
        $keys = [hashtable]::new([StringComparer]::Ordinal)
        for ($name = $Class; $name; $name = $type['parent']) {
            $type = $Script:DefinitionKeys.types[$name]
            foreach ($key in $type.keys.Keys) { if (-not $keys.ContainsKey($key)) { $keys[$key] = $type.keys[$key] } }
        }
        $Script:ClassKeys[$Class] = $keys
    }
    $Script:ClassKeys[$Class]
}

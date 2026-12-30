function Test-PSUComponentColor {
    <#
    .SYNOPSIS
        Whether a value is a colour string a component may use: hex, rgb(), hsl() or a CSS colour name.
    .DESCRIPTION
        The same rule as isColor in the browser (shared/js/colorMap.js), so nothing else reaches a style.
    .PARAMETER Value
        The value to check.
    .EXAMPLE
        Test-PSUComponentColor -Value '#e53935'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([AllowNull()][object]$Value)
    $Value -is [string] -and $Value.Trim() -match '^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-z]+)$'
}

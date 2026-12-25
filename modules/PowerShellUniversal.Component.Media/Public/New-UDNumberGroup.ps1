function New-UDNumberGroup {
    <#
    .SYNOPSIS
        Puts numbers side by side in equal columns, as many as fit, and below each other on a phone.
    .PARAMETER Content
        The numbers of New-UDNumber. Other components work too.
    .PARAMETER Id
        The component's id.
    .PARAMETER MinimumWidth
        The narrowest a column may get, as CSS, such as 160px, or 160 for pixels. Without it, 200px.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .EXAMPLE
        New-UDNumberGroup -Content {
            New-UDNumber -Value 128 -Label 'Servers'
            New-UDNumber -Value 0.9997 -Label 'Availability' -Format percent:2
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][scriptblock]$Content,
        [string]$Id = [guid]::NewGuid().ToString(),
        [string]$MinimumWidth,
        [string]$ClassName,
        [hashtable]$Style
    )
    $component = @{
        type     = 'ud-number-group'
        id       = $Id
        assetId  = $Script:AssetId
        isPlugin = $true
        children = @(& $Content)
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name MinimumWidth, ClassName, Style
    $component
}

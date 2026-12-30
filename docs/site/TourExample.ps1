# The parts of PSU the examples of the tour module need: a tour explains a page, so its examples have a few
# components of a page too. Build-Site.ps1 dot-sources this file; src/tour.jsx draws what the stubs return.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'Stubs of the PSU commands')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The module calls the stub of Set-UDElement, and a module sees only global functions')]
param()

function New-UDButton {
    param([string]$Id, [string]$Text, [string]$Variant = 'contained', [scriptblock]$OnClick)
    # no server on the site: the script runs now, and a click sends the commands it gave
    $global:TourCommands = [System.Collections.Generic.List[object]]::new()
    function global:Set-UDElement { param([string]$Id, [hashtable]$Properties) $global:TourCommands.Add(@{ id = $Id; command = $Properties.command }) }
    try { if ($OnClick) { $null = & $OnClick } } finally { Remove-Item -Path function:global:Set-UDElement }
    @{ type = 'site-button'; id = $Id; text = $Text; variant = $Variant; commands = $global:TourCommands.ToArray() }
    Remove-Variable -Name TourCommands -Scope Global
}
function New-UDTextbox { param([string]$Id, [string]$Label, [string]$Value) @{ type = 'site-textbox'; id = $Id; label = $Label; value = $Value } }
function New-UDSelectOption { param([string]$Name, [string]$Value) @{ name = $Name; value = $Value } }
function New-UDSelect { param([string]$Id, [string]$Label, [string]$DefaultValue, [scriptblock]$Option) @{ type = 'site-select'; id = $Id; label = $Label; value = $DefaultValue; options = @(& $Option) } }
function New-UDLink { param([string]$Text, [string]$Url) @{ type = 'site-link'; text = $Text; url = $Url } }

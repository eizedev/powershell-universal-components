<#
    Showcase app for PowerShellUniversal.Component.Tour: a small portal for machines that explains itself.
    Guide.ps1: the tours and the checklist, on every page.
    Machines.ps1: a list of machines, with hints and a highlight.
    Order.ps1: an order form, which the tour "Your first order" leads through.
    Blocks.ps1: each building block alone.

    All data is invented, and an order goes nowhere. What a reader has seen stays in their browser.

    Use it through the module (an app's content is then: New-UDTourShowcase), or copy this folder
    and let an app's content run this file: & '<folder>/Showcase.ps1'.
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'The page files use them')]
param()

# Each use takes a copy, .Clone(): New-UDElement writes into the table it gets, and several readers at the same
# time would write into the same one.
$column = @{ style = @{ maxWidth = '1100px'; margin = '0 auto'; padding = '8px 0 96px' } }
$intro = @{ style = @{ margin = '8px 0 24px'; lineHeight = '1.5' } }
$row = @{ style = @{ display = 'flex'; flexWrap = 'wrap'; gap = '12px'; alignItems = 'center'; margin = '0 0 16px' } }

# every page runs this file, so the tours go on when the reader changes the page
$guide = Join-Path $PSScriptRoot 'Guide.ps1'
# the panel "Code of this example"
$codePanel = Join-Path $PSScriptRoot 'CodePanel.ps1'

New-UDApp -Title 'Tours for PowerShell Universal' -Pages @(
    . (Join-Path $PSScriptRoot 'Machines.ps1')
    . (Join-Path $PSScriptRoot 'Order.ps1')
    . (Join-Path $PSScriptRoot 'Blocks.ps1')
)

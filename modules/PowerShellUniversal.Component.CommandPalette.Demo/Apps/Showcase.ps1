<#
    Showcase app for PowerShellUniversal.Component.CommandPalette: a small IT portal the reader gets around in with Ctrl+K.
    Data.ps1: the servers, people, customers and tickets.
    Palette.ps1: the command palette in the header of every page, with what it searches.
    Links.psd1: entries of the palette as data.
    Tours.ps1: two tours that the palette starts.
    Overview.ps1, Servers.ps1, People.ps1, Customers.ps1, Order.ps1: the pages.

    All data is invented, and no action changes anything. What a reader used last stays in their browser.

    Use it through the module (an app's content is then: New-UDCommandPaletteShowcase), or copy this folder
    and let an app's content run this file: & '<folder>/Showcase.ps1'.
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'The page files use them')]
param()

# Each use takes a copy, .Clone(): New-UDElement writes into the table it gets, and several readers at the same
# time would write into the same one.
$column = @{ style = @{ maxWidth = '1100px'; margin = '0 auto'; padding = '8px 0 64px' } }
$intro = @{ style = @{ margin = '8px 0 24px'; lineHeight = '1.5' } }
$row = @{ style = @{ display = 'flex'; flexWrap = 'wrap'; gap = '12px'; alignItems = 'center'; margin = '0 0 16px' } }

. (Join-Path $PSScriptRoot 'Data.ps1')
$palette = Join-Path $PSScriptRoot 'Palette.ps1'
# every page runs this file, so a tour goes on when the reader changes the page
$tours = Join-Path $PSScriptRoot 'Tours.ps1'

$pages = @(
    . (Join-Path $PSScriptRoot 'Overview.ps1')
    . (Join-Path $PSScriptRoot 'Servers.ps1')
    . (Join-Path $PSScriptRoot 'People.ps1')
    . (Join-Path $PSScriptRoot 'Customers.ps1')
    . (Join-Path $PSScriptRoot 'Order.ps1')
)
New-UDApp -Title 'IT portal' -HeaderContent { . $palette -Pages $pages } -Pages $pages

<#
    Showcase app for PowerShellUniversal.Component.Survey: four forms with invented data, one file each.
    Server.ps1: a request whose lists and steps follow the answers, with a draft that survives a reload.
    Order.ps1: several servers in one request, an entry for each.
    Onboarding.ps1: a form whose fields are the rows of onboarding-form.csv.
    Incident.ps1: a SurveyJS definition from incident-form.json, with a list from PowerShell.

    The answers come from the reader's browser, and a reader can send other ones than the form would. So
    every -OnFinish takes the same three steps: it refuses an answer of the wrong kind, such as a list for a
    text field, gives each answer its type, and checks the values. Nothing leaves the app: the draft lives in
    $Session, in the server's memory for the reader's session, and a finished form shows the checked answers.

    Use it through the module (an app's content is then: New-UDSurveyShowcase), or copy this folder
    and let an app's content run this file: & '<folder>/Showcase.ps1'.
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'The page files use them')]
param()

#region The layout of the pages: a page file that you copy needs these four values
# Each use takes a copy, .Clone(): New-UDElement writes into the table it gets. Several readers at the same time
# would write into the same one, a key ends up in it twice, and every page that uses it fails from then on.
# a form as wide as a desktop window reads badly: text and form share one column
$column = @{ style = @{ maxWidth = '820px'; margin = '0 auto'; padding = '8px 0 32px' } }
$question = @{ style = @{ margin = '8px 0 24px'; lineHeight = '1.5' } }
# what a page shows below its form
$below = @{ style = @{ marginTop = '32px' } }
$codeBlock = @{ style = @{ margin = '0'; padding = '16px'; maxHeight = '420px'; overflow = 'auto'; fontSize = '13px'; border = '1px solid rgba(128, 128, 128, 0.4)'; borderRadius = '8px' }; tabIndex = 0 }
#endregion

function Get-SourceLine {
    <# .SYNOPSIS The lines of a page's file between "#region <Region>" and "#endregion", which the page shows below its form. Only for the showcase. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$File, [Parameter(Mandatory)][string]$Region)
    $source = Get-Content -LiteralPath (Join-Path $PSScriptRoot $File) -Raw
    $found = [regex]::Match($source, "(?s)#region $Region\r?\n(?<indent> *)(?<lines>.+?)\r?\n *#endregion")
    $found.Groups['lines'].Value -replace "(?m)^$($found.Groups['indent'].Value)"
}

# The data of a page and its checks stand in a file of their own, <page>.Data.ps1. A script such as -OnFinish
# loads it again, and with it Answers.ps1, which the pages share: PSU hands a script only the variables it
# names itself, and no functions of an app that runs from a module. Never keep a check as a script block in a variable: several readers at the same time
# share it, its result gets lost, and the form takes what the check would have refused.
# $ErrorActionPreference = 'Stop' in these scripts: a check that fails must not let the answers through.
New-UDApp -Title 'Survey for PowerShell Universal' -Pages @(
    . (Join-Path $PSScriptRoot 'Server.ps1')
    . (Join-Path $PSScriptRoot 'Order.ps1')
    . (Join-Path $PSScriptRoot 'Onboarding.ps1')
    . (Join-Path $PSScriptRoot 'Incident.ps1')
)

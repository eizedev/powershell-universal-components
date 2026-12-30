#Requires -Version 7.4

<#
.SYNOPSIS
    Creates a component module and its demo module from the template, ready to build.

.DESCRIPTION
    Copies build/new-module/ into modules/PowerShellUniversal.Component.<Name> and .Demo. The template is a
    small working component that keeps the module standard (docs/development/module-standard.md): tokens for
    one component and for all, the shared parameters, Enlarge and Full screen, -NoCard, texts in English
    and German, data from SQL, REST and PowerShell, an event and the answer to Get-UDElement.
    It takes the package versions the other modules use, and enters both modules in the build matrix of
    ci.yml and in the issue and discussion forms.
    It changes nothing when one of the modules exists. What it cannot do, it prints at the end.

.PARAMETER Name
    The component's name in PascalCase, such as Gantt. Gives New-UD<Name>, the type ud-<name> and the
    tokens --psu-<name>-*.

.PARAMETER Description
    One sentence that says what the component does. It goes into the manifest, the README and the help.

.EXAMPLE
    ./build/New-Module.ps1 -Name Gauge -Description 'Gauges for PowerShell Universal apps.'

.OUTPUTS
    System.IO.DirectoryInfo of the two new module folders.
#>
[CmdletBinding(SupportsShouldProcess)]
[OutputType([System.IO.DirectoryInfo])]
param(
    [Parameter(Mandatory)][ValidatePattern('^[A-Z][A-Za-z0-9]+$', Options = 'None')][ValidateScript({ $_ -ne 'Sample' }, ErrorMessage = 'Sample is the name inside the template.')][string]$Name,
    # it goes into a manifest, a script's help and a README as it is, so "#>" would end the help
    [Parameter(Mandatory)][ValidatePattern('^(?!.*#>)[\x20!\x23-\x26\x28-\x5B\x5D-\x7E]+\z', ErrorMessage = 'Write the description in ASCII, without quotes, backslashes and "#>".')][string]$Description
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$modules = Join-Path $repo 'modules'
$module = "PowerShellUniversal.Component.$Name"
$targets = [ordered]@{ component = $module; demo = "$module.Demo" }

function Write-Text {
    param([string]$Path, [string]$Text)
    $null = New-Item -ItemType Directory -Path (Split-Path -Parent $Path) -Force
    [System.IO.File]::WriteAllText($Path, $Text)
}

# "Sample" and "sample" stand for the name in the template, in its texts and its file names
function Convert-Template {
    param([string]$Text, [string]$Description)
    # the description last, since it may hold the word "sample" itself
    $Text.Replace('Sample', $Name).Replace('sample', $Name.ToLowerInvariant()).Replace('ONE_SENTENCE', $Description)
}

# the newest version of each package among the other modules
function Get-UsedVersion {
    param([string]$Package)
    $versions = foreach ($file in Get-ChildItem -Path (Join-Path $modules '*' 'package.json')) {
        $json = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json -AsHashtable
        foreach ($kind in 'dependencies', 'devDependencies') { if ($json[$kind]) { $json[$kind][$Package] } }
    }
    $newest = $versions | Where-Object { $_ } | Sort-Object { [semver]$_ } | Select-Object -Last 1
    if (-not $newest) { throw "No module uses $Package." }
    $newest
}

foreach ($target in $targets.Values) {
    if (Test-Path -LiteralPath (Join-Path $modules $target)) { throw "modules/$target exists." }
}
if (-not $PSCmdlet.ShouldProcess("modules/$module and its demo", 'Create')) { return }

foreach ($part in $targets.Keys) {
    $template = Join-Path $PSScriptRoot 'new-module' $part
    $guid = [guid]::NewGuid().ToString()
    foreach ($file in Get-ChildItem -LiteralPath $template -Recurse -File) {
        # a package.json with the versions 0.0.0 would get security updates from Dependabot, so it has another name here
        $relative = [System.IO.Path]::GetRelativePath($template, $file.FullName).Replace('package.template.json', 'package.json')
        $path = Join-Path $modules $targets[$part] (Convert-Template -Text $relative)
        $text = Convert-Template -Text ([System.IO.File]::ReadAllText($file.FullName)) -Description $Description
        if ($file.Extension -eq '.psd1') {
            $text = [regex]::Replace($text, '00000000-0000-0000-0000-00000000000\d', $guid).Replace('(c) 2026', ('(c) {0:yyyy}' -f (Get-Date)))
        }
        if ($file.Name -eq 'package.template.json') {
            $text = [regex]::Replace($text, '"([^"]+)": "0\.0\.0"', { param($match) '"{0}": "{1}"' -f $match.Groups[1].Value, (Get-UsedVersion $match.Groups[1].Value) })
        }
        Write-Text -Path $path -Text $text
    }
}

# the rules of the standard, all open; tests/js/module-state.test.js reads the file
$page = Get-Content -LiteralPath (Join-Path $repo 'docs' 'development' 'module-standard.md')
$rules = [ordered]@{}
foreach ($line in $page) { if ($line -match '^### \d+\. (.+)$') { $rules[$Matches[1]] = [ordered]@{ state = 'open' } } }
Write-Text -Path (Join-Path $modules $module 'standard.json') -Text (($rules | ConvertTo-Json) + "`n")

$ci = Join-Path $repo '.github' 'workflows' 'ci.yml'
$text = [System.IO.File]::ReadAllText($ci)
$matrix = [regex]::Match($text, '(?m)^(\s+module: )\[("PowerShellUniversal\.Component\.[^\]]+)\]')
if (-not $matrix.Success) { throw 'The build matrix was not found in ci.yml.' }
$entries = @($matrix.Groups[2].Value -split ', ' | ForEach-Object { $_.Trim('"') }) + @($targets.Values) | Sort-Object -Unique
Write-Text -Path $ci -Text $text.Replace($matrix.Value, ('{0}["{1}"]' -f $matrix.Groups[1].Value, ($entries -join '", "')))

# in front of the forms' last choice
foreach ($form in Get-ChildItem -Path (Join-Path $repo '.github' '*_TEMPLATE' '*.yml')) {
    $text = [System.IO.File]::ReadAllText($form.FullName)
    $new = [regex]::Replace($text, '(?m)^(\s+- )Several or the site', "`$1$Name`n`$0")
    if ($new -ne $text) { Write-Text -Path $form.FullName -Text $new }
}

Push-Location -LiteralPath (Join-Path $modules $module)
try {
    npm install --package-lock-only --ignore-scripts --no-audit --no-fund --loglevel=error | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "npm could not write the lock file ($LASTEXITCODE)." }
}
finally { Pop-Location }

Write-Information -InformationAction Continue -MessageData @"
Created modules/$module and modules/$module.Demo. Next:
1. Write modules/$module/library.json: what the library can do and what becomes a parameter. A maintainer picks from it.
2. Add the library to package.json: its newest stable version, pinned, after a look at its known problems (CONTRIBUTING.md, Dependencies). Put it in the place of the list in Components/$Name.jsx.
3. Work through docs/development/module-standard.md and keep modules/$module/standard.json up to date.
4. Write docs/$($Name.ToLowerInvariant())/index.md and docs/$($Name.ToLowerInvariant())/demo.md, which the manifests link, with their entries in zensical.toml. Add themes.md, live examples there and in docs/try.md, a picture for light and dark on the start page and in the README, a film in the README with its app in examples/ and its scene in docs/site/films/scenes.mjs, and the tests. tests/js/module-complete.test.js names what is missing.
5. Ask a maintainer for the label "$($Name.ToLowerInvariant())".
Check with: npm run standard -- $Name; npm test; ./build/Build-Module.ps1 -Module $module
and Invoke-Pester -Path tests/powershell/ModuleManifests.Tests.ps1, which fails until the pages exist.
"@
foreach ($target in $targets.Values) { Get-Item -LiteralPath (Join-Path $modules $target) }

#Requires -Version 7.4
# Pester tests for build/Build-Module.ps1 with a component module (a JavaScript bundle). They need the
# module's packages (npm ci in its folder) and run webpack, so they are skipped where those are not
# installed (CI's PowerShell job; its build job builds every module). The pivot module's build job runs
# the Describe "Build-Module.ps1 with the pivot module" (ci.yml selects it by that name); it also holds
# the checks against the pivot module's installed packages.

BeforeDiscovery {
    $script:component = 'PowerShellUniversal.Component.Perspective'
    $repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:installed = Test-Path -LiteralPath (Join-Path $repo 'modules' $script:component 'node_modules' 'webpack')
    # the split modules: those with a Public/ folder, and whether their packages are installed
    $script:splitModules = @(Get-ChildItem -Path (Join-Path $repo 'modules' '*' 'Public') -Directory | ForEach-Object {
            @{ Name = $_.Parent.Name; HasPackages = Test-Path -LiteralPath (Join-Path $_.Parent.FullName 'node_modules' 'webpack') }
        })
    $pivotPackages = Join-Path $repo 'modules' 'PowerShellUniversal.Component.Pivot' 'node_modules'
    $script:pivotInstalled = Test-Path -LiteralPath (Join-Path $pivotPackages 'webpack')
    $script:pivotkitReactInstalled = Test-Path -LiteralPath (Join-Path $pivotPackages 'pivotkit-react')
}

BeforeAll {
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:component = 'PowerShellUniversal.Component.Perspective'
}

Describe 'Build-Module.ps1 with a component module' {
    It 'returns only the built module folder, so $out = ./build/Build-Module.ps1 can be passed on (#94)' -Skip:(-not $installed) {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module $script:component -OutputPath (Join-Path $TestDrive 'out') -SkipNpmInstall 6>$null
        @($built).Count | Should -Be 1 -Because ('npm and webpack write to the host, not the pipeline: {0}' -f ((@($built) | Where-Object { $_ -isnot [System.IO.DirectoryInfo] } | Select-Object -First 3) -join ' | '))
        $built | Should -BeOfType [System.IO.DirectoryInfo]
        Join-Path $built.FullName "$script:component.psd1" | Should -Exist
    }
}

Describe 'Get-ThirdPartyNotice.ps1: the licences of the bundled packages' {
    BeforeAll {
        $script:notice = Join-Path $script:repo 'build' 'Get-ThirdPartyNotice.ps1'
        # a module folder with a lock file and node_modules, without npm or a network
        $script:packageFolder = {
            param([hashtable]$Packages)
            $folder = Join-Path $TestDrive ([guid]::NewGuid().ToString('n'))
            $lock = [ordered]@{ name = 'probe'; lockfileVersion = 3; packages = [ordered]@{ '' = @{ name = 'probe' } } }
            foreach ($name in $Packages.Keys) { $lock.packages["node_modules/$name"] = $Packages[$name] }
            $null = New-Item -ItemType Directory -Path $folder
            $lock | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $folder 'package-lock.json')
            $folder
        }
    }

    It 'writes each installed runtime package with its licence file, and leaves dev packages out' {
        $folder = & $script:packageFolder @{ 'lib-a' = @{ version = '1.0.0'; license = 'MIT' }; 'tool-b' = @{ version = '2.0.0'; license = 'MIT'; dev = $true } }
        $null = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' 'lib-a')
        Set-Content -LiteralPath (Join-Path $folder 'node_modules' 'lib-a' 'LICENSE') -Value 'MIT licence of lib-a'
        $text = (& $script:notice -Path $folder) -join "`n"
        $text | Should -Match 'lib-a 1\.0\.0 \(MIT\)'
        $text | Should -Match 'MIT licence of lib-a'
        $text | Should -Not -Match 'tool-b'
    }

    It 'takes the licence of a package that ships none from build/licenses/, with its source' {
        $folder = & $script:packageFolder @{ '@event-calendar/core' = @{ version = '5.24.2'; license = 'MIT' }; 'lib-c' = @{ version = '1.0.0'; license = 'ISC' } }
        foreach ($name in '@event-calendar/core', 'lib-c') {
            $dir = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' $name) -Force
            @{ name = $name; license = 'MIT'; author = 'someone' } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $dir 'package.json')
        }
        $text = (& $script:notice -Path $folder) -join "`n"
        $text | Should -Match 'Source: https://github\.com/vkurko/calendar/blob/v5\.24\.2/LICENSE'
        $text | Should -Match 'Copyright \(c\) 2021 vkurko'
        # without an override, the licence the package.json names
        $text | Should -Match 'The package ships no licence file\. License: MIT; author: someone\.'
        $text | Should -Not -Match 'Version: 5\.24\.2'
    }

    It 'stops when the licence in build/licenses/ is for another version than the locked one' {
        $folder = & $script:packageFolder @{ '@event-calendar/core' = @{ version = '0.0.1'; license = 'MIT' } }
        $null = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' '@event-calendar/core') -Force
        { & $script:notice -Path $folder } | Should -Throw '*the lock file has 0.0.1: check the licence of that version*'
    }

    It 'stops when the source of a licence in build/licenses/ names another version than its Version line' {
        $folder = & $script:packageFolder @{ 'lib-d' = @{ version = '2.0.0'; license = 'MIT' } }
        $null = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' 'lib-d') -Force
        # a copy of the script reads build/licenses/ next to itself, so the repository stays untouched
        $build = New-Item -ItemType Directory -Path (Join-Path $TestDrive 'build' 'licenses') -Force
        $notice = Copy-Item -LiteralPath $script:notice -Destination $build.Parent.FullName -PassThru
        $override = Join-Path $build 'lib-d.txt'
        Set-Content -LiteralPath $override -Value "Version: 2.0.0`nSource: https://example.org/lib-d/blob/v1.0.0/LICENSE`n`nMIT"
        { & $notice -Path $folder } | Should -Throw '*the lock file has 2.0.0*'
        Set-Content -LiteralPath $override -Value "Version: 2.0.0`nSource: https://example.org/lib-d/blob/v2.0.0/LICENSE`n`nMIT"
        (& $notice -Path $folder) -join "`n" | Should -Match 'blob/v2\.0\.0/LICENSE'
    }

    It 'adds the licence of a library inside a package that has a licence of its own' {
        $folder = & $script:packageFolder @{ '@bwip-js/browser' = @{ version = '4.11.4'; license = 'MIT' } }
        $dir = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' '@bwip-js/browser') -Force
        Set-Content -LiteralPath (Join-Path $dir 'LICENSE') -Value 'the licence of the package'
        $text = (& $script:notice -Path $folder) -join "`n"
        $text | Should -Match 'the licence of the package'
        $text | Should -Match 'Copyright \(c\) 2004-2024 Terry Burton'
    }

    It 'takes the file of a second version of a package' {
        $folder = & $script:packageFolder @{ '@svar-ui/lib-dom' = @{ version = '0.12.2'; license = 'MIT' } }
        $null = New-Item -ItemType Directory -Path (Join-Path $folder 'node_modules' '@svar-ui/lib-dom') -Force
        (& $script:notice -Path $folder) -join "`n" | Should -Match 'lib-dom@0\.12\.2/package\.json'
    }

    It 'skips an optional package that is not installed (one for another platform)' {
        $folder = & $script:packageFolder @{ 'native-x' = @{ version = '1.0.0'; license = 'MIT'; optional = $true } }
        @(& $script:notice -Path $folder) | Should -BeNullOrEmpty
    }

    It 'stops with what to do when a required package is not installed' {
        $folder = & $script:packageFolder @{ 'lib-a' = @{ version = '1.0.0'; license = 'MIT' } }
        { & $script:notice -Path $folder } | Should -Throw '*node_modules/lib-a is in package-lock.json but not installed; run npm ci*'
    }
}

Describe 'Build-Module.ps1 with a split module: <Name>' -ForEach $splitModules {
    It '<Name>: the built module carries its Public/ and Private/ files (the pivot module also its settings and C# sources) and exports the manifest''s commands (#163, #169)' -Skip:(-not $HasPackages) {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module $Name -OutputPath (Join-Path $TestDrive 'out') -SkipNpmInstall 6>$null
        $source = Join-Path $script:repo 'modules' $Name
        foreach ($file in Get-ChildItem -LiteralPath (Join-Path $source 'Public'), (Join-Path $source 'Private') -Include '*.ps1', '*.cs' -File -Recurse) {
            Join-Path $built.FullName ([System.IO.Path]::GetRelativePath($source, $file.FullName)) | Should -Exist
        }
        Join-Path $built.FullName 'Private' 'SHARED.txt' | Should -Exist
        # the built folder loads on its own and exports the manifest's commands (CI's build job runs the
        # same check on every component module it builds)
        { & (Join-Path $script:repo 'build' 'Test-BuiltModule.ps1') -Path $built.FullName } | Should -Not -Throw
    }
}

Describe 'Build-Module.ps1 with the pivot module' {
    BeforeAll {
        $script:pivot = 'PowerShellUniversal.Component.Pivot'
        $script:pivotCore = Join-Path $script:repo 'modules' $script:pivot 'node_modules' 'pivotkit-core'

        # pivotkit-react's TIP_IDS and NOTICE_IDS, read from its bundle: the package does not export them.
        # 0.8 derives both from TIPS (the notices have kind: "notice"), 0.9 writes them as lists.
        function Get-PivotkitTipId {
            param([string]$Package)
            $file = Get-ChildItem -LiteralPath (Join-Path $Package 'dist') -Recurse -Filter '*.js' |
                Where-Object { (Get-Content -LiteralPath $_.FullName -Raw).Contains('var TIP_IDS = ') } | Select-Object -First 1
            if (-not $file) { throw "pivotkit-react's bundle declares no TIP_IDS: update this reader." }
            $text = Get-Content -LiteralPath $file.FullName -Raw
            $strings = { param($List) @([regex]::Matches($List, '"([A-Za-z0-9-]+)"') | ForEach-Object { $_.Groups[1].Value }) }
            $tips = [regex]::Match($text, 'var TIP_IDS = Object\.freeze\(\[([^\]]*)\]\)')
            $notices = [regex]::Match($text, 'var NOTICE_IDS = Object\.freeze\(\[([^\]]*)\]\)')
            if ($tips.Success -and $notices.Success) {
                return [pscustomobject]@{ Tips = & $strings $tips.Groups[1].Value; Notices = & $strings $notices.Groups[1].Value }
            }
            if (-not $text.Contains('var TIP_IDS = Object.freeze(TIPS.filter((t) => t.kind !== "notice")')) { throw "pivotkit-react's TIP_IDS has a shape this reader does not know: update it." }
            $start = $text.IndexOf('var TIPS = Object.freeze([')
            $block = $text.Substring($start, $text.IndexOf('var TIP_IDS = ') - $start)
            # each entry starts with its id; a notice says so in the next line
            $entries = [regex]::Matches($block, '(?m)^    id: "([A-Za-z0-9-]+)",\r?\n(    kind: "notice")?')
            [pscustomobject]@{
                Tips    = @($entries | Where-Object { -not $_.Groups[2].Success } | ForEach-Object { $_.Groups[1].Value })
                Notices = @($entries | Where-Object { $_.Groups[2].Success } | ForEach-Object { $_.Groups[1].Value })
            }
        }
    }

    It '-Tips takes the tip ids of the installed pivotkit-react, and its help lists them and the notices (#154)' -Skip:(-not $pivotkitReactInstalled) {
        $installed = Get-PivotkitTipId -Package (Join-Path $script:repo 'modules' $script:pivot 'node_modules' 'pivotkit-react')
        $installed.Tips.Count | Should -BeGreaterThan 10 -Because 'the reader found the tips'
        $installed.Notices.Count | Should -BeGreaterThan 0 -Because 'the reader found the notices'
        # read from the source: importing the module needs PSU's types
        $settings = Join-Path $script:repo 'modules' $script:pivot 'Private' 'Settings' 'Fields.ps1'
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($settings, [ref]$null, [ref]$null)
        $assignment = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and $n.Left.Extent.Text -eq '$Script:TipIds' }, $false)
        $tipIds = $assignment.Right.Expression.SafeGetValue()
        # the same ids in the same spelling; the order does not matter
        ($tipIds | Sort-Object -CaseSensitive) -join ',' | Should -BeExactly (($installed.Tips | Sort-Object -CaseSensitive) -join ',')
        $command = Join-Path $script:repo 'modules' $script:pivot 'Public' 'New-UDPivotReport.ps1'
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($command, [ref]$null, [ref]$null)
        $function = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'New-UDPivotReport' }, $false)
        $help = $function.GetHelpContent().Parameters['TIPS'] -replace '\s+', ' '
        $listed = [regex]::Match($help, 'the ids of the tips allowed \(([^;]+); the notices (.+?) always show\)')
        $listed.Success | Should -BeTrue -Because "the help of -Tips lists the ids: $help"
        (($listed.Groups[1].Value -split ', ') | Sort-Object -CaseSensitive) -join ',' | Should -BeExactly (($installed.Tips | Sort-Object -CaseSensitive) -join ',')
        (($listed.Groups[2].Value -split ', | and ') | Sort-Object -CaseSensitive) -join ',' | Should -BeExactly (($installed.Notices | Sort-Object -CaseSensitive) -join ',')
    }

    It '-HelpTopics takes the built-in questions of the installed pivotkit-react, in its order, and its help lists them (#283)' -Skip:(-not $pivotkitReactInstalled) {
        # the help chunk lists each question as an entry of HELP_TOPICS: "id" first, "group" next
        $dist = Join-Path $script:repo 'modules' $script:pivot 'node_modules' 'pivotkit-react' 'dist'
        $chunk = Get-ChildItem -LiteralPath $dist -Recurse -Filter '*.js' -File |
            Where-Object { (Get-Content -LiteralPath $_.FullName -Raw).Contains('var HELP_TOPICS = Object.freeze([') } | Select-Object -First 1
        if (-not $chunk) { throw "pivotkit-react's bundle declares no HELP_TOPICS: update this reader." }
        $text = Get-Content -LiteralPath $chunk.FullName -Raw
        $start = $text.IndexOf('var HELP_TOPICS = Object.freeze([')
        $block = $text.Substring($start, $text.IndexOf('var ', $start + 10) - $start)
        $installed = @([regex]::Matches($block, '(?m)^    id: "([a-z0-9-]+)",\r?\n    group: ') | ForEach-Object { $_.Groups[1].Value })
        $installed.Count | Should -BeGreaterThan 20 -Because 'the reader found the questions'
        $settings = Join-Path $script:repo 'modules' $script:pivot 'Private' 'Settings' 'Help.ps1'
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($settings, [ref]$null, [ref]$null)
        $assignment = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and $n.Left.Extent.Text -eq '$Script:HelpTopicIds' }, $false)
        $assignment.Right.Expression.SafeGetValue() -join ',' | Should -BeExactly ($installed -join ',')
        $command = Join-Path $script:repo 'modules' $script:pivot 'Public' 'New-UDPivotReport.ps1'
        $ast = [System.Management.Automation.Language.Parser]::ParseFile($command, [ref]$null, [ref]$null)
        $function = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'New-UDPivotReport' }, $false)
        $help = $function.GetHelpContent().Parameters['HELPTOPICS'] -replace '\s+', ' '
        $listed = [regex]::Match($help, 'or their ids \(([^)]+)\)')
        $listed.Success | Should -BeTrue -Because "the help of -HelpTopics lists the ids: $help"
        $listed.Groups[1].Value -split ', ' -join ',' | Should -BeExactly ($installed -join ',')
    }

    It 'the built module carries pivotkit-core''s view-file and view schemas of the version the bundle uses (#138)' -Skip:(-not $pivotInstalled) {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module $script:pivot -OutputPath (Join-Path $TestDrive 'out') -SkipNpmInstall 6>$null
        $lock = Get-Content -LiteralPath (Join-Path $script:repo 'modules' $script:pivot 'package-lock.json') -Raw | ConvertFrom-Json -AsHashtable
        $installed = (Get-Content -LiteralPath (Join-Path $script:pivotCore 'package.json') -Raw | ConvertFrom-Json).version
        $installed | Should -Be $lock.packages['node_modules/pivotkit-core'].version
        foreach ($name in 'view-file-1.json', 'view-file-2.json', 'view-2.json') {
            $file = Join-Path $built.FullName 'schema' $name
            $file | Should -Exist
            (Get-FileHash -LiteralPath $file).Hash | Should -Be (Get-FileHash -LiteralPath (Join-Path $script:pivotCore 'schema' $name)).Hash
        }
    }

    It 'the import worker''s file name carries the module version, and the bundle starts that file (#299)' -Skip:(-not $pivotInstalled) {
        # PSU finds a registered file by its name: two installed versions must never share the worker's
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module $script:pivot -OutputPath (Join-Path $TestDrive 'out') -SkipNpmInstall 6>$null
        $version = (Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' $script:pivot "$script:pivot.psd1")).ModuleVersion
        $workers = @(Get-ChildItem -LiteralPath $built.FullName -Filter 'import-worker.*.js' -File)
        $workers.Count | Should -Be 1
        $workers[0].Name | Should -Match ('^import-worker\.{0}\.[0-9a-f]+\.js$' -f [regex]::Escape($version))
        $bundle = Get-ChildItem -LiteralPath $built.FullName -Filter 'index.*.bundle.js' -File
        (Get-Content -LiteralPath $bundle.FullName -Raw).Contains(('"{0}"' -f $workers[0].Name)) | Should -BeTrue -Because 'the bundle starts the worker by its file name'
    }
}

#Requires -Version 7.4
# Pester tests for the manifests of every module: what the PowerShell Gallery shows a newcomer. The
# project link is the module's page on the docs site, and the description names it in its opening
# clause (#200).

BeforeDiscovery {
    $script:modules = @(Get-ChildItem -Path (Join-Path $PSScriptRoot '..' '..' 'modules' '*' '*.psd1') -File |
            Where-Object { $_.BaseName -eq $_.Directory.Name } | ForEach-Object { @{ Name = $_.BaseName } })
}

BeforeAll {
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    # the docs site's address, from its one place
    $script:siteUrl = [regex]::Match((Get-Content (Join-Path $script:repo 'zensical.toml') -Raw), '(?m)^site_url\s*=\s*"([^"]+)"').Groups[1].Value
}

Describe 'The manifest of <Name>' -ForEach $script:modules {
    BeforeAll {
        $script:manifest = Import-PowerShellDataFile (Join-Path $script:repo 'modules' $Name "$Name.psd1")
        $script:projectUri = $script:manifest.PrivateData.PSData.ProjectUri
    }

    It 'links a page of the docs site as its project' {
        $script:siteUrl | Should -Match '^https://.+/$'
        $script:projectUri | Should -BeLike "$($script:siteUrl)*/"
        # the page exists: docs/<path>index.md or docs/<path without the slash>.md
        $path = $script:projectUri.Substring($script:siteUrl.Length).TrimEnd('/')
        $pages = @((Join-Path $script:repo 'docs' $path 'index.md'), (Join-Path $script:repo 'docs' "$path.md"))
        @($pages | Where-Object { Test-Path -LiteralPath $_ }).Count | Should -Be 1
    }

    It 'names that page in the opening clause of its description, before the list of what it does' {
        # "<what it is> (docs: <page>): <what it does>", the link before the first colon of the text
        $script:manifest.Description | Should -Match ('^[^:]+ \(docs: {0}\): ' -f [regex]::Escape($script:projectUri))
    }
}

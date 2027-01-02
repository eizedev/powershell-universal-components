$ErrorActionPreference = 'Stop'

# One function per file: Public/ holds the exported commands, Private/ the helpers. A new file in
# Public/ also goes into FunctionsToExport in the .psd1, or PowerShell does not export it.
$public = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'Public') -Filter '*.ps1' -File)
$private = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'Private') -Filter '*.ps1' -File)
# The build copies the repository's shared/powershell/*.ps1 into Private/ and writes SHARED.txt there;
# from a source checkout they are loaded from shared/ directly.
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'Private' 'SHARED.txt'))) {
    $private += Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot '..' '..' 'shared' 'powershell') -Filter '*.ps1' -File
}
foreach ($file in $public + $private) { . $file.FullName }

# the bundle's asset id for the hashtable PSU renders (shared/powershell/Register-PSUComponentAsset.ps1)
$Script:AssetId = Register-PSUComponentAsset -Path $PSScriptRoot

# the tables all runspaces of the process share (Private/Get-UDCommandState.ps1)
$Script:StateName = 'PowerShellUniversal.Component.CommandPalette/1'
# a source that takes longer than this is slow (Private/Enter-UDCommandSearch.ps1)
$Script:SlowSearchMs = 1000
# protection against a search that returns far too much, and against windows nobody closes
$Script:MaxWindowScripts = 500
$Script:MaxWindows = 1000
# PSU or PowerShell sets these when a script runs, so an entry does not bring its own
$Script:LiveVariables = @(
    '_', 'args', 'error', 'EventData', 'false', 'host', 'input', 'null', 'PSCmdlet', 'PSItem', 'this', 'true',
    'Body', 'ClaimsPrincipal', 'ConnectionId', 'Cookies', 'DashboardHub', 'Headers', 'Request', 'Roles', 'SessionId', 'User'
)

Export-ModuleMember -Function $public.BaseName

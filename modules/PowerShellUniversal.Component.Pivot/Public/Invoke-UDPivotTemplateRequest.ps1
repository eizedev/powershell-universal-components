function Invoke-UDPivotTemplateRequest {
    <#
    .SYNOPSIS
        Lists, saves, publishes or deletes views for the report's event handlers; decides on the server
        who may do it.
    .DESCRIPTION
        New-UDPivotReport -TemplateStore registers event handlers that call this function with the
        $EventData of the report and the $User and $Roles PSU sets for the event. A list gives the shared
        views and the reader's own. A reader saves and deletes their own views; publishing and deleting shared views needs a role of -AdminRole, checked
        here with the event's $Roles - never with anything the browser sends. A list returns the views
        (Get-UDPivotStoreView), any other action nothing on success, and
        @{ error = '...' } when it refuses (the report shows the text). Only texts
        somebody threw (throw 'text') reach the browser: the module's own (a name, a limit, a busy store,
        rights) and those of the app's store. Any other error, such as a folder the server cannot write,
        goes to the app's log as a warning, and the reader gets a general text.
    .PARAMETER Key
        The key of the report's store (Register-UDPivotTemplateStore).
    .PARAMETER Action
        List, Save, Publish or Delete.
    .PARAMETER EventData
        The report's $EventData: name, view, scope; for a list late, when the report stopped waiting for it:
        then nothing is read, and the app's log gets a warning.
    .PARAMETER UserName
        $User of the event.
    .PARAMETER Roles
        $Roles of the event.
    .EXAMPLE
        Invoke-UDPivotTemplateRequest -Key $key -Action Save -EventData $EventData -UserName $User -Roles $Roles
    .OUTPUTS
        System.Collections.Hashtable: the views of a list, else only a refusal.
    .LINK
        https://powershell-universal-components.eize.dev/pivot/templates/
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{32}$')][string]$Key,
        [Parameter(Mandatory)][ValidateSet('List', 'Save', 'Publish', 'Delete')][string]$Action,
        [AllowNull()][object]$EventData,
        [AllowNull()][AllowEmptyString()][string]$UserName,
        [AllowNull()][AllowEmptyCollection()][string[]]$Roles
    )
    # -ErrorVariable gets the error itself, not each step it took through the module
    $errorMark = Get-UDPivotErrorMark -Cmdlet $PSCmdlet
    trap { Reset-UDPivotErrorVariable -Mark $errorMark; throw $_ }
    $entry = $null
    if (-not (Get-UDPivotStoreRegistry).TryGetValue($Key, [ref]$entry)) {
        return @{ error = 'This page is out of date (the app was restarted); reload it.' }
    }
    $settings = $entry.Settings
    $data = if ($null -ne $EventData) { $EventData } else { @{} }
    $scope = if ($Action -eq 'Delete' -and (Get-UDPivotEntryValue -InputObject $data -Name 'scope') -eq 'shared') { 'shared' } elseif ($Action -eq 'Publish') { 'shared' } else { 'user' }
    $isAdmin = Test-UDPivotRole -Roles $Roles -AdminRole $settings.AdminRole
    if ($Action -eq 'List' -and (Get-UDPivotEntryValue -InputObject $data -Name 'late') -eq $true) {
        # the browser stopped waiting: only it knows, as a store that hangs reports nothing
        Write-Warning ('Pivot template store: the saved views of report {0} in app {1} did not load within {2} seconds.' -f $settings.Report, $settings.App, $settings.Store.LoadTimeoutSec)
        return
    }
    if ($Action -eq 'List') { return Get-UDPivotStoreView -Store $settings.Store -UserName $UserName -SourceId $settings.SourceId -IsAdmin $isAdmin }
    if ($scope -eq 'shared' -and -not $isAdmin) { return @{ error = 'Only admins can change shared views.' } }
    if ($scope -eq 'user' -and [string]::IsNullOrWhiteSpace($UserName)) { return @{ error = 'Sign in to keep your own views.' } }
    try {
        $arguments = @{
            Store      = $settings.Store
            Action     = $Action
            Scope      = $scope
            UserName   = $UserName
            Name       = Get-UDPivotEntryValue -InputObject $data -Name 'name'
            SourceId   = $settings.SourceId
            SourceName = $settings.SourceName
        }
        # $null: the default of ConvertTo-UDPivotViewFile. A path takes the origin of an https default,
        # else of this event's request for an own view ($Headers of the handler: PSU sends Origin with an
        # event); a shared view names pivotkit's address then (Invoke-UDPivotTemplateStore)
        if ($null -ne $settings.SchemaUrl) { $arguments['SchemaUrl'] = $settings.SchemaUrl }
        $arguments['Headers'] = $PSCmdlet.SessionState.PSVariable.GetValue('Headers')
        if ($Action -ne 'Delete') { $arguments['View'] = Get-UDPivotEntryValue -InputObject $data -Name 'view' }
        Invoke-UDPivotTemplateStore @arguments
    }
    catch {
        # a refusal, of the module or of the app's store, is a text somebody threw: throw 'text' makes the
        # text the error's target, also when it is thrown on. Every other error, of a cmdlet, of .NET or of
        # PowerShell itself, can hold paths and system words, also after a catch that throws it on. An
        # empty text says nothing, and the report would take it for a save that worked
        $own = $_.TargetObject -is [string] -and $_.TargetObject.Trim() -and $_.TargetObject -ceq $_.Exception.Message -and $_.Exception.GetType() -eq [System.Management.Automation.RuntimeException]
        if ($own) { @{ error = $_.Exception.Message } }
        else {
            Write-Warning ('Pivot template store: {0} failed: {1}' -f $Action, $_.Exception.Message)
            @{ error = $Script:StoreFailedText }
        }
    }
}

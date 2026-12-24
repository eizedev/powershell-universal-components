function Get-UDPivotStoreView {
    <#
    .SYNOPSIS
        The views a template store holds for a report, as the answer the report gets: the shared ones and
        the reader's own.
    .DESCRIPTION
        A store of the app's own runs one call at a time. While it is busy, the answer says so at once,
        and the browser asks again: a call that waits here keeps a runspace of the app.
    .PARAMETER Store
        A store of New-UDPivotFileTemplateStore or New-UDPivotTemplateStore.
    .PARAMETER UserName
        The signed-in reader; without one there are no own views.
    .PARAMETER SourceId
        The id of the report's data.
    .PARAMETER IsAdmin
        The reader may delete shared views.
    .EXAMPLE
        Get-UDPivotStoreView -Store $store -UserName $user -SourceId 'tickets' -IsAdmin $false
    .OUTPUTS
        System.Collections.Hashtable: busy, or the answer of Read-UDPivotStoreView.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][object]$Store,
        [AllowEmptyString()][AllowNull()][string]$UserName,
        [Parameter(Mandatory)][AllowEmptyString()][string]$SourceId,
        [bool]$IsAdmin
    )
    $request = @{ Store = $Store; UserName = $UserName; SourceId = $SourceId; IsAdmin = $IsAdmin }
    if ($Store.Kind -eq 'File') { return Read-UDPivotStoreView @request }
    try { Invoke-UDPivotStoreLock -Name $Script:CustomStoreLockName -TimeoutSec $Script:StoreListLockTimeoutSec -ScriptBlock { Read-UDPivotStoreView @request } }
    catch {
        if ($_.Exception.Message -ne $Script:StoreBusyText) { throw }
        @{ busy = $true }
    }
}

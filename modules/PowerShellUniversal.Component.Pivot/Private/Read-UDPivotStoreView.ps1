function Read-UDPivotStoreView {
    <#
    .SYNOPSIS
        Reads the shared views and the reader's own from a template store (Get-UDPivotStoreView).
    .DESCRIPTION
        Views that cannot be read are left out with a warning, and the answer says that some are missing.
    .PARAMETER Store
        The template store.
    .PARAMETER UserName
        The signed-in reader; without one there are no own views.
    .PARAMETER SourceId
        The id of the report's data.
    .PARAMETER IsAdmin
        The reader may delete shared views.
    .EXAMPLE
        Read-UDPivotStoreView -Store $store -UserName $user -SourceId 'tickets' -IsAdmin $false
    .OUTPUTS
        System.Collections.Hashtable: templates (the views as JSON text, since PSU changes the keys of
        objects it sends) and failed.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][object]$Store,
        [AllowEmptyString()][AllowNull()][string]$UserName,
        [Parameter(Mandatory)][AllowEmptyString()][string]$SourceId,
        [bool]$IsAdmin
    )
    $failed = $false
    $list = [System.Collections.Generic.List[object]]::new()
    foreach ($scope in 'shared', 'user') {
        if ($scope -eq 'user' -and -not $UserName) { continue }
        try {
            foreach ($t in @(Invoke-UDPivotTemplateStore -Store $Store -Action List -Scope $scope -UserName $UserName -SourceId $SourceId)) {
                $list.Add([pscustomobject]@{ name = $t.Name; view = $t.View; scope = $scope; deletable = ($scope -eq 'user' -or $IsAdmin) })
            }
        }
        catch {
            $failed = $true
            Write-Warning ('Pivot template store ({0} views) left out: {1}' -f $scope, $_.Exception.Message)
        }
    }
    Limit-UDPivotTemplateList -List $list
    @{ templates = (ConvertTo-Json -InputObject $list.ToArray() -Depth 32 -Compress); failed = $failed }
}

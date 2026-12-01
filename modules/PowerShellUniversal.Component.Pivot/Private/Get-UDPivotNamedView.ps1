function Get-UDPivotNamedView {
    <#
    .SYNOPSIS
        The content of a view pivotkit-server publishes for a source, as the start view of
        New-UDPivotReport -Uri -View <name>; nothing where the server has no route for it.
    .DESCRIPTION
        GET /sources/{id}/views/{name} with the person's token (Invoke-UDPivotRestCall -ForReader). The
        answer depends on the person (a view that uses a field hidden from them is not there), so it is
        kept per token, for $Script:NamedViewCacheMinutes in this runspace.

        A 404 other than SOURCE_NOT_FOUND (a server without the route, a proxy's answer) and a success
        that holds no view ConvertFrom-UDPivotView takes return nothing, with a warning for the
        operator: the report starts as without the view. Any other refusal is thrown as the module's
        error (New-UDPivotServerError), which the caller turns into the reader's problem.
    .PARAMETER Uri
        The REST service's address.
    .PARAMETER Source
        The source id.
    .PARAMETER Name
        The view's name.
    .PARAMETER Auth
        @{ Token }.
    .PARAMETER TimeoutSec
        The longest wait for the answer.
    .EXAMPLE
        $view = Get-UDPivotNamedView -Uri $uri -Source 'vms' -Name 'by-region' -Auth @{ Token = $AccessToken }
    .OUTPUTS
        PSCustomObject: the view of ConvertFrom-UDPivotView, or nothing.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][uri]$Uri,
        [Parameter(Mandatory)][string]$Source,
        [Parameter(Mandatory)][string]$Name,
        [Parameter(Mandatory)][hashtable]$Auth,
        [int]$TimeoutSec = $Script:ReportTimeoutSec
    )
    $route = '/sources/{0}/views/{1}' -f [uri]::EscapeDataString($Source), [uri]::EscapeDataString($Name)
    $person = Get-UDPivotSha256 -Text (ConvertTo-UDPivotPlainText -Secret $Auth['Token'] -Name '-Token')
    $key = '{0}{1}|{2}' -f (Get-UDPivotSafeAddress -Uri $Uri).TrimEnd('/'), $route, $person
    $now = [datetime]::UtcNow
    $cached = $Script:NamedViewCache[$key]
    if ($cached -and $cached.Time -gt $now.AddMinutes(-$Script:NamedViewCacheMinutes)) { return $cached.View }
    $where = Get-UDPivotSafeAddress -Uri ([uri]((Get-UDPivotSafeAddress -Uri $Uri).TrimEnd('/') + $route))
    $leftOut = 'the report starts without the view "{0}".' -f $Name
    try {
        $response = Invoke-UDPivotRestCall -Uri $Uri -Route $route -Auth $Auth -TimeoutSec $TimeoutSec -ForReader
    }
    catch {
        Remove-UDPivotErrorRecord -ErrorRecord $_
        $p = $_.TargetObject
        $noRoute = $_.FullyQualifiedErrorId -eq 'PivotServerError' -and $p -and $p.Status -eq 404 -and $p.Code -ne 'SOURCE_NOT_FOUND'
        if (-not $noRoute) { throw }
        Write-Warning ('pivotkit-server {0} answered 404: it has no route GET /sources/{{id}}/views/{{name}} for the content of a named view (a newer pivotkit-server has it); {1}' -f $where, $leftOut)
        return
    }
    try {
        $answer = ConvertFrom-Json -InputObject ([System.Text.Encoding]::UTF8.GetString($response.Content)) -Depth 32
        if ($answer -isnot [System.Management.Automation.PSCustomObject] -or $null -eq $answer.view) { throw 'the answer holds no view.' }
        $view = ConvertFrom-UDPivotView -InputObject $answer.view
    }
    catch {
        Remove-UDPivotErrorRecord -ErrorRecord $_
        Write-Warning ('pivotkit-server {0}: {1} {2}' -f $where, $_.Exception.Message, $leftOut)
        return
    }
    # a token lives an hour or less: what is older than the cache's time goes, so the cache stays small
    foreach ($old in @($Script:NamedViewCache.Keys | Where-Object { $Script:NamedViewCache[$_].Time -le $now.AddMinutes(-$Script:NamedViewCacheMinutes) })) { $Script:NamedViewCache.Remove($old) }
    $Script:NamedViewCache[$key] = @{ View = $view; Time = $now }
    $view
}

function Get-UDPivotNamedView {
    <#
    .SYNOPSIS
        The content of a view pivotkit-server publishes for a source, as the start view of
        New-UDPivotReport -Uri -View <name>; nothing where the server does not give it.
    .DESCRIPTION
        GET /sources/{id}/views/{name} with the person's token (Invoke-UDPivotRestCall -ForReader). The
        answer depends on the person (a view that uses a field hidden from them is not there), so it is
        kept per token, for $Script:NamedViewCacheMinutes in this runspace. A token of
        New-UDPivotUserToken is signed anew on each render, so its answer is not kept: it would never
        be read again.

        Called after the rows came: the view is only the start of a report the reader can already use.
        So the report starts without it, and a warning tells the operator why, for every answer that
        brings no view: a 404 (a server without the route, a proxy's page), a 403 (NOT_ALLOWED: the view
        holds values of a field the person sees at summary; INSUFFICIENT_SCOPE), a 400, a busy or
        failing server, no answer, and a success that holds no view ConvertFrom-UDPivotView takes. Only
        a refused sign-in (401) is thrown as the module's error (New-UDPivotServerError), which the
        caller turns into the reader's problem, as for the rows.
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
    $where = Get-UDPivotSafeAddress -Uri ([uri]((Get-UDPivotSafeAddress -Uri $Uri).TrimEnd('/') + $route))
    $keep = -not (Test-UDPivotUserToken -Token $Auth['Token'])
    if ($keep) {
        $cache = @{ Cache = $Script:NamedViewCache; Key = '{0}|{1}' -f $where, (Get-UDPivotSha256 -Text (ConvertTo-UDPivotPlainText -Secret $Auth['Token'] -Name '-Token')); Minutes = $Script:NamedViewCacheMinutes }
        $cached = Get-UDPivotCachedValue @cache
        if ($null -ne $cached) { return $cached }
    }
    $leftOut = 'the report starts without the view "{0}".' -f $Name
    try {
        $response = Invoke-UDPivotRestCall -Uri $Uri -Route $route -Auth $Auth -TimeoutSec $TimeoutSec -ForReader
    }
    catch {
        Remove-UDPivotErrorRecord -ErrorRecord $_
        $p = $_.TargetObject
        # a refused sign-in is the reader's to act on; an error that is not the module's is a fault
        if ($_.FullyQualifiedErrorId -notmatch '^Pivot[A-Za-z]+$' -or ($p -and $p.Status -eq 401)) { throw }
        if ($p -and $p.Status -eq 404 -and $p.Code -ne 'SOURCE_NOT_FOUND') {
            Write-Warning ('pivotkit-server {0} answered 404: a pivotkit-server without the route GET /sources/{{id}}/views/{{name}}, or a proxy in front of it; {1}' -f $where, $leftOut)
        }
        else { Write-Warning ('{0} {1}' -f $_.Exception.Message, $leftOut) }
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
    if ($keep) { Set-UDPivotCachedValue @cache -Value $view }
    $view
}

function ConvertTo-UDSurveyFinishEndpoint {
    <#
    .SYNOPSIS
        Wraps the -OnFinish script so that only what commands such as New-UDAlert return reaches the browser.
    .DESCRIPTION
        PSU sends text a script puts out as it is, and components as JSON text: in the browser the two look
        alike. Commands of PSU and of this module return hashtables, so text and objects read from elsewhere
        stay on the server. An endpoint without a script, such as one that runs JavaScript, stays as it is.
    .PARAMETER Endpoint
        The endpoint PSU made of the script.
    .EXAMPLE
        $endpoint = ConvertTo-UDSurveyFinishEndpoint -Endpoint $OnFinish
    .OUTPUTS
        Endpoint
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Endpoint)

    $script = [string]$Endpoint.GetScriptBlock()
    if ([string]::IsNullOrWhiteSpace($script)) { return $Endpoint }
    # dot-sourced, so it keeps its scope; on the first line, so the line numbers in its errors stay right
    [Endpoint]$wrapped = [scriptblock]::Create(@"
. {$script
} @args | Where-Object { `$_ -isnot [string] -and `$_.PSObject.BaseObject -isnot [System.Management.Automation.PSCustomObject] }
"@)
    if ($Endpoint.ArgumentList) { $wrapped.ArgumentList = $Endpoint.ArgumentList }
    $wrapped
}

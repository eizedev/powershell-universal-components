function Get-UDPivotProcessTable {
    <#
    .SYNOPSIS
        A table every runspace of the PSU process shares, made on first use.
    .PARAMETER Name
        The table's name in the process.
    .PARAMETER Type
        Its type.
    .EXAMPLE
        $registry = Get-UDPivotProcessTable -Name $Script:StoreRegistryName -Type ([System.Collections.Concurrent.ConcurrentDictionary[string, object]])
    .OUTPUTS
        System.Object
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Name, [Parameter(Mandatory)][type]$Type)
    $domain = [System.AppDomain]::CurrentDomain
    $table = $domain.GetData($Name)
    if ($null -eq $table) {
        [System.Threading.Monitor]::Enter($domain)
        try {
            $table = $domain.GetData($Name)
            if ($null -eq $table) {
                $table = $Type::new()
                $domain.SetData($Name, $table)
            }
        }
        finally {
            [System.Threading.Monitor]::Exit($domain)
        }
    }
    , $table
}

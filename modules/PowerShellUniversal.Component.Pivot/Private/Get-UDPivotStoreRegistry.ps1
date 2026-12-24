function Get-UDPivotStoreRegistry {
    <#
    .SYNOPSIS
        The process-wide table of the reports' template stores (see $Script:StoreRegistryName).
    .EXAMPLE
        (Get-UDPivotStoreRegistry)[$key]
    .OUTPUTS
        System.Collections.Concurrent.ConcurrentDictionary[string, object]
    #>
    [CmdletBinding()]
    [OutputType([System.Collections.Concurrent.ConcurrentDictionary[string, object]])]
    param()
    , (Get-UDPivotProcessTable -Name $Script:StoreRegistryName -Type ([System.Collections.Concurrent.ConcurrentDictionary[string, object]]))
}

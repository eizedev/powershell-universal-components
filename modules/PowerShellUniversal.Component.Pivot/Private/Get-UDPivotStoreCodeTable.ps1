function Get-UDPivotStoreCodeTable {
    <#
    .SYNOPSIS
        The process-wide table from a custom store's Id to what its script blocks run with
        (Get-UDPivotStoreCode).
    .DESCRIPTION
        The store object holds only the Id. The values can be secrets, such as a connection string, and an
        object an app writes out or a page serialises must not carry them. An entry lives as long as the Id
        text of its store.
    .EXAMPLE
        (Get-UDPivotStoreCodeTable).Add($id, $code)
    .OUTPUTS
        System.Runtime.CompilerServices.ConditionalWeakTable[object, object]
    #>
    [CmdletBinding()]
    [OutputType([System.Runtime.CompilerServices.ConditionalWeakTable[object, object]])]
    param()
    , (Get-UDPivotProcessTable -Name $Script:StoreCodeTableName -Type ([System.Runtime.CompilerServices.ConditionalWeakTable[object, object]]))
}

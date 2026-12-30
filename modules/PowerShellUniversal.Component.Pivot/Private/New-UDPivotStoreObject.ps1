function New-UDPivotStoreObject {
    <#
    .SYNOPSIS
        The object of a template store, ready to be read from several runspaces at once.
    .PARAMETER Setting
        What the store holds: Kind and what goes with it.
    .EXAMPLE
        New-UDPivotStoreObject -Setting @{ Kind = 'File'; Path = $folder }
    .OUTPUTS
        System.Management.Automation.PSCustomObject (UDPivotTemplateStore)
    #>
    # describes a store; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param([Parameter(Mandatory)][hashtable]$Setting)
    $store = [pscustomobject]@{
        PSTypeName     = 'UDPivotTemplateStore'
        Kind           = $Setting.Kind
        Path           = $Setting.Path
        Get            = $Setting.Get
        Save           = $Setting.Save
        Delete         = $Setting.Delete
        Publish        = $Setting.Publish
        MaxUserViews   = $Setting.MaxUserViews
        MaxSharedViews = $Setting.MaxSharedViews
        LoadTimeoutSec = $Setting.LoadTimeoutSec
    }
    # PowerShell sets up an object's type names and property list at the first read. Runspaces that make this first read
    # at the same moment can find none, so it happens here, before anyone else has the store
    $null = @($store.PSObject.TypeNames)
    $store
}

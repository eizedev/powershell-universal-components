function New-UDGanttError {
    <#
    .SYNOPSIS
        The error of a wrong argument, to throw. Its message can name the value, without angle brackets.
    .PARAMETER Message
        What is wrong and what to give instead.
    .PARAMETER Parameter
        The parameter's name.
    .EXAMPLE
        throw (New-UDGanttError '-End lies before -Start.' 'End')
    .OUTPUTS
        System.ArgumentException
    #>
    # makes an object, changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([System.ArgumentException])]
    param([Parameter(Mandatory, Position = 0)][string]$Message, [Parameter(Position = 1)][string]$Parameter)
    [System.ArgumentException]::new(($Message -replace '[<>]', ''), $Parameter)
}

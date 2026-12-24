function New-UDNumber {
    <#
    .SYNOPSIS
        Shows one key figure with its label and how it changed. The number rolls to its value.
    .DESCRIPTION
        The number starts to roll when the reader sees it, and rolls again from the old to the new value when
        a New-UDDynamic or Set-UDElement -Properties @{ value = 42 } changes it. Readers who asked their system
        for less motion see the value at once. The figure stands on PSU's own New-UDPaper, as a table does;
        -NoCard leaves it out. Several of them share a row in New-UDNumberGroup.

        In a New-UDDynamic, give a fixed -Id, or the number begins at 0 with every refresh.
        Get-UDElement returns value and change.
    .PARAMETER Value
        The number. A text that is no number is shown as it is, nothing as a dash.
    .PARAMETER Label
        What the number counts.
    .PARAMETER Id
        The component's id.
    .PARAMETER Format
        How to write the number: number, number:2, integer, currency, currency:USD, percent (0.25 is 25 %),
        percent100 (25 is 25 %), compact, compactcurrency, bytes, duration (seconds), duration:min, date,
        datetime, time or text. The formats of New-UDEChart.
    .PARAMETER Prefix
        A short text before the number.
    .PARAMETER Suffix
        A short text after the number, such as a unit.
    .PARAMETER Change
        By how much the number changed, such as -3. A rise is shown green with an arrow up, a fall red.
    .PARAMETER ChangeFormat
        How to write the figure of -Change. Without it, as -Format says.
    .PARAMETER ChangeText
        What the change compares with, such as "since yesterday".
    .PARAMETER LowerIsBetter
        A fall in -Change is good news and green, such as for errors or costs.
    .PARAMETER Text
        A small text below.
    .PARAMETER Icon
        An icon of New-UDIcon.
    .PARAMETER Size
        Small, Medium (default) or Large.
    .PARAMETER NoAnimation
        Shows each value at once. Not together with -Duration and -Direction.
    .PARAMETER Duration
        How long a number rolls to its value, in milliseconds: 900 without it. Not together with -NoAnimation.
    .PARAMETER Direction
        Which way the digits roll: Auto (default), up for a rise and down for a fall, or always Up or Down.
        Not together with -NoAnimation.
    .PARAMETER NoCard
        Leaves out the card around the figure, such as inside a card of the app.
    .PARAMETER Locale
        The language of the number, such as de-DE. Without it, the browser's.
    .PARAMETER ClassName
        A CSS class for the outer element.
    .PARAMETER Style
        CSS for the outer element.
    .PARAMETER OnClick
        Runs when the reader clicks the figure. $EventData has id, value and label.
    .EXAMPLE
        New-UDNumber -Value 128 -Label 'Servers' -Change 5 -ChangeText 'since yesterday'
    .EXAMPLE
        New-UDDynamic -AutoRefresh -AutoRefreshInterval 30 -Content {
            New-UDNumber -Id 'open-errors' -Value (Get-ErrorCount) -Label 'Open errors' -LowerIsBetter
        }
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding(DefaultParameterSetName = 'Animation')]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowNull()][AllowEmptyString()][object]$Value,
        [Parameter(Position = 1)][string]$Label,
        [string]$Id = [guid]::NewGuid().ToString(),
        [ValidateScript({ -not $_ -or $_ -match $Script:FormatPattern }, ErrorMessage = '"{0}" is no format. Take one such as currency:EUR, percent:2, bytes or date.')][string]$Format,
        [string]$Prefix,
        [string]$Suffix,
        [AllowNull()][object]$Change,
        [ValidateScript({ -not $_ -or $_ -match $Script:FormatPattern }, ErrorMessage = '"{0}" is no format. Take one such as currency:EUR, percent:2, bytes or date.')][string]$ChangeFormat,
        [string]$ChangeText,
        [switch]$LowerIsBetter,
        [string]$Text,
        [object]$Icon,
        [ValidateSet('Small', 'Medium', 'Large')][string]$Size = 'Medium',
        [Parameter(ParameterSetName = 'NoAnimation')][switch]$NoAnimation,
        [Parameter(ParameterSetName = 'Animation')][ValidateRange(1, 10000)][int]$Duration,
        [Parameter(ParameterSetName = 'Animation')][ValidateSet('Auto', 'Up', 'Down')][string]$Direction = 'Auto',
        [switch]$NoCard,
        [ValidatePattern('^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$')][string]$Locale,
        [string]$ClassName,
        [hashtable]$Style,
        [Endpoint]$OnClick
    )
    # -Change -0.5 on the command line arrives as text
    $parsed = 0.0
    if ($Change -is [string] -and [double]::TryParse($Change, 'Float', [cultureinfo]::InvariantCulture, [ref]$parsed)) { $Change = $parsed }
    $component = @{
        type     = 'ud-number'
        id       = $Id
        assetId  = $Script:AssetId
        isPlugin = $true
        # DBNull, dates and time spans as the other modules send them
        value    = ConvertTo-PSUComponentValue $Value
        change   = ConvertTo-PSUComponentValue $Change
        size     = $Size.ToLowerInvariant()
        animate  = -not $NoAnimation
        rolls    = $Direction.ToLowerInvariant()
        card     = -not $NoCard
    }
    Add-UDMediaProp -Component $component -Bound $PSBoundParameters -Name Label, Format, Prefix, Suffix, ChangeFormat, ChangeText, LowerIsBetter, Text, Icon, Duration, Locale, ClassName, Style -Endpoint OnClick -Cmdlet $PSCmdlet
    $component
}

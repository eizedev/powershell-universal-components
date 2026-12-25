function Add-UDSurveyAnswerName {
    <#
    .SYNOPSIS
        Notes the name of an answer at its place among the answers.
    .DESCRIPTION
        The places are paths of names: '' holds the form's own answers, 'disks' those of an entry of the
        repeating group disks, 'grid/' those of any row of the matrix grid. An empty name stands for all:
        no field and nothing in braces has one.
    .PARAMETER Names
        Place to a set of names.
    .PARAMETER Place
        The place.
    .PARAMETER Name
        The name.
    .PARAMETER Placeholder
        In place of both: what a text or condition reads, as it stands in braces, such as disks[0].size.
    .EXAMPLE
        Add-UDSurveyAnswerName -Names $info.Names -Place 'disks' -Name 'size'
    .OUTPUTS
        None.
    #>
    [CmdletBinding(DefaultParameterSetName = 'Name')]
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][System.Collections.Generic.Dictionary[string, object]]$Names,
        [Parameter(Mandatory, ParameterSetName = 'Name')][AllowEmptyString()][string]$Place,
        [Parameter(Mandatory, ParameterSetName = 'Name')][AllowEmptyString()][string]$Name,
        [Parameter(Mandatory, ParameterSetName = 'Placeholder')][string]$Placeholder
    )
    # a name may itself hold a dot
    $wanted = [System.Collections.Generic.List[object]]::new()
    if ($PSCmdlet.ParameterSetName -eq 'Name') { $wanted.Add(@($Place, $Name)) } else { $wanted.Add(@('', $Placeholder)) }
    $path = ''
    foreach ($part in $Placeholder -split '[.\[\]]+' | Where-Object { $_ -and $_ -notmatch '^\d+$' }) {
        $wanted.Add(@($path, $part))
        $path = $path ? "$path/$part" : $part
    }
    foreach ($pair in $wanted) {
        if (-not $Names.ContainsKey($pair[0])) { $Names[$pair[0]] = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase) }
        $null = $Names[$pair[0]].Add($pair[1])
    }
}

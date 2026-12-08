function ConvertTo-UDPivotHelpLink {
    <#
    .SYNOPSIS
        New-UDPivotReport -HelpLink as pivotkit-react's helpLink: $false, or { url, text } as JSON text.
    .DESCRIPTION
        pivotkit-react shows the help's link "Documentation" below its list. Off gives $false: no link.
        An address, or a hashtable with Url and optionally Text, sets where it goes and what it says;
        Text is one text for every language or a hashtable with en and de. The value goes as JSON text,
        so PSU does not camelCase it.
    .PARAMETER HelpLink
        Off (or $false), an address, or a hashtable with Url and optionally Text.
    .EXAMPLE
        ConvertTo-UDPivotHelpLink -HelpLink @{ Url = 'https://intranet.example/reports/'; Text = @{ en = 'Report handbook'; de = 'Handbuch' } }
    .OUTPUTS
        System.Boolean ($false) or System.String (JSON text).
    #>
    [CmdletBinding()]
    [OutputType([bool], [string])]
    param([AllowNull()][object]$HelpLink)
    if (($HelpLink -is [string] -and $HelpLink -eq 'Off') -or ($HelpLink -is [bool] -and -not $HelpLink)) { return $false }
    $link = [ordered]@{}
    if ($HelpLink -is [string] -or $HelpLink -is [uri]) { $link['url'] = Test-UDPivotHelpAddress -Address $HelpLink -Name '-HelpLink' }
    elseif ($HelpLink -is [System.Collections.IDictionary]) {
        foreach ($key in $HelpLink.Keys) {
            if ($key -notin 'Url', 'Text') { throw ('-HelpLink: unknown key "{0}"; the keys are Url and Text.' -f $key) }
        }
        # pivotkit-react takes { text } alone too, with the address of -HelpDocs; the module asks for
        # the address, so the link never goes somewhere the operator did not name
        if (-not $HelpLink.Contains('Url')) { throw '-HelpLink: needs Url, the address of the link.' }
        $link['url'] = Test-UDPivotHelpAddress -Address $HelpLink['Url'] -Name '-HelpLink.Url'
        if ($HelpLink.Contains('Text')) { $link['text'] = ConvertTo-UDPivotHelpText -Value $HelpLink['Text'] -Name '-HelpLink.Text' }
    }
    else { throw '-HelpLink: expected Off, an address, or a hashtable with Url and Text.' }
    ConvertTo-UDPivotJsonText -InputObject $link -Name '-HelpLink' -MaxLength $Script:MaxHelpLength -MaxDepth 3
}

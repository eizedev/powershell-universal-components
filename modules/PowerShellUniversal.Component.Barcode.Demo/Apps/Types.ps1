# Every type once, with what it is for.
New-UDPage -Name 'All types' -Url '/types' -Content {
    New-UDTypography -Text 'Which types are there?' -Variant 'h5'
    New-UDTypography @intro -Text 'The name is the value of -Type. Square codes need a camera or a 2D scanner.'
    New-UDGrid -Container -Spacing 3 -Content {
        foreach ($entry in $types) {
            New-UDGrid -Item -ExtraSmallSize 12 -SmallSize 6 -LargeSize 3 -Content {
                New-UDTypography -Text $entry.Type -Variant 'subtitle1'
                New-UDTypography -Text $entry.For -Variant 'body2' -Style @{ marginBottom = '8px' }
                New-UDBarcode -Type $entry.Type -Value $entry.Value -NoExport -NoFullscreen -Locale en-GB
            }
        }
    }
}

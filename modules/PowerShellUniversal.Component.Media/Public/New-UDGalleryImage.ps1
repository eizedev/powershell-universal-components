function New-UDGalleryImage {
    <#
    .SYNOPSIS
        One picture of New-UDGallery.
    .PARAMETER Image
        The address of the picture: a published folder of the app, such as /assets/rack.jpg, or a web address.
        The gallery leaves out a picture with an empty one.
    .PARAMETER Alt
        What the picture shows, for readers who cannot see it.
    .PARAMETER Title
        The picture's name, in the grid and in full size.
    .PARAMETER Text
        A text shown in full size.
    .PARAMETER Thumbnail
        A smaller picture for the overview. Without it, the overview loads the full one.
    .PARAMETER Width
        The picture's width in pixels, for the layouts Rows, Columns and Masonry.
    .PARAMETER Height
        The picture's height in pixels, for the layouts Rows, Columns and Masonry.
    .PARAMETER Value
        What -OnClick gets for this picture, such as an id.
    .EXAMPLE
        New-UDGalleryImage -Image '/assets/rack-1.jpg' -Alt 'Rack 1 from the front' -Width 1600 -Height 1200
    .OUTPUTS
        System.Collections.Hashtable
    #>
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory, Position = 0)][AllowEmptyString()][string]$Image,
        [Parameter(Mandatory)][AllowEmptyString()][string]$Alt,
        [string]$Title,
        [string]$Text,
        [string]$Thumbnail,
        [ValidateRange(1, 100000)][int]$Width,
        [ValidateRange(1, 100000)][int]$Height,
        [object]$Value
    )
    $part = @{ part = 'galleryImage'; image = $Image; alt = $Alt }
    Add-UDMediaProp -Component $part -Bound $PSBoundParameters -Name Title, Text, Thumbnail, Width, Height, Value
    $part
}

# The codes of one delivery, from the pallet to the article.
New-UDPage -Name 'Warehouse' -Url '/warehouse' -Content {
    New-UDTypography -Text 'What does a parcel carry?' -Variant 'h5'
    New-UDTypography @intro -Text 'One delivery, four codes. The numbers in brackets say what follows: (00) the pallet, (01) the article, (17) the expiry date, (10) the batch.'
    New-UDGrid -Container -Spacing 3 -Content {
        foreach ($code in @(
                @{ Title = 'The pallet'; Text = 'Its number, once in the world.'; Type = 'Gs1Code128'; Value = '(00)095212340000000013' }
                @{ Title = 'The carton'; Text = '10 pieces of one article.'; Type = 'Itf14'; Value = '19521234543210' }
                @{ Title = 'The batch'; Text = 'Article, expiry date and batch in one small code.'; Type = 'Gs1DataMatrix'; Value = '(01)09521234543213(17)271231(10)LOT42' }
                @{ Title = 'The article'; Text = 'For the till of a shop.'; Type = 'Ean13'; Value = '9521234543213' }
            )) {
            New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 6 -Content {
                New-UDTypography -Text $code.Title -Variant 'h6'
                New-UDTypography -Text $code.Text -Variant 'body2' -Style @{ marginBottom = '8px' }
                New-UDBarcode -Type $code.Type -Value $code.Value -ExportFileName $code.Type -NoFullscreen -Locale en-GB
            }
        }
    }
}

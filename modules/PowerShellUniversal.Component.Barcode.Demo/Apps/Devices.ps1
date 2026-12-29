# A list of devices and the label of the chosen one: a QR code that opens its page, and its serial number as a barcode.
New-UDPage -Name 'Devices' -Url '/devices' -DefaultHomePage -Content {
    New-UDTypography -Text 'Which label belongs to this device?' -Variant 'h5'
    New-UDTypography @intro -Text 'Choose Label in a row. A phone opens the page of the device, a hand scanner reads its serial number.'
    New-UDGrid -Container -Spacing 3 -Content {
        New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 7 -Content {
            New-UDTable -Id 'devices' -Data $devices -Columns @(
                New-UDTableColumn -Property 'Name' -Title 'Name'
                New-UDTableColumn -Property 'Kind' -Title 'Kind'
                New-UDTableColumn -Property 'Site' -Title 'Site'
                New-UDTableColumn -Property 'Serial' -Title 'Label' -Render {
                    New-UDButton -Text 'Label' -Size small -Variant outlined -OnClick {
                        Set-UDElement -Id 'deviceName' -Properties @{ text = $EventData.Name }
                        Set-UDBarcode -Id 'devicePage' -Type QRCode -Value "https://example.com/devices/$($EventData.Name)" -Label "Opens the page of $($EventData.Name)" -ExportFileName "$($EventData.Name)-page"
                        Set-UDBarcode -Id 'deviceSerial' -Type Code128 -Value $EventData.Serial -ExportFileName "$($EventData.Name)-serial"
                        # on a phone the label is below the table, out of sight
                        Invoke-UDJavaScript -JavaScript "document.getElementById('deviceLabel').scrollIntoView({ block: 'nearest', behavior: 'smooth' })"
                    }
                }
            )
        }
        New-UDGrid -Item -ExtraSmallSize 12 -MediumSize 5 -Content {
            New-UDPaper -Id 'deviceLabel' -Elevation 2 -Style @{ display = 'block' } -Content {
                New-UDStack -Direction 'column' -Spacing 2 -AlignItems 'center' -Content {
                    New-UDTypography -Id 'deviceName' -Text $devices[0].Name -Variant 'h6'
                    New-UDBarcode "https://example.com/devices/$($devices[0].Name)" -Id 'devicePage' -Logo $logo -Label "Opens the page of $($devices[0].Name)" -ExportFileName "$($devices[0].Name)-page" -NoCard -Locale en-GB
                    New-UDBarcode $devices[0].Serial -Type Code128 -Id 'deviceSerial' -ExportFileName "$($devices[0].Name)-serial" -NoCard -Locale en-GB
                }
            }
        }
    }
}

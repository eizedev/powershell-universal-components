# A joinery takes orders: a form, a chart, a plan and key figures that follow each other, and a label for each piece.
# The data is made up, for January and February 2027.
#
# Modules to install from the PowerShell Gallery:
# - PowerShellUniversal.Component.Barcode
# - PowerShellUniversal.Component.ECharts
# - PowerShellUniversal.Component.Gantt
# - PowerShellUniversal.Component.Media
# - PowerShellUniversal.Component.Survey
#
# How the parts work together:
# - The form's -OnFinish works out price and dates and puts the order into $Session, which belongs to one reader.
#   Sync-UDElement then draws the block 'board' again, and with it the figures, the chart and the plan.
# - A click on a wood in the chart filters the plan the same way. A second click shows all again.
# - A click on a piece in the plan opens its label with a QR code.

# With your own data, replace this list. The rows need these properties. Then change -Start and -End of the plan
# below, the woods and pieces in the form, in $prices, $woods, $days and -Types, how a new order gets its number,
# which piece has drawers (form and -OnFinish), and the address in the label.
$orders = @'
No,Customer,Piece,Wood,Start,End,Price
1038,Weber,Bench for the hall,Oak,2027-01-04,2027-01-08,420
1039,Rossi,Dining table,Oak,2027-01-05,2027-01-14,1180
1040,Olsen,Shelf,Ash,2027-01-07,2027-01-12,310
1041,Martin,Coffee table,Walnut,2027-01-08,2027-01-15,890
1042,Novak,Desk,Walnut,2027-01-12,2027-01-22,1640
1043,Silva,Two stools,Oak,2027-01-13,2027-01-16,190
1044,Jansen,Bed frame,Ash,2027-01-14,2027-01-26,1350
1045,Weber,Sideboard,Walnut,2027-01-18,2027-01-29,2100
'@ | ConvertFrom-Csv | Select-Object No, Customer, Piece, Wood, Start, End, @{ n = 'Price'; e = { [int]$_.Price } }

$inv = [cultureinfo]::InvariantCulture
$prices = @{ Desk = 900; 'Dining table' = 1100; Shelf = 300; Sideboard = 1400 }
$woods = @{ Ash = 1.0; Oak = 1.2; Walnut = 1.7 }
$days = @{ Desk = 9; 'Dining table' = 9; Shelf = 5; Sideboard = 11 }

New-UDApp -Title 'Joinery' -Pages @(
    New-UDPage -Name 'Joinery' -Url '/orders' -DefaultHomePage -Content {
        New-UDElement -Tag div -Attributes @{ style = @{ padding = '16px 24px' } } -Content {
            New-UDStack -Direction row -JustifyContent space-between -AlignItems center -Content {
                New-UDTypography -Variant h5 -Text 'What is on the bench?' -Style @{ fontWeight = 600 }
                New-UDButton -Id 'newOrder' -Text 'New order' -Variant contained -OnClick {
                    Show-UDModal -MaxWidth sm -FullWidth -Header { New-UDTypography -Variant h6 -Text 'New order' } -Content {
                        New-UDSurvey -Id 'order' -FinishText 'Take the order' -Locale en -Content {
                            New-UDSurveyField -Name customer -Label 'Customer' -Placeholder 'Family name' -Required
                            New-UDSurveyField -Name piece -Type ButtonGroup -Label 'What shall we build?' -Required `
                                -Options 'Desk', 'Dining table', 'Shelf', 'Sideboard'
                            New-UDSurveyField -Name wood -Type ButtonGroup -Label 'Which wood?' -Required -Options 'Ash', 'Oak', 'Walnut'
                            New-UDSurveyField -Name drawers -Type Number -Label 'How many drawers?' -Value 2 -Minimum 0 -Maximum 6 `
                                -VisibleIf { $Context.piece -eq 'Desk' }
                        } -OnFinish {
                            $a = $EventData.Context
                            $all = @($orders) + @($Session:NewOrders) | Where-Object { $_ }
                            # the answers come from the browser, so only what the form offers counts
                            $drawers = [string]$a.piece -eq 'Desk' ? [string]$a.drawers -as [int] : 0
                            if (-not $prices.ContainsKey([string]$a.piece) -or -not $woods.ContainsKey([string]$a.wood) -or
                                $drawers -notin 0..6 -or -not ([string]$a.customer).Trim()) { return }
                            # every new order starts on this day; with your own data, take the first free one
                            $start = [datetime]'2027-01-25'
                            $order = [pscustomobject]@{
                                No = "$(1038 + @($all).Count)"; Customer = [string]$a.customer; Piece = [string]$a.piece; Wood = [string]$a.wood
                                Start = $start.ToString('yyyy-MM-dd', $inv); End = $start.AddDays($days[[string]$a.piece]).ToString('yyyy-MM-dd', $inv)
                                Price = [int]($prices[[string]$a.piece] * $woods[[string]$a.wood] + 60 * $drawers)
                            }
                            $Session:NewOrders = @(@($Session:NewOrders) + $order | Where-Object { $_ })
                            $Session:Wood = $null
                            Hide-UDModal
                            Sync-UDElement -Id 'board'
                            Show-UDToast -Message "Order $($order.No): work starts on $($start.ToString('d MMMM', [cultureinfo]'en-GB'))." `
                                -Duration 5000 -Position bottomLeft
                        }
                    }
                }
            }
            New-UDDynamic -Id 'board' -Content {
                $all = @(@($orders) + @($Session:NewOrders) | Where-Object { $_ })
                $rows = @($all | Where-Object { -not $Session:Wood -or $_.Wood -eq $Session:Wood })
                $label = $Session:Wood ? "Orders in $($Session:Wood.ToLower())" : 'Orders'
                $work = ($rows | ForEach-Object { ([datetime]$_.End - [datetime]$_.Start).Days } | Measure-Object -Sum).Sum
                New-UDGrid -Container -Spacing 2 -Content {
                    New-UDGrid -Item -ExtraSmallSize 4 -Content {
                        New-UDNumber -Id 'count' -Value $rows.Count -Label $label -Locale en-GB -Icon (New-UDIcon -Icon ClipboardList)
                    }
                    New-UDGrid -Item -ExtraSmallSize 4 -Content {
                        New-UDNumber -Id 'worth' -Value ($rows | Measure-Object Price -Sum).Sum -Label 'Order value' -Format 'currency:EUR' `
                            -Locale en-GB -Icon (New-UDIcon -Icon Coins)
                    }
                    New-UDGrid -Item -ExtraSmallSize 4 -Content {
                        New-UDNumber -Id 'days' -Value $work -Label 'Days of work' -Locale en-GB -Icon (New-UDIcon -Icon Hammer)
                    }
                    New-UDGrid -Item -ExtraSmallSize 4 -Content {
                        New-UDCard -Title 'Which wood sells?' -Content {
                            New-UDEChart -Id 'wood' -Data $all -Type bar -X Wood -Y Price -Aggregate Sum -Format 'compactcurrency:EUR' `
                                -Height '480px' -OnClick {
                                $Session:Wood = $Session:Wood -eq $EventData.name ? $null : $EventData.name
                                Sync-UDElement -Id 'board'
                            }
                        }
                    }
                    New-UDGrid -Item -ExtraSmallSize 8 -Content {
                        New-UDCard -Title 'When is each piece ready?' -Content {
                            New-UDGantt -Id 'plan' -Tasks ($rows | ConvertTo-UDGanttData -Id No -Title Piece -Start Start -End End -Type Wood) `
                                -Types ([ordered]@{ Oak = 'Oak'; Ash = 'Ash'; Walnut = 'Walnut' }) -Start '2027-01-01' -End '2027-02-08' -NoPanel `
                                -NoToolbar -NoToday -HighlightWeekend -Columns Title -Locale en-GB -Height '480px' -OnTaskClick {
                                $no = [string]$EventData.id
                                $order = @($orders) + @($Session:NewOrders) | Where-Object { $_.No -eq $no }
                                $ready = ([datetime]$order.End).ToString('d MMMM', [cultureinfo]'en-GB')
                                Show-UDModal -MaxWidth xs -FullWidth -Header { New-UDTypography -Variant h6 -Text "Label for order $no" } -Content {
                                    New-UDStack -Direction row -Spacing 3 -AlignItems center -Content {
                                        New-UDBarcode -Type QRCode -Value "https://example.com/orders/$no" -Width '170px'
                                        New-UDElement -Tag div -Content {
                                            New-UDElement -Tag div -Content { New-UDTypography -Variant h5 -Text $order.Piece }
                                            New-UDElement -Tag div -Content { New-UDTypography -Text "$($order.Wood), for $($order.Customer)" }
                                            New-UDElement -Tag div -Content { New-UDTypography -Text "Ready on $ready" }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
)

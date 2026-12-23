# The data of the page "Server", and the checks that compare the answers with it.

. (Join-Path $PSScriptRoot 'Answers.ps1')

#region Three tables, as a CMDB or a SQL query returns them, and the limits the form and the checks share
$vcenters = @(
    [pscustomobject]@{ Name = 'vc-berlin'; Label = 'Berlin (two datacenters)' }
    [pscustomobject]@{ Name = 'vc-hamburg'; Label = 'Hamburg (two datacenters)' }
    [pscustomobject]@{ Name = 'vc-lab'; Label = 'Lab (no datacenters)' }
)
# the lab's clusters stand directly below its vCenter
$clusters = @(
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin East'; Name = 'BE-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin East'; Name = 'BE-SQL-01' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Datacenter = 'Berlin West'; Name = 'BW-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Datacenter = 'Hamburg Port'; Name = 'HP-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Datacenter = 'Hamburg Airport'; Name = 'HA-GEN-01' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Datacenter = ''; Name = 'LAB-01' }
)
$datastores = @(
    [pscustomobject]@{ Cluster = 'BE-GEN-01'; Name = 'be-gen-ssd-01'; FreeGB = 900 }
    [pscustomobject]@{ Cluster = 'BE-GEN-01'; Name = 'be-gen-hdd-01'; FreeGB = 6000 }
    [pscustomobject]@{ Cluster = 'BE-SQL-01'; Name = 'be-sql-nvme-01'; FreeGB = 1500 }
    [pscustomobject]@{ Cluster = 'BE-SQL-01'; Name = 'be-sql-nvme-02'; FreeGB = 700 }
    [pscustomobject]@{ Cluster = 'BW-GEN-01'; Name = 'bw-gen-ssd-01'; FreeGB = 1200 }
    [pscustomobject]@{ Cluster = 'HP-GEN-01'; Name = 'hp-gen-ssd-01'; FreeGB = 800 }
    [pscustomobject]@{ Cluster = 'HP-GEN-01'; Name = 'hp-gen-hdd-01'; FreeGB = 5000 }
    [pscustomobject]@{ Cluster = 'HA-GEN-01'; Name = 'ha-gen-ssd-01'; FreeGB = 1000 }
    [pscustomobject]@{ Cluster = 'LAB-01'; Name = 'lab-hdd-01'; FreeGB = 400 }
)
$images = @(
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Windows Server 2025' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Windows Server 2022' }
    [pscustomobject]@{ VCenter = 'vc-berlin'; Name = 'Ubuntu 24.04 LTS' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Name = 'Windows Server 2025' }
    [pscustomobject]@{ VCenter = 'vc-hamburg'; Name = 'Red Hat Enterprise Linux 9' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Name = 'Ubuntu 24.04 LTS' }
    [pscustomobject]@{ VCenter = 'vc-lab'; Name = 'Debian 13' }
)
$environments = 'Test', 'Staging', 'Production'
$cpuCounts = 2, 4, 8, 16
$memoryRange = @{ Minimum = 8; Maximum = 128 }
$diskCount = @{ Minimum = 1; Maximum = 4 }
$diskRange = @{ Minimum = 10; Maximum = 4000 }
$backupDays = 7, 30, 90
$nameRule = @{ Pattern = '^srv-[a-z0-9]{3,11}$'; PatternMessage = 'Write srv- and then 3 to 11 lowercase letters or digits.' }
$emailRule = @{ Pattern = '^[^@\s]+@[^@\s]+$'; PatternMessage = 'Enter an email address.' }
$changeRule = @{ Pattern = '^CHG[0-9]{7}$'; PatternMessage = 'Write CHG and seven digits.' }
# names that exist already, as a CMDB would know them
$takenNames = 'srv-web01', 'srv-sql01'
#endregion

function Get-RequestKindError {
    <# .SYNOPSIS Which answers are not of the kind their field asks for. A new field needs a line here, or any answer to it gets through. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    Get-KindError -Answers $Answers -Kind ([ordered]@{
            environment = 'One'; change = 'One'; owner = 'One'; neededBy = 'One'
            vcenter = 'One'; image = 'One'; datacenter = 'One'; cluster = 'One'
            name = 'One'; cpu = 'One'; memory = 'One'; backup = 'Switch'; keep = 'One'
            disks = @{ size = 'One'; datastore = 'One' }
        })
}

function ConvertTo-ServerRequest {
    <#
    .SYNOPSIS
        Gives each answer of the request the type it must have.
    .DESCRIPTION
        An answer that is empty, or that the form does not ask for, is $null. Get-RequestKindError comes first: here,
        a wrong answer to a switch would become off.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Answers)
    $environment = ConvertTo-AnswerText $Answers.environment
    $backup = (ConvertTo-AnswerText $Answers.backup) -eq 'true'
    [pscustomobject]@{
        environment = $environment
        change      = $environment -eq 'Production' ? (ConvertTo-AnswerText $Answers.change) : $null
        owner       = ConvertTo-AnswerText $Answers.owner
        neededBy    = ConvertTo-AnswerDate $Answers.neededBy
        vcenter     = ConvertTo-AnswerText $Answers.vcenter
        datacenter  = ConvertTo-AnswerText $Answers.datacenter
        cluster     = ConvertTo-AnswerText $Answers.cluster
        image       = ConvertTo-AnswerText $Answers.image
        name        = ConvertTo-AnswerText $Answers.name
        cpu         = ConvertTo-AnswerNumber $Answers.cpu
        memory      = ConvertTo-AnswerNumber $Answers.memory
        backup      = $backup
        keep        = $backup ? (ConvertTo-AnswerNumber $Answers.keep) : $null
        disks       = @(foreach ($disk in $Answers.disks) {
                [pscustomobject]@{ size = ConvertTo-AnswerNumber $disk.size; datastore = ConvertTo-AnswerText $disk.datastore }
            })
    }
}

function Get-PurposeError {
    <# .SYNOPSIS What is wrong with the first step. The form's conditions run in the browser, so they are repeated here. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Request)
    if ($Request.environment -cnotin $environments) { New-UDSurveyError -Field environment -Message 'Choose an environment.' }
    if ($Request.environment -eq 'Production' -and $Request.change -cnotmatch $changeRule.Pattern) { New-UDSurveyError -Field change -Message $changeRule.PatternMessage }
    if ($Request.owner -notmatch $emailRule.Pattern) { New-UDSurveyError -Field owner -Message $emailRule.PatternMessage }
    if ($Request.neededBy -and ($Request.neededBy -isnot [datetime] -or $Request.neededBy -lt (Get-Date).Date)) {
        New-UDSurveyError -Field neededBy -Message 'Choose today or a later day.'
    }
}

function Get-PlaceError {
    <# .SYNOPSIS What is wrong with the vCenter, the datacenter, the cluster and the operating system together. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Request)
    if ($Request.vcenter -cnotin $vcenters.Name) { return New-UDSurveyError -Field vcenter -Message 'Choose a vCenter from the list.' }
    $offered = $images | Where-Object VCenter -EQ $Request.vcenter
    if ($Request.image -cnotin $offered.Name) { New-UDSurveyError -Field image -Message 'Choose an operating system from the list.' }
    $place = $clusters | Where-Object { $_.VCenter -eq $Request.vcenter -and $_.Datacenter -ceq [string]$Request.datacenter }
    if ($Request.cluster -cnotin $place.Name) { New-UDSurveyError -Field cluster -Message 'Choose a cluster from the list.' }
}

function Get-MachineError {
    <# .SYNOPSIS What is wrong with the name, the size and the backup. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Request)
    if ($Request.name -cnotmatch $nameRule.Pattern) { New-UDSurveyError -Field name -Message $nameRule.PatternMessage }
    elseif ($Request.name -in $takenNames) { New-UDSurveyError -Field name -Message 'This name is taken. Choose another one.' }
    if ($Request.cpu -notin $cpuCounts) { New-UDSurveyError -Field cpu -Message 'Choose a number of CPUs.' }
    if ($Request.memory -lt $memoryRange.Minimum -or $Request.memory -gt $memoryRange.Maximum) {
        New-UDSurveyError -Field memory -Message "Choose $($memoryRange.Minimum) to $($memoryRange.Maximum) GB, as a whole number."
    }
    if ($Request.backup -and $Request.keep -notin $backupDays) { New-UDSurveyError -Field keep -Message 'Choose how long to keep the backups.' }
}

function Get-DiskError {
    <# .SYNOPSIS What is wrong with the disks: each needs a datastore of the cluster, and together they must fit into its free space. #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][object]$Request)
    if ($Request.disks.Count -lt $diskCount.Minimum -or $Request.disks.Count -gt $diskCount.Maximum) {
        return New-UDSurveyError -Field disks -Message "A server has $($diskCount.Minimum) to $($diskCount.Maximum) disks."
    }
    $stores = $datastores | Where-Object Cluster -EQ $Request.cluster
    $used = @{}
    for ($index = 0; $index -lt $Request.disks.Count; $index++) {
        $disk = $Request.disks[$index]
        $store = $stores | Where-Object Name -CEQ $disk.datastore
        if ($disk.size -lt $diskRange.Minimum -or $disk.size -gt $diskRange.Maximum) {
            New-UDSurveyError -Field "disks[$index].size" -Message "A disk has $($diskRange.Minimum) to $($diskRange.Maximum) GB, as a whole number."
        } elseif (-not $store) {
            New-UDSurveyError -Field "disks[$index].datastore" -Message 'Choose a datastore from the list.'
        } else {
            $used[$store.Name] += $disk.size
            if ($used[$store.Name] -gt $store.FreeGB) {
                New-UDSurveyError -Field "disks[$index].datastore" -Message "The disks need $($used[$store.Name]) GB there, $($store.FreeGB) GB are free."
            }
        }
    }
}

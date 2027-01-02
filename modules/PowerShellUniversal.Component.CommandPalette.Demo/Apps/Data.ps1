# The invented data of the showcase app. Addresses are from the ranges that are kept free for documentation.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'The page files use them')]
param()

$servers = @(
    [pscustomobject]@{ Name = 'srv-web01'; Site = 'Berlin'; Role = 'Web shop'; Owner = 'Web team'; State = 'Running'; Ip = '192.0.2.11'; Mac = '00:00:5E:00:53:11'; System = 'Ubuntu 24.04' }
    [pscustomobject]@{ Name = 'srv-web02'; Site = 'Berlin'; Role = 'Web shop'; Owner = 'Web team'; State = 'Restart needed'; Ip = '192.0.2.12'; Mac = '00:00:5E:00:53:12'; System = 'Ubuntu 24.04' }
    [pscustomobject]@{ Name = 'srv-sql01'; Site = 'Paris'; Role = 'Database'; Owner = 'Data team'; State = 'Running'; Ip = '198.51.100.21'; Mac = '00:00:5E:00:53:21'; System = 'Windows Server 2025' }
    [pscustomobject]@{ Name = 'srv-sql02'; Site = 'Paris'; Role = 'Database'; Owner = 'Data team'; State = 'Running'; Ip = '198.51.100.22'; Mac = '00:00:5E:00:53:22'; System = 'Windows Server 2025' }
    # three servers that answer at one address, each at its own site
    foreach ($number in 1..3) {
        [pscustomobject]@{ Name = "srv-dns0$number"; Site = ('Berlin', 'Paris', 'Zurich')[$number - 1]; Role = 'Name server'; Owner = 'Office IT'; State = 'Running'; Ip = '203.0.113.53'; Mac = "00:00:5E:00:53:5$number"; System = 'Debian 13' }
    }
    [pscustomobject]@{ Name = 'srv-file01'; Site = 'Zurich'; Role = 'File server'; Owner = 'Office IT'; State = 'Disk almost full'; Ip = '203.0.113.31'; Mac = '00:00:5E:00:53:31'; System = 'Windows Server 2025' }
    [pscustomobject]@{ Name = 'srv-print01'; Site = 'Zurich'; Role = 'Print server'; Owner = 'Office IT'; State = 'Running'; Ip = '203.0.113.32'; Mac = '00:00:5E:00:53:32'; System = 'Windows Server 2025' }
    [pscustomobject]@{ Name = 'srv-lab07'; Site = 'Lab'; Role = 'Test machine'; Owner = 'Test team'; State = 'Off'; Ip = '192.0.2.77'; Mac = '00:00:5E:00:53:77'; System = 'Debian 13' }
    # enough of them that a search shows only the first ones
    foreach ($number in 1..40) {
        [pscustomobject]@{ Name = 'srv-app{0:d2}' -f $number; Site = ('Berlin', 'Paris', 'Zurich')[$number % 3]; Role = 'App server'; Owner = 'Web team'; State = 'Running'; Ip = "192.0.2.$(100 + $number)"; Mac = '00:00:5E:00:53:{0:X2}' -f (128 + $number); System = 'Ubuntu 24.04' }
    }
)
$people = @(
    [pscustomobject]@{ Name = 'Anna Becker'; Account = 'abecker'; Department = 'Sales'; Mail = 'anna.becker@example.com'; Phone = '555-0101'; Office = 'Berlin, 2.14' }
    [pscustomobject]@{ Name = 'Jonas Meyer'; Account = 'jmeyer'; Department = 'Web team'; Mail = 'jonas.meyer@example.com'; Phone = '555-0102'; Office = 'Berlin, 3.02' }
    [pscustomobject]@{ Name = 'Carla Martin'; Account = 'cmartin'; Department = 'Data team'; Mail = 'carla.martin@example.com'; Phone = '555-0103'; Office = 'Paris, 1.07' }
    [pscustomobject]@{ Name = 'Luca Rossi'; Account = 'lrossi'; Department = 'Office IT'; Mail = 'luca.rossi@example.com'; Phone = '555-0104'; Office = 'Zurich, 0.05' }
)
$customers = @(
    [pscustomobject]@{ Number = 'C-1001'; Name = 'Beckmann Bakery'; City = 'Hamburg'; Contact = 'Mia Beckmann'; Contract = 'Standard'; Since = '2021' }
    [pscustomobject]@{ Number = 'C-1002'; Name = 'Northwind Bikes'; City = 'Copenhagen'; Contact = 'Erik Holm'; Contract = 'Premium'; Since = '2019' }
    [pscustomobject]@{ Number = 'C-1003'; Name = 'Atelier Webster'; City = 'Lyon'; Contact = 'Chloe Webster'; Contract = 'Standard'; Since = '2024' }
    [pscustomobject]@{ Number = 'C-1004'; Name = 'Alpine Hotels'; City = 'Zurich'; Contact = 'Nico Frei'; Contract = 'Premium'; Since = '2017' }
)
$tickets = @(
    [pscustomobject]@{ Number = 'T-4711'; Title = 'Web shop answers slowly'; Customer = 'Northwind Bikes'; Priority = 'High'; State = 'In progress'; Assigned = 'Jonas Meyer' }
    [pscustomobject]@{ Number = 'T-4712'; Title = 'Printer on floor 2 is offline'; Customer = 'Alpine Hotels'; Priority = 'Low'; State = 'Waiting'; Assigned = 'Luca Rossi' }
    [pscustomobject]@{ Number = 'T-4713'; Title = 'New account for a colleague'; Customer = 'Beckmann Bakery'; Priority = 'Normal'; State = 'New'; Assigned = '' }
    [pscustomobject]@{ Number = 'T-4714'; Title = 'Restore a file from the web server'; Customer = 'Atelier Webster'; Priority = 'Normal'; State = 'In progress'; Assigned = 'Carla Martin' }
)

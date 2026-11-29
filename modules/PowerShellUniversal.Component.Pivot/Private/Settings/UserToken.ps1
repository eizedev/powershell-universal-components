# Short-lived tokens for the signed-in PSU user: New-UDPivotUserToken. The patterns and limits are
# what pivotkit-server checks for a token of another system (auth.externalIssuers: its
# options/external.js, external-issuers.js, signed-tokens.js and auth.js), so a token this module
# signs is refused here, with a reason, instead of with a 401 there. They end in \z, not $: .NET's $
# also matches before a final line break, JavaScript's does not.
# the issuer's name (iss): printable ASCII without spaces, at most 200; never the server's own
$Script:TokenIssuerPattern = '^[\x21-\x7e]{1,200}\z'
# the token's type (typ in the header), a media type's subtype such as psu+jwt; never the server's own
$Script:TokenTypePattern = '^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}\z'
# the server's own issuer and type, which no other system may take
$Script:TokenServerIssuer = 'pivotkit-server'
$Script:TokenServerType = 'pivotkit+jwt'
# the key's ID (kid)
$Script:TokenKeyIdPattern = '^[A-Za-z0-9._-]{1,64}\z'
# a profile's name, as policy.profiles names one
$Script:TokenProfilePattern = '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\z'
# a scope: one word without spaces, double quotes or backslashes (RFC 6749 3.3)
$Script:TokenScopePattern = '^[\x21\x23-\x5b\x5d-\x7e]{1,200}\z'
# the person (sub): at most 256 UTF-16 code units after Unicode NFC (Test-UDPivotTokenSubject has the
# characters it refuses)
$Script:TokenSubjectMaxLength = 256
# the longest token the server tries to verify
$Script:TokenMaxLength = 2048
# the lifetime without -Minutes, and the server's highest maxMinutes
$Script:TokenDefaultMinutes = 5
$Script:TokenMaxMinutes = 1440
# an Ed25519 private key in PKCS#8 (RFC 8410): this DER prefix, then the 32-byte key
$Script:Ed25519Pkcs8Prefix = [byte[]](0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20)
# .NET has no Ed25519 (checked on .NET 10); Ed25519.cs signs, compiled on first use
$signer = Get-PSUComponentTypeSource -Path (Join-Path $PSScriptRoot '..' 'Ed25519.cs') -TypeName 'PivotToken.Ed25519'
$Script:Ed25519Source = $signer.Source
$Script:Ed25519Type = $signer.Type
Remove-Variable -Name signer

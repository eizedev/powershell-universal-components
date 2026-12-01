---
title: Sign-in to a pivotkit-server
description: "How Invoke-UDPivotReport and Get-UDPivotSource sign in to a pivotkit-server: a static token, a short-lived token PSU signs for its signed-in user, or OAuth client credentials, with the steps for Authentik."
---

# Sign-in to a pivotkit-server

`Invoke-UDPivotReport -Engine Rest` and `Get-UDPivotSource` sign in with a token, a token PSU signs for
its signed-in user, or OAuth client credentials ([Reports from a pivotkit-server](reports-server.md)).

=== "Static token"

    A token the operator gave you (`auth.tokens` of the server), kept as a PSU secret:

    ```powershell
    Invoke-UDPivotReport -Engine Rest -Uri 'https://reports.example.com/api/v1' -Token $Secret:PivotkitToken -Data $rows -View $view
    ```

    `-Token` takes a string or a SecureString.

=== "Token for the signed-in user"

    PSU signs a short-lived token for the user signed in to it, and the server checks it with PSU's
    public key ([below](#a-token-for-the-signed-in-user)):

    ```powershell
    $token = New-UDPivotUserToken -PrivateKey $Secret:PivotkitSigningKey -KeyId 'psu-2026-11' -Scope 'pivotkit:rest'
    Invoke-UDPivotReport -Engine Rest -Uri 'https://reports.example.com/api/v1' -Token $token -Data $rows -View $view
    ```

=== "OAuth client credentials"

    The client id and secret of an OAuth client, kept as a PSU secret of type PSCredential (user name:
    the client id, password: the client secret):

    ```powershell
    Invoke-UDPivotReport -Engine Rest -Uri 'https://reports.example.com/api/v1' -Credential $Secret:PivotkitClient `
        -TokenUri 'https://auth.example.com/application/o/token/' -Scope 'pivotkit:rest' -Data $rows -View $view
    ```

    The function asks the token endpoint for an access token (`grant_type=client_credentials`, the
    client id and secret in the body, or as HTTP Basic with `-ClientAuthentication Basic`; `-Scope`,
    `-Audience` and `-Resource` when given) and keeps it in the PowerShell runspace until a minute
    before it expires, per token endpoint, client id, secret (as its SHA-256), scopes and server: a
    changed secret is checked at the token endpoint, and a token never goes to another server. A 401
    from the server gets one new token and one more try. A token without `expires_in` is not kept.

## Authentik

On the pivotkit-server side, set up the provider as pivotkit's
[Sign-in with Authentik](https://pivotkit.eize.dev/getting-started/kubernetes/#oauth) says, with a
signing key and a scope of its own for REST (`rest.requiredScopes`, a scope mapping in Authentik), and
`rest.audience` set to the provider's client ID, since Authentik puts the client ID into the access
token's `aud`. For this function:

1. Set the provider's **Client Type** to **Confidential** and note its **Client ID** and **Client
   Secret**.
2. In PSU, create a secret of type PSCredential with the client ID as user name and the client secret
   as password, for example `PivotkitClient`.
3. Call the function with `-TokenUri 'https://<authentik>/application/o/token/'` and `-Scope` with
   the REST scope's name, for example `-Scope 'pivotkit:rest'`. Without it Authentik issues a token without
   that scope, and the server answers 403 `INSUFFICIENT_SCOPE` (`PivotTokenRefused`).

Authentik answers the client credentials grant with the provider's client ID and secret and creates a
service account for it (`ak-<provider>-client_credentials`): bind it, or a group it is in, to the
application if the application has bindings
([Authentik: client credentials](https://docs.goauthentik.io/add-secure-apps/providers/oauth2/client_credentials/)).
This sequence was run against Authentik 2026.8.5: the client ID and secret as a PSU secret of type
PSCredential, `-TokenUri` `/application/o/token/` and `-Scope` with the REST scope. Labels and
defaults can change between Authentik releases; decode an access token of your own to check its
`aud` and `scope`.

## A token for the signed-in user

`New-UDPivotUserToken` signs a short-lived token for `$User`, the user signed in to the app or the
endpoint. The server gives that person only the scopes and profile that PSU's issuer entry allows.
No static token and no OAuth client is needed. It is opt-in on both sides and needs pivotkit-server
0.3.0 or later.

1. Make an Ed25519 key pair where PSU runs, so the private key never leaves it. Any unencrypted
   Ed25519 private key in PKCS#8 PEM (`-----BEGIN PRIVATE KEY-----`, as OpenSSL and Node write it)
   works. With OpenSSL:

    ```bash
    umask 077
    openssl genpkey -algorithm ed25519 -out psu.key
    openssl pkey -in psu.key -pubout -out psu.pub
    ```

    On Windows, run the two `openssl` commands with the `openssl.exe` of Git for Windows
    (`& 'C:\Program Files\Git\usr\bin\openssl.exe' genpkey ...`), in a folder only you can read.

2. Keep `psu.key` as a PSU secret, for example `PivotkitSigningKey`, and delete the file. Store the
   file's text as a string:

    ```powershell
    New-PSUVariable -Name 'PivotkitSigningKey' -Vault 'Database' -Value ([System.IO.File]::ReadAllText((Convert-Path ./psu.key)))
    ```

    `-Value (Get-Content psu.key -Raw)` stores an object instead: `$Secret:PivotkitSigningKey` is
    then empty, and `New-UDPivotUserToken` throws `PivotKeyInvalid` with "-PrivateKey is empty". A
    secret field that keeps one line takes the base64 between the `BEGIN` and `END` lines.

3. Give the operator `psu.pub`. They add PSU to `auth.externalIssuers`
   ([tokens from another system](https://pivotkit.eize.dev/reference/tokens/#external-issuers)):
    - `auth.mode` is `"token"`: issuers work in no other mode. A server that serves OAuth clients
      (`"oauth"`) cannot take PSU's tokens as well; run a second instance for them. Token mode also
      needs a token of the server's own, in `auth.tokens` or `$PIVOTKIT_TOKEN`, or the server does not start.
    - `issuer` and `typ` are what you sign with as `-Issuer` and `-Type` (default `psu`, `psu+jwt`).
    - `keys` holds `psu.pub` under the ID you sign with as `-KeyId`.
    - `scopes` lists the scopes PSU's tokens may get; `-Scope` is cut to them. A source's `scopes`
      (`sources.<id>.scopes`) and an operation's (`auth.toolScopes`) must be among them.
      `rest.requiredScopes` applies to OAuth tokens only.
    - Each name in `profiles` and `profile` must be in `policy.profiles`, or the server does not start.
      `-ProfileName` picks one of `profiles`; without it, the token gets `profile`. The profile needs
      `data: true` for `-Data`, `results: true` for `Invoke-UDPivotReport -Source`, and `records` for
      [rows on a page](server-rows.md). A server older than the one that page names refuses
      `records` and does not start.
    - `maxMinutes` caps `-Minutes`.

    ```json
    "policy": { "profiles": { "staff": { "data": true, "results": true } } },
    "auth": { "mode": "token", "tokens": [{ "name": "ops", "file": "/run/secrets/ops" }],
      "externalIssuers": [{ "issuer": "psu", "typ": "psu+jwt", "maxMinutes": 15,
        "scopes": ["pivotkit:rest"], "profiles": ["staff"], "profile": "staff",
        "keys": [{ "kid": "psu-2026-11", "publicKey": { "file": "keys/psu.pub" } }] }] }
    ```

4. Sign a token where the report runs, and pass it as `-Token`:

    ```powershell
    $token = New-UDPivotUserToken -PrivateKey $Secret:PivotkitSigningKey -KeyId 'psu-2026-11' -Scope 'pivotkit:rest' -ProfileName 'staff'
    Invoke-UDPivotReport -Engine Rest -Uri 'https://reports.example.com/api/v1' -Token $token -Source 'tickets' -View $view -OutFile ./tickets.xlsx
    ```

The [reference](reference.md#new-udpivotusertoken) has every parameter's default and rules. The
server takes no spaces in the user name: where `$User` has one, pass an account name as `-UserName`.

- A token works until it expires, on every pivotkit-server that trusts the key: nothing revokes it
  earlier. Keep `-Minutes` short, and send it only to the `-Uri` of your script, never to an
  address a reader chose.
- Any script that can read the PSU secret with the private key can sign a token for any user, within
  the entry's scopes and profiles. Keep it a PSU secret that only these scripts read, never a
  literal or a file in the repository.
- The server refuses a token whose `iat` is ahead of its clock by more than its clock tolerance
  (30 seconds by default, `auth.clockTolerance`): keep both clocks synchronized.
- To change the key, the operator adds the new public key next to the old one; sign with the new
  `-KeyId` once the server has restarted.
- The server returns no link bound to a sign-in (`Bound` = `signIn`) for such a token: the person
  signed in at PSU, not at the server.
- When the server refuses the token (401) before it expires, a report of `New-UDPivotReport -Uri
  -Source` tells the reader it is not set up for their sign-in, and to tell the operator: signing in
  again cannot help. The warning has the server's answer. Among the causes:
    - The call does not fit the issuer entry: `-KeyId`, `-Type`, `-Issuer`, `-Minutes` over
      `maxMinutes`, `-ProfileName` or the key.
    - PSU's clock is ahead of the server's by more than the clock tolerance above, or behind it by
      more than the token's lifetime plus that tolerance; PSU's own clock still counts it as valid.
    - The token is signed with a new key before the server restarted with it.
- On a page, pass the call to `New-UDPivotReport -Token` as a script block,
  `-Token { New-UDPivotUserToken ... }`. The module runs it on each read, where `New-UDPivotReport`
  is called, with that place's `$User`, `$Secret:` and variables (not those a closure captured), and
  once more after a 401 for its token that expired in between. A refresh of a `New-UDDynamic` after
  the token's lifetime then reads with a new token. Never keep a token in `$Session:` or `$Cache:`:
  a stored token expires, and readers see "Sign in again" until it is replaced (for `$Session:`,
  until their PSU session ends).
- `Sync-UDElement` without `-ArgumentList` runs a dynamic with no arguments: a token passed in with
  `-ArgumentList` is then empty, and the reader sees "Sign in again".
- An expired token gets the sign-in message, as any other token.
- The function signs with its own Ed25519 code, since .NET has none, and verifies each signature
  before it returns the token ([decision record 0011](../decisions/0011-ed25519-signer-in-the-module.md)).
  It needs full language mode, as the module does.

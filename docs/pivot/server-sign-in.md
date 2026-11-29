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

## A token for the signed-in user

`New-UDPivotUserToken` signs a token for `$User`, the user signed in to the app or the endpoint. The
server gives that person what the operator allows PSU's tokens: no static token and no OAuth client
is needed. It is opt-in on both sides and needs pivotkit-server 0.3.0 or later.

1. Make an Ed25519 key pair where PSU runs, so the private key never leaves it:

    ```bash
    umask 077
    openssl genpkey -algorithm ed25519 -out psu.key
    openssl pkey -in psu.key -pubout -out psu.pub
    ```

2. Keep `psu.key` as a PSU secret, for example `PivotkitSigningKey`, and delete the file. A secret
   that keeps one line takes the base64 between the `BEGIN` and `END` lines.
3. Give the operator `psu.pub`. They add PSU as an issuer with the key's ID, the scopes and profiles
   its tokens may get, and `maxMinutes`. Issuers work only with `auth.mode` `"token"`, and each key
   is an Ed25519 public key in PEM. Where the server requires a scope for REST
   (`rest.requiredScopes`, here `pivotkit:rest`), the entry's `scopes` must hold it
   ([tokens from another system](https://pivotkit.eize.dev/reference/tokens/#external-issuers)):

    ```json
    "auth": { "mode": "token",
      "externalIssuers": [{ "issuer": "psu", "typ": "psu+jwt", "maxMinutes": 15,
        "scopes": ["pivotkit:rest"], "profiles": ["staff"], "profile": "staff",
        "keys": [{ "kid": "psu-2026-11", "publicKey": { "file": "keys/psu.pub" } }] }] }
    ```

4. Sign a token where the report runs, and pass it as `-Token`:

    ```powershell
    $token = New-UDPivotUserToken -PrivateKey $Secret:PivotkitSigningKey -KeyId 'psu-2026-11' -Scope 'pivotkit:rest' -ProfileName 'staff'
    ```

| Parameter | Default | In the token |
| --- | --- | --- |
| `-PrivateKey` | - | signs it (Ed25519, `alg` `EdDSA`) |
| `-KeyId` | - | `kid`: the key's ID in `keys` |
| `-UserName` | `$User` | `sub`, in Unicode NFC: 1 to 256 characters, no spaces or invisible characters. Never a name a reader can set |
| `-Issuer`, `-Type` | `psu`, `psu+jwt` | `iss` and `typ`: the entry's `issuer` and `typ` |
| `-ProfileName` | the entry's `profile` | `profile`: one of the entry's `profiles` |
| `-Scope` | all of the entry's `scopes` | `scope`, cut to the entry's `scopes`: pass what the call needs |
| `-Minutes` | 5 | `exp`: at most the entry's `maxMinutes` |

- A token works until it expires, on every pivotkit-server that trusts the key: nothing revokes it
  earlier. Keep `-Minutes` short, and send it only to the `-Uri` of your script, never to an
  address a reader chose.
- Whoever holds the private key can sign a token for any user, within the entry's scopes and
  profiles. Keep it a PSU secret, never a literal or a file in the repository.
- The server refuses a token whose `iat` is more than its clock tolerance (30 seconds) ahead of its
  clock: keep both clocks synchronized.
- To change the key, the operator adds the new public key next to the old one; sign with the new
  `-KeyId` once the server has restarted.
- The server gives such a token no link bound to a sign-in (`-AsLink` with `Bound` `signIn`): the
  person signed in at PSU, not at the server.
- The function signs with its own Ed25519 code, since .NET has none, and verifies each signature
  before it returns the token. It needs full language mode, as the module does.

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

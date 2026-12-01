---
title: Links into a report
description: "Links that open a view in New-UDPivotReport: links from pivotkit's create_link with the report's -Id as linkKey, links whose query string names parameters of a pivotkit-server source, and a view the server publishes by name as the start view."
---

# Links into a report

A link can open a [view](views.md) in a report. pivotkit makes such links with `create_link`;
a link to [rows from a server](server-rows.md) can also carry parameters of the source. A report on
such rows can also [start with a view of the server](#start-with-a-view-of-the-server).

## Links from pivotkit (create_link)

pivotkit's MCP tool `create_link` and its REST route `POST /views/link` make a link that opens a view
in a page; a model or a program that worked out a view with a pivotkit-server can hand a person that
link, and the person sees the view over the app's data with their own rights. The report opens such
a link when the pivotkit-server's source names the page and the report:

```json
{
  "sources": {
    "tickets": {
      "file": "data/tickets.csv",
      "link": "https://psu.example.com/tickets/report",
      "linkKey": "tickets"
    }
  }
}
```

```powershell
New-UDPivotReport -Id 'tickets' -SourceId 'tickets' -Data $tickets
```

- `link` is the address of the PSU page, `linkKey` the report's `-Id`: the link then ends in
  `#pivot-tickets=1.<view>` (pivotkit's share format). Without `linkKey` it ends in `#pivot=1.<view>`,
  which the report whose data the link names takes, and removes from the address.
- The link names the data it was made for (the source's id). The report opens it only when that is
  its own `-SourceId` (default its `-Id`); a link for other data is left alone, the report starts as
  without it, and the browser console says why. Give the PSU report the source's id as `-SourceId`.
  A link that names no data (a view file without `source.id`, made by hand) is loaded without that
  check: the report still checks its fields against the data, as for every view.
- Once the report shows the link's view, it writes its own entry in place of pivotkit's, so a
  reload, the light/dark switch and a copied address keep the view.
- The link holds the layout only, never data; the report checks the view against the rows the
  person may see, as for every link. `-NoAddressBar` ignores links, also these.

pivotkit's side: [create_link](https://pivotkit.eize.dev/reference/mcp/) and
[sources](https://pivotkit.eize.dev/reference/mcp/#configuration) (`sources.<id>.link`, `.linkKey`).

A source only the server can reach opens with the person's own rows: `New-UDPivotReport -Uri -Source`
fetches them on the PSU server, with the link's parameters from the page's query string
([rows from a server](server-rows.md)).

## Links with parameters

A link from `create_link` names the source's parameters in the page's query string, such as
`/orders?customer=acme#pivot-orders=1.<view>`. The view stays in the fragment, and the report reads
it in the browser as every link ([links from pivotkit](#links-from-pivotkit-create_link)).

- The module reads `$Query` of the page. It passes on only the names the server lists as the source's
  `linkParams` in `GET /sources`. Other names in the query string stay out.
- Pass `-Query $Query` where the call runs in a script block or function defined in the app script.
- `-Parameter` replaces the query string: `-Parameter @{ customer = $Query.customer }` narrows what a
  link may set. A value that is `$null` is left out. `-Params` is another name for it.
- The server checks every value again with the rights of the person who opens the page.
- The report writes its view into the fragment and keeps the query string. A link a person copies from
  the address bar still names the customer.
- Values in a query string land in access logs, the browser history and the `Referer` header. List
  only parameters whose values may show up there. Let the reverse proxy in front of PSU send a strict
  `Referrer-Policy` header, such as `same-origin`
  ([pivotkit's security notes](https://pivotkit.eize.dev/security/#link-params)).
- Give the report an `-Id`. Without it, the key the reader's view is kept under follows the server's
  columns, and a person with another profile gets another key.

## Start with a view of the server

A view the server publishes for the source ([named views](https://pivotkit.eize.dev/reference/sources/#views))
goes by its name: `-View 'by-region'`. Only the fields it uses leave the server, and the report
starts with that view, as with any [`-View`](views.md#the-start-view-view).

- After the rows, the module asks for the view itself, `GET /sources/{id}/views/{name}`, with the same
  token. The route needs a pivotkit-server whose [REST reference](https://pivotkit.eize.dev/reference/rest/)
  lists it.
- The module keeps the answer per token for 10 minutes in the PowerShell runspace. A page with PSU's
  `$AccessToken` therefore asks once in that time, and a view the operator changed shows within it.
  A token of [New-UDPivotUserToken](server-sign-in.md#a-token-for-the-signed-in-user) is signed anew
  on each render, so that page asks each time.
- When the server gives no view, for any answer but 401 and when it does not answer, the report
  starts without it, with a link's view or empty. The warning stream, the app's log, says why: a
  server without the route (404), a view with values of a field the person sees only at `summary`
  (403 `NOT_ALLOWED`), a busy or failing server. Nothing of this is kept, so such a server is asked,
  warns and may hold up the page until `-TimeoutSec` on every render.
- Only a refused sign-in (401) shows the reader the message of a refused sign-in for the rows
  ([when the server gives no rows](server-rows.md#when-the-server-gives-no-rows)).

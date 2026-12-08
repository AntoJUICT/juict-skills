---
name: tdsynnex
description: Build Rewst workflows that interact with the TD Synnex StreamOne Ion API v3. Covers customer ID resolution, NCE subscription creation and seat updates, catalog lookup, and known API quirks. Use when building or debugging Rewst workflows that use TD Synnex StreamOne Ion actions (create subscription, add seat, list subscriptions, list products), or when calling the Ion API directly and need the access token from Key Vault (juict-tdsynnex-ion-access-token, never refresh it yourself).
---

# TD Synnex StreamOne Ion — Rewst Workflow Guide

## Customer ID resolution

TD Synnex API calls require the **numeric customer number** (e.g. `49957`), not the uid.
`ORG.VARIABLES.streamone_customer_uid` contains the uid (e.g. `"UG6xwNqBPoRp5K"`).

**Step 1 — list_customers:**
```
Action: TD Synnex StreamOne Ion — List Customers
Data alias: list_customers = {{ RESULT.result }}
```
Note: `RESULT.result` is the array directly — no `.data.value` wrapper.

**Step 2 — resolve_customer_id (Noop):**
```
td_customer_id = {{ ([c.name.split('/')[-1] for c in CTX.list_customers if c.uid == ORG.VARIABLES.streamone_customer_uid] + [''])[0] }}
```
Extracts the number from `c.name` path (e.g. `"accounts/5212/customers/49957"` → `"49957"`).

---

## RESULT paths

| Integration | Path |
|-------------|------|
| TD Synnex (all actions) | `RESULT.result` — array or object directly, **no** `.data.value` |
| Microsoft Graph | `RESULT.result.data.value` |

---

## List Customer Subscriptions

```
Action: TD Synnex StreamOne Ion — List Customer Subscriptions
Parameter: customerId = {{ CTX.td_customer_id }}

Data aliases:
all_subscriptions = {{ RESULT.result }}

matching_sub = {{ ([sub for sub in CTX.all_subscriptions
  if CTX.product_name_contains | lower in (sub.subscriptionName | default('') | lower)
  or CTX.product_name_contains | lower in (sub.get('ccpProductInfo', {}).get('skuDisplayName', '') | lower)
  ] + [{}])[0] }}

has_existing_sub = {{ CTX.matching_sub != {} and CTX.matching_sub.get('subscriptionStatus') == 'active' }}
```

Key subscription field names (confirmed from test runs):
- `subscriptionName` — display name (not `productName`)
- `subscriptionTotalLicenses` — current quantity as string (not `quantity`)
- `subscriptionStatus` — `"active"` or `"deleted"` (only active counts)
- `id` — numeric TD Synnex ID used as `subscriptionId` in update calls
- `subscriptionId` — GUID from Microsoft
- `ccpProductId`, `ccpSkuId`, `ccpPlanId` — catalog IDs for update calls

---

## Add Seat (Update Subscription)

```
Action: TD Synnex StreamOne Ion — Update Subscription (or similar name)
Parameters:
  customerId     = {{ CTX.td_customer_id }}
  referenceId    = {{ CTX.matching_sub.id }}   ← top-level field, not in orderItem

orderItems:
  action         = UPDATE
  productId      = {{ CTX.matching_sub.ccpProductId }}
  skuId          = {{ CTX.matching_sub.ccpSkuId }}
  planId         = {{ CTX.matching_sub.ccpPlanId }}
  resourceId     = {{ CTX.matching_sub.subscriptionId }}
  quantity       = {{ (CTX.matching_sub.subscriptionTotalLicenses | default('1') | int) + CTX.quantity }}

attributes:
  operations     = updatesubscription
```

---

## Create Subscription (NCE)

```
Action: TD Synnex StreamOne Ion — Create Subscription (or similar name)
Parameters:
  customerId = {{ CTX.td_customer_id }}

orderItems:
  action         = CREATE
  productId      = {{ CTX.td_product_ids.product_id }}
  skuId          = {{ CTX.td_product_ids.sku_id }}
  planId         = {{ CTX.td_product_ids.plan_id }}
  quantity       = {{ CTX.quantity }}

attributes:
  billingTerm    = Y
  billingCycle   = M
  coterm            = true
  customTermEndDate = 2027-04-27   ← optioneel: einddatum van een lopend abonnement (bv. BP) om op uit te komen
  renewalSetting    = auto_on      ← REQUIRED for NCE — error MSFT_CR_033 without this
```

**Critical:** attribuutnaam is `renewalSetting` met waarde `auto_on` (underscore), **niet** `auto-on` en **niet** `autoRenew: true`.
Geldige NCE-waarden: `auto_on`, `cancel_at_renewal`, `renew_to_est`. Met `auto-on` faalt de order alsnog op MSFT_CR_033
(geverifieerd 8-12-2026 tegen de live API; het provisioning-template `provisiontemplate30` "Microsoft create" noemt dezelfde waarden).

**Coterm:** `coterm=true` + `customTermEndDate=<YYYY-MM-DD>` gaf op 8-12-2026 een P1Y-abonnement dat precies op de
opgegeven einddatum van de lopende Business Premium uitkwam (F3 en EO P1 bij drie klanten).

For Microsoft 365 Business Premium Y:M (confirmed values):
- `productId` = `"Microsoft365EandFNCE-isvnlnce"`
- `skuId`     = `"USCFQ7TTC0LCHC0002"`
- `planId`    = `"Monthly---Annual-Commit-n15"`

---

## NCE Catalog Lookup

When no active subscription exists, look up product/sku/plan IDs from the full catalog:

```
Action: TD Synnex StreamOne Ion — List Products
Leave all filter fields empty (filter.skuDisplayName does exact match only — won't work for partial names)

Data aliases:
td_products = {{ RESULT.result }}

td_product_ids = {{ ([{
  "product_id": p.id,
  "sku_id": s.id,
  "plan_id": ([pl.id for pl in s.get("plans", []) if "P1Y:M" in pl.get("mpnId", "")] + [""])[0]
  } for p in CTX.td_products
    for s in p.get("definition", {}).get("skus", [])
    if CTX.product_name_contains | lower in s.get("displayName", "") | lower
    and "NCE" in p.id
  ] + [{}])[0] }}
```

Filter on `"NCE" in p.id` to exclude legacy non-NCE products that share the same display name
but lack a P1Y:M plan. NCE product IDs contain `"NCE"` (e.g. `"Microsoft365EandFNCE-isvnlnce"`).

---

## Known Quirks

- Rewst UI may show empty second orderItem — always check for and remove duplicate empty orderItems before testing
- `domainName` attribute is required by TD Synnex validation (COMM-VL-004) for AZURE provider CREATE, but Rewst's integration fills this automatically for existing tenants
- `renewalSetting: cancel_at_renewal` disables auto-renew on UPDATE; `auto_on` enables it on CREATE/UPDATE. `auto-off` geeft MSFT_UP_033 "Invalid Renewal Setting"
- Agreement fields (`agreementDateAgreed`, `agreementEmail`, etc.) are only needed for first-time customers without an existing Microsoft Customer Agreement on file
- To toggle auto-renew OFF on UPDATE: add `operations: updatesubscription` + `renewalSetting: cancel_at_renewal`
- Seats verlagen binnen het NCE-venster van 7 dagen (na aankoop of verlenging): UPDATE met de nieuwe `quantity` + `operations: updatesubscription`. In Ion blijft `subscriptionTotalLicenses` soms nog even op het oude aantal staan; controleer bij Microsoft (`subscribedSkus`).
- Een nieuwe order staat eerst ±10 minuten op `ON_HOLD` voordat hij `COMPLETED` of `ERROR` wordt. Een `ERROR` met `wqmErrorCode` maakt bij TD Synnex een WQM-taak aan (bv. FOQ-xxxxx): houd in de gaten dat die niet alsnog handmatig wordt uitgevoerd voordat je opnieuw bestelt.

---

## Direct via de API (buiten Rewst)

- Base URL `https://ion.tdsynnex.com`, account `5212` (zie `accounts/5212/customers/...` in `c.name`).
- Abonnementen: `GET /api/v3/accounts/{acc}/subscriptions?customerId=<nr>&subscriptionStatus=active&pagination.limit=100` (antwoord in `items`). Orders: `POST /api/v3/accounts/{acc}/customers/{nr}/orders`, status via `GET .../orders/{orderId}`.
- Een klant vind je het makkelijkst via de Microsoft-abonnement-GUID (`subscriptionId`) uit Partner Center; `customerName` in de klantenlijst is vaak een contactpersoon.

### Authenticatie: alleen de access token lezen

ION werkt met een refresh token die 32 dagen geldig is en maar **één keer** werkt. `POST /oauth/token` (form-encoded, `grant_type=refresh_token&refresh_token=…`) geeft een access token van 2 uur en een nieuw refresh token; het oude refresh token is daarna dood, en het vorige access token ook. Twee processen die allebei verversen maken dus elkaars tokens kapot.

Daarom ververst bij JUICT maar één ding de algemene token: de Container App Job `juict-tdsynnex-ion-refresh` (rg-juict-shared, juict-shared-env, elk uur om :17). Die schrijft terug naar `juict-shared-kv`:

| Secret | Inhoud |
|--------|--------|
| `juict-tdsynnex-ion-access-token` | Access token, 2 uur geldig, `expires` staat op het secret. **Dit is wat je gebruikt.** |
| `juict-tdsynnex-ion-refresh-token` | Refresh token. Alleen voor de job, nooit zelf gebruiken. |
| `juict-tdsynnex-ion-account-id` | Account-id (`5212`). |

```bash
TOKEN=$(az keyvault secret show --vault-name juict-shared-kv --subscription sub-ju-shared \
  -n juict-tdsynnex-ion-access-token --query value -o tsv | tr -d '\r\n')
curl -sS -H "Authorization: Bearer $TOKEN" "https://ion.tdsynnex.com/api/v3/accounts/5212/customers?pageSize=10"
```

- **Roep `/oauth/token` nooit zelf aan** met de algemene token, ook niet in een los script of een test. Dan loopt de job daarna stuk op `redis: nil` en moet iemand in ION een nieuwe token maken.
- **Bij een 401: lees de access token opnieuw uit de vault en probeer het nog één keer.** Om :17 maakt de job een nieuwe, en dan is de vorige meteen ongeldig. In de paar seconden tussen verversen en terugschrijven kan de vault nog de oude geven: wacht dan ±10 s.
- Een app of identity krijgt `Key Vault Secrets User` op alleen `juict-tdsynnex-ion-access-token`, niet op de hele vault en nooit Secrets Officer.
- De sales-app heeft een **eigen** ION-gebruiker en eigen secrets (`juict-sales-distr-streamone-*`) en ververst die zelf. Gebruik die niet voor iets anders.

**Valkuilen:**
- `400 cannot validate token request: redis: nil` = token onbekend of al gebruikt. Ook een meegestuurd regeleinde geeft dit: `az … -o tsv` zet er een `\n` achter, en `curl --data-urlencode` codeert dat mee als `%0A`. Altijd `tr -d '\r\n'`.
- De token bestaat uit hoofdletters en cijfers (48 tekens). Niet omzetten naar kleine letters, dat geeft ook `redis: nil`.
- Een in de ION-portal aangemaakte token werkt pas nadat je hem daar hebt **opgeslagen**.
- Het antwoord van `/oauth/token` is JSON met content-type `text/plain`.
- Faalt de job langer dan 32 dagen, dan is het refresh token verlopen: in ION een nieuwe maken, opslaan, en in `juict-tdsynnex-ion-refresh-token` zetten (zelf, via `Read-Host -AsSecureString`, niet via een chat).

---

## Reference

**Official API spec** is bundled in this skill directory: `ccp-mp-apidocs-v2.yaml` (897KB, 20.980 regels).
Te groot om volledig te lezen — gebruik Grep om specifieke secties op te zoeken:

```bash
# Endpoint of schema opzoeken
grep -n -A 20 "Create Order\|renewalSetting\|autoRenew\|ProvisioningReference" \
  ~/.claude/skills/tdsynnex/ccp-mp-apidocs-v2.yaml | head -60

# Validatieregels opzoeken
grep -n -A 10 "COMM-VL\|MSFT_CR" \
  ~/.claude/skills/tdsynnex/ccp-mp-apidocs-v2.yaml
```

Postman voorbeelden (CREATE/UPDATE order, toggle renewal):
https://github.com/cloudmindsab/td-synnex/tree/main/streamone-ion/api-v3

Relevante secties in de YAML (regelnummers):
- Create Order: ~5419
- Validatieregels (COMM-VL-004 domainName, UPDATE resourceId): ~19903
- ProvisioningReference schema: ~17867
- Subscription schema (autoRenew field): ~15283

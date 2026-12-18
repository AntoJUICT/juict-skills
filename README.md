# juict-skills

Claude Code plugin-marketplace met de gedeelde skills van JUICT. Eén repo, meerdere plugins: elke skill is een losse plugin die je apart aan of uit zet. Zo werkt iedereen met dezelfde geverifieerde kennis en hoeft niemand het wiel opnieuw uit te vinden.

De repo is public zodat de skills op elke werkplek binnenkomen, ook bij collega's zonder GitHub- of Azure DevOps-account. Er staan geen secrets in (zie [Veiligheid](#veiligheid)).

## Skills in deze marketplace

| Plugin | Waarvoor | Auth nodig |
|--------|----------|------------|
| `autotask-api` | Werken met de Autotask REST API: geverifieerde endpoints, env vars, data structures en lessons learned. | Key Vault |
| `autotask-approve-post` | De maandelijkse Approve & Post per klant voorbereiden: nog niet geposte tickets, time entries en charges, met data-issues en conservatieve AI-checks. | Key Vault |
| `itglue-api` | Werken met de IT Glue REST API: read-only lookup-CLI, kopieerbare client, endpoints met verificatiestatus en valkuilen. Wachtwoordwaarden levert de skill nooit, alleen naam en deeplink. | Key Vault |
| `itglue-doccheck` | De halfjaarlijkse IT Glue-documentatiecheck uitvoeren: tickets sinds de vorige check naast IT Glue leggen, live verifiëren in Azure en Graph, een voorstel per asset en pas na akkoord bijwerken en het ticket afronden. | Key Vault, az login |
| `it-inventarisatie` | Vanuit de offerte, bronnen en een interview een IT-inventarisatierapport in Claude Design maken en het Easywork Basic-onboardingproject in Autotask invullen. De projectstart zet na akkoord op de offerte de kick-off-presentatie, het inventarisatierapport, Mini PVA, briefing en opvolgmail klaar ([wat het oplevert](plugins/it-inventarisatie/skills/projectstart/README.md)). | Key Vault, az login |
| `datto-rmm-api` | Werken met de Datto RMM REST API v2: lookup-CLI voor sites, devices, alerts en audit, kopieerbare client, endpoints met verificatiestatus. Schrijfacties zijn dry-run tenzij je ze bevestigt; resetApiKeys is geblokkeerd. | Key Vault |
| `tdsynnex` | Rewst-workflows bouwen tegen de TD Synnex StreamOne Ion API v3: subscriptions, seats, catalog en bekende quirks. | nee |
| `azure-saas-devops-deploy` | Een klant-automation deployen naar een eigen Azure subscription via Azure DevOps Pipelines en Bicep/AVM (types web, split, service). | az login |
| `ticket-aanmaken` | Een Autotask-supportticket aanmaken vanuit vrije tekst. Claude leidt de velden af en maakt het ticket pas na jouw akkoord aan. | Key Vault |
| `ticket-reactie` | Een Autotask-ticket onderzoeken (PDF of live) en een concept klantreactie opstellen in Anto's tone of voice. | Key Vault |
| `site-scraper` | De technische opbouw van een website in kaart brengen (framework, routes, API-endpoints), ook achter een login. | nee |
| `azure-architecture-diagram` | Een Azure-architectuurplaat genereren als bewerkbaar `.drawio` bronbestand plus `.svg`, met shape-index en layoutchecks zodat iconen renderen en lijnen niet kruisen. | nee |
| `netwerk-diagnose` | Netwerkproblemen bij een klant diagnosticeren: read-only UniFi-lookup voor apparaten, radio's, clients, wifi-instellingen en verbind/verbreek/roam-events, plus historie via Grafana en een diagnose-checklist. Wifi-wachtwoorden worden nooit getoond. | Key Vault |
| `smart-numbers` | De maandelijkse TruPeer SMART Numbers invullen: seats, agreements, reactieve tickets en uren, omzet en MRR-mutaties uit Autotask, FTE en kosten uit het intranet, de rest uitgevraagd, als tabel in de volgorde van het formulier. Codes, prijzen en uitkomsten staan in de directie-vault, niet in deze repo. | Key Vault + directie-vault + intranet-MCP |
| `3d-ontwerpen` | Functionele 3D-printonderdelen (beugels, houders, behuizingen, rackmounts) ontwerpen met OpenSCAD + BOSL2 voor de Bambu Lab H2D. Claude rendert zeven aanzichten en bekijkt die zelf, checkt maten en printbaarheid, slicet via de Bambuddy-MCP en print na akkoord, zakelijk of privé. Vereist een eigen Bambuddy-account en API-sleutel. | OpenSCAD (winget, zie skill) |

## Installeren

### Automatisch (JUICT-medewerkers)

Bij JUICT worden de marketplace en de plugins uitgerold via de Claude organization settings. Je hoeft niets te doen. Bij de volgende start staat de marketplace geregistreerd en zijn de plugins actief. Roep een skill aan met de slash-command, bijvoorbeeld `/autotask-api`, of laat Claude hem zelf laden wanneer het werk erom vraagt.

### Handmatig

Wil je de marketplace los toevoegen, of een specifieke plugin installeren op een machine buiten de org-uitrol:

```
/plugin marketplace add AntoJUICT/juict-skills
/plugin install autotask-api@juict-skills
/plugin install tdsynnex@juict-skills
```

Updates ophalen: `/plugin marketplace update juict-skills`. Onder de org-uitrol gebeurt dat automatisch (`autoUpdate`).

## Vereisten

De meeste skills draaien standalone. Skills die Autotask of Azure raken hebben runtime-auth nodig:

- **Key Vault** (`autotask-api`, `autotask-approve-post`, `datto-rmm-api`, `itglue-api`, `itglue-doccheck`, `it-inventarisatie`, `netwerk-diagnose`, `smart-numbers`, `ticket-aanmaken`, `ticket-reactie`): credentials komen uit de shared Azure Key Vault via je `az`-login of managed identity. De skills bevatten alleen de secret-namen, nooit de waarden.
- **az login** (`azure-saas-devops-deploy`, `itglue-doccheck`, `it-inventarisatie`): een geldige Azure CLI-sessie met toegang tot de betreffende subscription en Azure DevOps.
- **Directie-vault** (`smart-numbers`): naast Key Vault ook een lokale clone van de directie-vault, waar de config en de afspraken staan. Zonder die vault stopt de skill zonder cijfers te geven.
- **Intranet-MCP** (`smart-numbers`): de MCP-server `juict-intranet` met een token van iemand met managementrechten, voor de FTE per rol en de kosten uit Exact. Zonder die server vraagt de skill die uit.

## Structuur

```
.claude-plugin/
  marketplace.json              catalogus (juict-skills), verwijst naar elke plugin
plugins/
  <plugin>/
    .claude-plugin/
      plugin.json               plugin-manifest (naam, versie, beschrijving)
    skills/
      <plugin>/
        SKILL.md                instappunt van de skill
        ...                     optioneel: REFERENCE.md, LESSONS.md, scripts/, resources
```

Elke plugin heeft dezelfde vorm: een manifest onder `.claude-plugin/` en de skill zelf onder `skills/<plugin>/`. De marketplace verwijst per plugin naar zijn map via `source: "./plugins/<plugin>"`.

## Een skill toevoegen

1. Maak de mapstructuur `plugins/<naam>/.claude-plugin/plugin.json` en `plugins/<naam>/skills/<naam>/SKILL.md`.
2. Vul `plugin.json` met naam, versie en beschrijving (kopieer de vorm van een bestaande plugin).
3. Voeg een entry toe aan `.claude-plugin/marketplace.json` met `"source": "./plugins/<naam>"`.
4. Zet de plugin in de tabel [Skills in deze marketplace](#skills-in-deze-marketplace) hierboven, en in de lijst onder [Vereisten](#vereisten) als hij Key Vault of `az login` nodig heeft. Deze stap werd eerder vergeten, waardoor de tabel achterliep op de marketplace.
5. Werk via een feature branch en open een pull request naar `main`.
6. Zet de plugin org-breed aan door hem toe te voegen aan `enabledPlugins` in de Claude organization settings.

## Bijwerken

Nieuwe les, endpoint of quirk geleerd tijdens het werk? Voor `autotask-api` bestaat de maintainer-companion `/autotask-api-update`: die haalt de les uit je sessie, werkt het juiste bestand onder `plugins/autotask-api/skills/autotask-api/` bij en pusht via een feature branch en PR. Collega's krijgen de update automatisch via `autoUpdate`, of handmatig met `/plugin marketplace update juict-skills`.

## Veiligheid

Deze repo is public en bevat geen secrets. Skills verwijzen alleen naar secret-namen; de waarden staan in Azure Key Vault of in een lokale `.env` en worden op runtime opgehaald. Zet hier dus nooit een secret-waarde, token of connection string in. De inhoud is bewust JUICT-interne API- en deploy-kennis die veilig gepubliceerd kan worden, zodat de skills zonder repo-toegang bij elke medewerker uitrollen. Twijfel je of iets gevoelig is, houd het dan uit de repo en verwijs naar de Key Vault-referentie.

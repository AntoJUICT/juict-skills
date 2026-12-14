# Autotask API Reference

Complete referentie voor de Autotask REST API: auth, base URL, endpoints, env vars, data structures en response-formaten — gebruikt in alle JUICT-projecten.

## Base URL

```
https://webservices{ZONE}.autotask.net/ATServicesRest/V1.0
```

Zone 19 = JUICT productie. Zone 24 = soms gebruikt als default fallback.

## Authenticatie headers

Elke request vereist deze headers:

```typescript
{
  "UserName": process.env.AUTOTASK_USERNAME,         // Email van de API-gebruiker
  "Secret": process.env.AUTOTASK_SECRET,             // Wachtwoord / API key
  "ApiIntegrationCode": process.env.AUTOTASK_INTEGRATION_CODE,
  "Content-Type": "application/json",
  "Accept": "application/json",
}
```

Voor creator-attribuering (optioneel):
```typescript
"ImpersonationResourceId": resourceId   // Resource ID van de medewerker die de actie uitvoert
```

Let op: `ImpersonationResourceId` vereist "Add" permissie voor Resource Impersonation per entity in Autotask Admin → Web Services API security level.

## Environment variables (lokaal)

```env
# Verplicht
AUTOTASK_USERNAME=              # Email van API-gebruiker
AUTOTASK_SECRET=                # Wachtwoord/secret (opgelet: speciale tekens breken Next.js dotenv)
AUTOTASK_INTEGRATION_CODE=      # Integratiecode uit Autotask
AUTOTASK_ZONE=19                # Zonenummer (19 = JUICT)

# Aanbevolen voor lokale dev: base64-variant omzeilt dotenv $-interpolatie
AUTOTASK_API_KEY_B64=          # base64(secret) — gebruikt i.p.v. AUTOTASK_SECRET als gezet

# Optioneel maar aanbevolen
AUTOTASK_DEFAULT_RESOURCE_ID=   # Resource ID voor TimeEntries en ticket-aanmaak
AUTOTASK_DEFAULT_ROLE_ID=       # Role ID voor TimeEntries
AUTOTASK_INTERNAL_COMPANY_ID=   # Bedrijfs-ID voor interne projecten
AUTOTASK_UNKNOWN_COMPANY_ID=    # Fallback bedrijf voor onbekende bellers
```

## Key Vault secret-namen (productie)

Key Vault staat geen underscores toe in secret-namen — gebruik streepjes:

| Lokale env var | Key Vault secret-naam |
|---|---|
| `AUTOTASK_USERNAME` | `AUTOTASK-USERNAME` |
| `AUTOTASK_SECRET` / `AUTOTASK_API_KEY` | `AUTOTASK-API-KEY` |
| `AUTOTASK_INTEGRATION_CODE` | `AUTOTASK-INTEGRATION-CODE` |
| `AUTOTASK_ZONE` | `AUTOTASK-ZONE` |

De client gebruikt Key Vault zodra `AZURE_KEYVAULT_URL` gezet is, anders env vars.

## Verified working endpoints

### Tickets
- `GET /Tickets/{id}` — ophalen enkel ticket
- `POST /Tickets` — aanmaken, response: `{ itemId: number }`
- `PATCH /Tickets` — bijwerken status/velden
- `GET /Tickets/query` — zoeken op velden
- `POST /Tickets/query/count` — alleen tellen, respons `{ "queryCount": N }` (geverifieerd 09-08-2026). Zelfde filterbody als een gewone query; scheelt doorpagineren als je alleen een aantal nodig hebt.

Actieve status-picklist (zone 19, geverifieerd 31-07-2026): 1 New, 5 Complete, 7 Waiting Customer, 8 In behandeling, 10 Afspraak gepland, 12 Wacht op leverancier, 13 Wacht op planning, 16 Autocomplete (RMM), 17 In de wacht, 19 Klantnotitie toegevoegd, 20 Notitie Toegevoegd (RMM), 21 Wacht op klant, 22 Wachten op goedkeuring, 23 Goedgekeurd, 24 Afgekeurd, 25 Wacht op administratie, 26 Werkzaamheden gepland, 27 Notitie toegevoegd. Status 16 telt als afgerond: open tickets filter je met `status notIn [5, 16]`, anders tellen alle RMM-alerts mee (bij één klant 79 van de 92 "open" tickets, 14-12-2026).

Queue-picklist (zone 19, geverifieerd 31-07-2026): `29682833` Eerste lijn support, `29682969` Tweede lijn support, `29683488` Derde lijn support, `29683378` Administratie, `29683482` Verkoop, `29683487` Offboarding, `5` Het JUICT portaal, `6` Post Sale, `8` Monitoring Alert. De support-lijnen zijn de enige betrouwbare as om eerste- van tweedelijnswerk te scheiden — zie de Resources-les in LESSONS.md.

Overige ticket-picklists (zone 19): `ticketType` 1 Service Request, 2 Incident, 3 Problem, 4 Change Request, 5 Alert. `source` -2 Insourced, -1 Client Portal, 2 Telefoon, 4 Email, 8 Monitoring Alert, 11 Mondeling, 13 Herhalend, 14 Intern, 15 Datto RMM, 16 SaaS Alerts. Let op: er is geen waarde "Portal" — een melding uit een eigen klantportaal hoort op `-1`; `8` is Monitoring Alert en vervuilt de alert-rapportage.

Veldlengtes (zone 19, geverifieerd 05-08-2026): `Ticket.title` 255 (verplicht), `Ticket.description` 8000, `Ticket.resolution` 32000, `TicketNote.description` 32000 (verplicht), `TicketNote.title` 250. Autotask kapt te lange waarden stil af — valideer aan je eigen kant.

### Ticket Notes (NESTED — zie LESSONS.md)
- `POST /Tickets/{ticketId}/Notes` — note toevoegen
- `GET /TicketNotes/query` — notes opzoeken
- `noteType`-picklist (zone 19): 1 Task Summary, 2 Task Detail, 3 Task Notes, 13 Workflow Rule Note - Task, 15 Duplicate Ticket Note, 16 Outsource Workflow Note, 17 Surveys, 18 Client Portal Note, 19 Taskfire Note, 91 Workflow Rule Action Note, 92 Forward/Modify Note, 93 Merged Into Ticket, 94 Absorbed Another Ticket, 95 Copied to Project, 99 RMM Note, 100 BDR Note, 101 Email Note
- `publish`: 1 All Autotask Users, 2 Internal Project Team, 4 Internal & Co-Managed

### Ticket Attachments (NESTED — zie LESSONS.md)
- `POST /Tickets/{ticketId}/Attachments` — bijlage toevoegen (`attachmentType`, `publish`, `title`, `fullPath`, `data` base64)
- `GET /Tickets/{ticketId}/Attachments` — metadata van alle bijlagen (`data` is hier null)
- `GET /Tickets/{ticketId}/Attachments/{attachmentId}` — **mét** base64 `data`; antwoordt als collectie (`items[0]`)
- `POST /AttachmentInfo/query` — filter op `ticketID` + `parentType` (4 = Task Or Ticket) + `publish`; datumveld is `attachDate`

### Time Entries
- `POST /TimeEntries` — tijdsregistratie aanmaken
- `POST /TimeEntries/{timeEntryId}/Attachments` — bijlage op een tijdregel (NESTED, zelfde velden als een ticketbijlage: `parentID` = time entry id, `attachmentType: "FILE_ATTACHMENT"`, `publish`, `title`, `fullPath`, `data` base64). `publish: 2` = Internal Users Only. Geverifieerd zone 19 op 29-10-2026.
- `GET /TimeEntries/{timeEntryId}/Attachments` — metadata van de bijlagen (200, ook bij nul), met `fullPath`; een vaste `fullPath` per bestand voorkomt dubbele uploads bij een nieuwe poging.

### Service Calls
- `POST /ServiceCallTickets/query` — filter op `ticketID`, geeft per koppeling een `serviceCallID` (een herpland ticket heeft er meerdere)
- `GET /ServiceCalls/{id}` — `startDateTime`, `endDateTime`, `duration`, `status`, `isComplete`
- `POST /ServiceCallTasks/query` — filter op `taskID`; geeft `serviceCallID` voor een service call op een projecttask. De ingeplande medewerker vind je met `POST /ServiceCallTaskResources/query` op `serviceCallTaskID` (= de `id` uit ServiceCallTasks).
- `POST /ServiceCalls/{serviceCallId}/Tickets` — ticket aan een bestaande service call koppelen, body `{ serviceCallID, ticketID }`, respons `{ itemId }` (= serviceCallTicketID). Top-level `POST /ServiceCallTickets` geeft 404.
- `POST /ServiceCallTickets/{serviceCallTicketId}/Resources` — engineer op die koppeling zetten, body `{ serviceCallTicketID, resourceID }`. Top-level `POST /ServiceCallTicketResources` geeft 404. Er is geen `roleID`: de entity kent alleen `id`, `resourceID` en `serviceCallTicketID`.
- `DELETE /ServiceCallTickets/{serviceCallTicketId}/Resources/{id}` en `DELETE /ServiceCalls/{serviceCallId}/Tickets/{serviceCallTicketId}` — ontkoppelen (beide 200). Beide entities hebben `canUpdate: false`, dus een afspraak naar een ander ticket verplaatsen = nieuw koppelen + resource zetten + oude koppeling verwijderen (geverifieerd 14-12-2026).
- `PATCH /ServiceCalls` — afsluiten met `{ id, status: 2, isComplete: 1 }`, respons `{ itemId }`; teruggelezen klopten beide velden (geverifieerd 16-11-2026).
- Status-picklist (zone 19): `1 = New`, `2 = Complete`, `101 = Canceled`, `102 = Canceled by Company`, `103 = Missed`

### Companies
- `GET /Companies/{id}`
- `GET /Companies/query` — filter op `companyName`, `isActive`

### Company To-Dos (NESTED — zie LESSONS.md)
- `POST /Companies/{companyID}/ToDos` — CRM to-do aanmaken (top-level `/CompanyToDos` en `/ToDos` geven 404)
- `GET /Companies/{companyID}/ToDos` en `GET /Companies/{companyID}/ToDos/{id}` — ophalen
- `PATCH /Companies/{companyID}/ToDos` — bijwerken; body met `id` + de te wijzigen velden (bijv. `activityDescription`). Geneste PATCH net als Ticket Notes; een top-level PATCH-pad bestaat niet. Response `{ itemId }` (geverifieerd 17-08-2026, zone 19).
- `POST /CompanyToDos/query` — zoeken werkt wél top-level (bijv. op `id` als je de company niet weet). Een to-do zonder klant heeft `companyID: 0`; bijwerken gaat dan via `PATCH /Companies/0/ToDos`. Afronden = `completedDate` zetten (geverifieerd 09-11-2026, zone 19).
- Verplichte velden: `companyID`, `assignedToResourceID`, `actionType`, `startDateTime`, `endDateTime`. Optioneel o.a. `activityDescription`, `ticketID` (koppelt de to-do aan een ticket), `creatorResourceID`.
- `actionType` is een picklist; zone 19 heeft o.a. `29682841 = Administratie` (handig voor facturatie-to-do's), naast standaardwaarden als `3 = Algemeen` en `1 = Telefoongesprek`.

### Contacts
- `GET /Contacts/{id}`
- `GET /Contacts/query` — filter op `firstName`, `lastName`, `phone`, `mobilePhone`, `companyID`, `isActive`
- `PATCH /Contacts/{id}`

### Resources
- `GET /Resources/query` — filter op `email` (het primaire e-mailveld). Let op: Resources gebruikt `email`, NIET `emailAddress` zoals Contacts — geverifieerd in zone 19.
- Filter op `isActive: true` voor actieve medewerkers. Let op: de lijst bevat ook API-integratieaccounts (Claude API, Rewst API, Xelion API, enz.). Die hebben `licenseType` 7 (API User); echte collega's hebben 1 of 3. Voor een "Toewijzen aan collega"-dropdown filter je ze weg met `{ field: "licenseType", op: "noteq", value: 7 }`.
- Beschikbare velden (zone 19): o.a. `email`, `firstName`, `lastName`, `title`, `resourceType`, `licenseType`, `locationID`, `defaultServiceDeskRoleID`, `hireDate`, `payrollType`. Er is **geen** `departmentID`.

### SLA-resultaten per ticket
- `POST /ServiceLevelAgreementResults/query` — filter op `ticketID` (`op: "in"` met een array werkt, chunk op ~200 ids). **Dit is de enige bron voor SLA-klokuren.**
- Velden: `firstResponseElapsedHours`, `resolutionElapsedHours`, `resolutionPlanElapsedHours`, `isFirstResponseMet`, `isResolutionMet`, `isResolutionPlanMet`, `serviceLevelAgreementName`, `ticketID` en drie resource-ids.
- De verstreken uren lopen op een **gepauzeerde kantoorurenklok**: Autotask verrekent business hours én wachtstatussen zelf. Voorbeeld zone 19: een ticket met 141,84 u wall-clock kwam uit op 33,84 u — exact 108 u aan nachten en weekend eruit. De kalender is ma–vr 08:00–17:00 (narekening klopt op 0,01 u).
- Autotask start de resolutieklok bij **ticketcreatie**; wil je de tijd ná de eerste reactie, trek dan af: `resolutionElapsedHours − firstResponseElapsedHours`.
- `GET /ServiceLevelAgreements/...` bestaat NIET (404). De SLA-definitie (toegestane doorlooptijd) is via REST niet op te halen.

### Contracts & Services
- `GET /Contracts/query` — filter op `companyID`, `status` (1 = actief, 0 = inactief)
- `GET /ContractServices/query` — filter op `contractID`
- `POST /ContractServiceUnits/query` — units per periode (`contractServiceID`, `startDate`, `endDate` inclusief, `units`, `price`); filter op `contractID in` + `endDate gt`. Zie LESSONS voor de divide-by-zero-valkuil.
- `POST /ContractServiceAdjustments` — units wijzigen (`unitChange` als delta, `effectiveDate`). Create-only: `/ContractServiceAdjustments/query` geeft 404.
- `GET /Services/query`

### Billing Codes / Work Types
- `GET /BillingCodes/query` — filter op `isActive` (NIET `active`) en `billingCodeType`. Work types (labor) = `billingCodeType` 0.
- Voor een Work Type-dropdown: filter óók op `useType` 1 (general allocation codes) — alleen die zijn geldig als `billingCodeID`. `billingCodeType: 0` alléén bevat ook material/contract-codes die 500 geven.

### Projects, Phases en Tasks
Creates zijn genest onder het project, queries zijn top-level. Geverifieerd zone 19 op 20-08-2026.

- `POST /Projects` — aanmaken. Verplicht: `companyID`, `projectName`, `projectType`, `status`, `startDateTime`, `endDateTime`.
- `GET /Projects/{id}` — `actualHours`, `actualBilledHours`, `estimatedTime`, `projectLeadResourceID`, `status`.
- `POST /Projects/{id}/Phases` — fase aanmaken (verplicht: `projectID`, `title`). Top-level `POST /Phases` geeft 404.
- `GET /Projects/{id}/Phases` en `POST /Phases/query` — beide werken voor lezen (filter op `projectID`).
- `POST /Projects/{id}/Tasks` en `PATCH /Projects/{id}/Tasks` — top-level `POST /Tasks` geeft 404. Verplicht: `projectID`, `title`, `taskType` (1 FixedWork, 2 FixedDuration), `status`. Met een toegewezen resource komen `departmentID` en `billingCodeID` er verplicht bij. PATCH-body is `{ id, ...velden }` en geeft `{ itemId }`; geverifieerd voor `status`, `estimatedHours` en `description` (zone 19, 04-11-2026). `Task.description` is maximaal 8000 tekens.
- `POST /Tasks/query` — lezen, top-level.
- `POST /Tasks/{id}/SecondaryResources` — resource+rol aan een task hangen (verplicht: `taskID`, `resourceID`, `roleID`). Aanmaken via top-level `/TaskSecondaryResources` geeft 404, maar `POST /TaskSecondaryResources/query` op `taskID` werkt wél (geverifieerd 16-11-2026): zo check je vóór het tijdschrijven of iemand al aan de task hangt.
- `POST /TaskNotes`, `POST /Tasks/{id}/Notes` en `POST /TaskNotes/query` — aanmaken werkt zowel top-level als genest (genest geverifieerd 06-11-2026, respons `{ itemId }`). Verplicht: `taskID`, `description`, `noteType`, `publish`. `noteType` kent hier maar drie waarden: 1 Task Summary, 2 Task Detail, 3 Task Notes. Aanmaken lukt ook op een task met status 5 (Complete). De query op `taskID` geeft `taskID` en `title` terug, bruikbaar om dubbele notities te voorkomen.
- `PATCH /Tasks/{id}/Notes` — bestaande task note bijwerken met `{ id, description }` (of `title`), respons `{ itemId }` (geverifieerd 16-11-2026).
- `POST /Tasks/{id}/Attachments` — bijlage op een task, zelfde body als een ticketbijlage (`parentID` = task id, `attachmentType: "FILE_ATTACHMENT"`, `publish`, `title`, `fullPath`, `data` base64), respons `{ itemId }`. `GET /Tasks/{id}/Attachments` geeft de metadata, `GET /Tasks/{id}/Attachments/{attachmentId}` de `data` (in `items[0]`). Geverifieerd 16-11-2026.
- `POST /Projects/{id}/Attachments` — bijlage op een project: `parentID` (= project-id), `attachmentType: "FILE_ATTACHMENT"`, `publish`, `title`, `fullPath`, `data` (base64); geeft `{ itemId }`. `GET /Projects/{id}/Attachments` geeft o.a. `id`, `fullPath` (exact zoals gepost), `title`, `attachDate`, `fileSize`; een vaste `fullPath` voorkomt een dubbele upload. Geverifieerd zone 19 op 04-11-2026.
- Sjablonen: `POST /Projects/query` op `projectType` eq 3. Zone 19: 12 Azure Virtual Desktop, 14 Easywork Basic (29 taken, omschrijvingen leeg), 23 Azure Landing Zone template.
- Interne projecten: `companyID` 0 (JUICT zelf) met `projectType` 4.

`projectType` (zone 19): 2 Proposal, 3 Template, 4 Internal, 5 Client, 8 Baseline.
`Project.status`: 0 Inactive, 1 New, 2 In Behandeling, 3 On Hold, 4 Change Order, 5 Complete, 6 Wacht op Leverancier, 7 Wacht op Klant. `Task.status` gebruikt dezelfde picklist als tickets.

Bestaat niet als entity: `ProjectResources`, `ProjectTeamMembers`, `ProjectTeam`, `ProjectPhases`, `SecurityLevels`. Tasks, Projects, Phases, TaskNotes en ProjectNotes kun je via de API niet verwijderen (`canDelete: false`); afsluiten kan alleen met een status. ProjectAttachments en TaskAttachments kun je wel verwijderen, maar niet bijwerken.

### Metadata / picklists
- `GET /Tickets/entityInformation/fields` — picklist-waarden voor status, priority, issueType, subIssueType, etc.

Response-structuur (geverifieerd zone 19): top-level `{ fields: [...] }`, elk veld met `name` + `picklistValues`. Let op: `value` is een **string**, niet een number — cast naar `Number()` voordat je tegen een numeriek ticketveld (`status`, `priority`) mapt.

```json
{ "fields": [
  { "name": "status", "isPickList": true, "picklistValues": [
    { "value": "1", "label": "New", "isActive": true, "sortOrder": 1, "parentValue": "", "isSystem": true }
  ]}
]}
```

## Response-formaten

| Situatie | Response structuur |
|---|---|
| Enkele resource ophalen | `{ item: { ...velden } }` |
| Resource aanmaken | `{ itemId: number }` |
| Query (meerdere) | `{ items: [...] }` |

Query-responses bevatten soms minder velden dan `GET /{entity}/{id}`. Controleer altijd of een veld ook aanwezig is in query-context.

## Datum- en tijdvelden

Alle datum- en tijdvelden gaan in UTC over de lijn en komen er met een `Z` uit (`createDate`, `dateWorked`, `startDateTime`, `attachDate`). De Autotask-UI en het klantportaal renderen die naar lokale tijd, in de zomer UTC+2: een TicketNote op `11:28:34Z` verschijnt in het portaal als 13:28. Vergelijk API-tijden dus nooit één op één met wat een engineer of klant in de UI ziet.

## Filters

De REST API gebruikt POST met een `filter`-array op `*/query` endpoints. Wikkel meerdere condities altijd in een `and`-wrapper:

```json
{ "filter": [{ "op": "and", "items": [
  { "field": "isActive", "op": "eq", "value": true },
  { "field": "companyID", "op": "eq", "value": 123 }
]}], "maxRecords": 500 }
```

Een platte array gedroeg zich in zone 19 óók als AND (geverifieerd op negen endpoints, 05-08-2026), maar leun daar niet op — zie de filter-les in LESSONS.md.

Beperk de respons met `includeFields` naast `filter`; geverifieerd op `/TimeEntries/query` dat de respons dan alleen de opgegeven velden bevat. Handig om gevoelige velden (zoals `internalNotes`) niet eens op te halen.

Paginatie via `pageDetails.nextPageUrl` in de response — blijf volgen tot `null`. **Die URL wil een POST met dezelfde body**; een GET geeft 405 "The requested resource does not support http method 'GET'". De body is verplicht: een POST met een lege body geeft 500, dus "opschonen" van die tweede body breekt de paginatie. Pagina 2 sluit exact aan op pagina 1 zonder overlap (herbevestigd 09-08-2026).

## Data structures (TypeScript)

```typescript
interface AutotaskTicket {
  id: number;
  ticketNumber?: string;       // bijv. "T20260407.0037"
  title: string;
  description?: string;
  status: number;              // 1=New, 5=Complete
  priority: number;            // ZONE 19: custom picklist — 1=Prio 2, 2=Prio 3, 4=Prio 1, 5=Spoed. GEEN waarde 3! De generieke 1=Critical/2=High/3=Normal/4=Low geldt NIET.
  companyID: number;
  contactID?: number;
  source?: number;             // ZONE 19: -1=Client Portal, 2=Telefoon, 4=Email, 8=Monitoring Alert, 15=Datto RMM, 16=SaaS Alerts (volledige lijst hierboven)
  issueType?: number;
  subIssueType?: number;
  ticketType?: number;
  ticketCategory?: number;
  queueID?: number;
  billingCodeID?: number;      // work type op het ticket (zelfde codes als TimeEntry.billingCodeID)
  assignedResourceID?: number;
  assignedResourceRoleID?: number;  // ALTIJD meegeven als assignedResourceID aanwezig is
  estimatedHours?: number;
  dueDateTime?: string;        // ISO-formaat
  lastActivityDate?: string;   // ISO-formaat — handig om "mijn tickets" op te sorteren
  lastCustomerVisibleActivityDateTime?: string;  // laatste klantzichtbare activiteit (UTC), queryable; bv. "klant reageerde om ..." bij een wachtstatus
}

interface AutotaskContact {
  id: number;
  firstName: string;
  middleName?: string;
  lastName: string;
  emailAddress?: string;
  phone?: string;
  mobilePhone?: string;
  companyID: number;
  isActive: boolean;
}

interface AutotaskCompany {
  id: number;
  companyName: string;
  phone?: string;
  address1?: string;
  city?: string;
  postalCode?: string;
  isActive?: boolean;
}

// Eén veld uit GET /Tickets/entityInformation/fields. Picklist-waarden zitten genest;
// `value` is een string (cast naar Number voor numerieke ticketvelden).
interface EntityField {
  name: string;       // "status" | "priority" | "issueType" | ...
  isPickList: boolean;
  picklistValues?: Array<{
    value: string;    // STRING, niet number
    label: string;
    isActive: boolean;
    parentValue?: string;  // voor hiërarchische velden zoals subIssueType
  }>;
}
```

## Retry-patroon (best practice)

```typescript
for (let attempt = 0; attempt < 3; attempt++) {
  if (attempt > 0) await sleep(Math.pow(2, attempt) * 500); // 500ms, 1s, 2s
  const res = await fetch(...);
  if (res.status === 429 || res.status >= 500) continue;  // retry
  if (!res.ok) throw new Error(`...`);                    // 4xx: niet retrien
  return await res.json();
}
```

Fetch resources altijd **sequentieel** (for-loop), niet parallel met `Promise.all` — Autotask rate-limt agressief.

## Picklist-caching

Haal metadata (picklists) maximaal één keer per dag op via een cron-endpoint. Sla op in database (bijv. `PicklistCache` Prisma-model). Gebruik hardcoded fallbacks voor status/priority als de API faalt.

# Studio B ops template

GitHub template repo for spawning new Studio B operations repos. Click **Use this template → Create a new repository** to bootstrap.

Designed to support all functional ops areas (marketing, sales, customer success, engineering, finance) across all brands (Studio b., Bolt, AcuOps, Heritage Fabrics, Weathervane Hill, future).

## Saleson website

The repository also includes a responsive, static marketplace page with a light-yellow, multi-color gradient theme:

- Open `index.html` in a browser, or serve the repository with `python3 -m http.server 8000` and visit `http://localhost:8000`.
- Sellers can list an item with one product photo, USD price, quantity, description, name, and at least one contact method (email or phone). Listings appear in submission order, nine per page, with previous/next navigation.
- Listings are stored in the browser's IndexedDB on that device. This static site has no shared server or database, so listings and seller contact details are not sent to or visible on other visitors' devices. Seller name and chosen contact details are shown on the local listing page only after the seller confirms consent.

## What you get

- Directory shell with the canonical Studio B ops repo shape
- `ops.yaml.example` + `infra/hubspot.yaml.example` — config files to fill in
- `.github/workflows/sync.yml` + `.github/workflows/drift-check.yml` — already wired to `studio-b-ai/ops-pipeline@v1`
- `docs/runbooks/spawning-new-ops-repo.md` — step-by-step setup

## What this pattern guarantees

- **Repo is canonical.** Every change flows through PR.
- **Slack canvas auto-mirrors** from `docs/canvas/*.md` on every push to `main`.
- **HubSpot pipeline + properties + workflows** auto-reconciled from `infra/hubspot.yaml` on every push (report-only by default; flip to auto-fix after confidence).
- **Weekly drift-check** posts to your channel if anyone hand-edited HubSpot in the UI between pushes.

Sync logic lives in [`studio-b-ai/ops-pipeline@v1`](https://github.com/studio-b-ai/ops-pipeline) — your repo just imports it. When the engine improves, you get the fix automatically.

## Spawning a new ops repo

1. **Create from this template:**
   ```bash
   gh repo create studio-b-ai/<role>-ops --template studio-b-ai/ops-template --public
   cd <role>-ops && git pull
   ```

2. **Rename the example configs:**
   ```bash
   mv ops.yaml.example ops.yaml
   mv infra/hubspot.yaml.example infra/hubspot.yaml
   ```

3. **Fill in your IDs:**
   - In `ops.yaml`: Slack `channel_id`, `canvas_id`, repo name, function, brand
   - In `infra/hubspot.yaml`: Pipeline ID, stage IDs + labels, custom property names
   - To probe live HubSpot: `curl -H "Authorization: Bearer $HUBSPOT_ACCESS_TOKEN" https://api.hubapi.com/crm/v3/pipelines/deals/<ID>`

4. **Create the canvas in Slack** (one-time):
   - Use Slack's slash command `/canvas` in your channel
   - Or via API: `slack_create_canvas` (see studio-b-ai/marketing-ops for the prototype)
   - Copy the `F-…` canvas ID into `ops.yaml`

5. **Set GitHub repo secrets** at `https://github.com/studio-b-ai/<repo>/settings/secrets/actions`:
   - `HUBSPOT_ACCESS_TOKEN` — `pat-na1-…` (Private App with `crm.schemas.*.read`, `automation`)

6. **Add your content:**
   ```
   role-definitions/<role>.md
   playbooks/<workflow>.md
   templates/email/T-NN-*.md
   kpis/weekly-dashboard.md
   compliance/*.md
   materials-inventory/*.md
   docs/canvas/at-a-glance.md
   ```

7. **Push to `main`** — sync workflow auto-fires, canvas + HubSpot reconciled.

Detailed runbook (failure modes, scopes, debugging): [`docs/runbooks/spawning-new-ops-repo.md`](docs/runbooks/spawning-new-ops-repo.md).

## Reference implementation

[`studio-b-ai/marketing-ops`](https://github.com/studio-b-ai/marketing-ops) — Studio b. LMM Bridge Fund I LP funnel + DoM operations. The prototype consumer of this pattern.

## Functional ops repos to spawn (planned)

- `bolt-marketing-ops` — Bolt by Studio b. (continuous-goods WMS)
- `acuops-marketing-ops` — AcuOps by Studio b. (Acumatica DevOps platform)
- `heritage-marketing-ops` — Heritage Fabrics (mid-market textile distribution)
- `wvh-marketing-ops` — Weathervane Hill (premium textile brand)
- `sales-ops` — Studio b. unified sales operations
- `cs-ops` — Customer success across Bolt + AcuOps
- `eng-ops` — Engineering operations (release management, on-call, post-mortem cadence)
- `finance-ops` — Finance operations (close cadence, invoicing, banking)

Each spawned ops repo follows the same shape, gets auto-sync for free, and inherits patterns from the engine repo.

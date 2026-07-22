# Homey TRMNL Dashboard

An MVP Homey Pro app that reads selected device capabilities and posts them as structured JSON to a TRMNL Private Plugin. TRMNL renders the screen; Homey does not create images.

## What is included

- Homey SDK v3 app for Homey Pro
- Settings page for webhook URL, title, interval, devices, and capabilities
- Periodic updates plus debounced updates after Homey device events
- A five-minute send cooldown and unchanged-value suppression for change events
- Test and send-now buttons
- Homey Flow actions and success/failure triggers
- Full, half-horizontal, and quadrant Liquid templates
- Unit tests and ESLint

## Requirements

- Homey Pro running Homey >= 10
- Node.js >= 24 for the current Homey CLI development dependency
- A TRMNL account and Private Plugin using the Webhook strategy

This app is intentionally Homey Pro-only. Its settings page and access to devices owned by other Homey apps require `homey:manager:api`, which Homey Cloud does not support.

## Install for development

```sh
npm install
npm test
npm run lint
npm run build
```

Sign in to the Homey CLI and run it on a Homey Pro:

```sh
npx homey login
npx homey app run
```

## Configure TRMNL

1. In TRMNL, create a **Private Plugin** with the **Webhook** strategy and save it so TRMNL generates a Webhook URL.
2. Copy each file from `trmnl-plugin/` into the corresponding TRMNL markup editor.
3. Open this app's settings in Homey.
4. Paste the Webhook URL, choose one or more device capabilities, and click **Save and test**.
5. Add the plugin to the TRMNL playlist for the E1002.

The standard TRMNL webhook limit is 2 KB per request and 12 requests per hour. The app therefore defaults to 15-minute periodic updates, limits change-driven transmissions to one every five minutes, and rejects payloads over 2,000 bytes with a clear error.

## Payload

```json
{
  "merge_variables": {
    "dashboard": {
      "title": "Hemmet",
      "updated": "2026-07-22 00:45"
    },
    "values": [
      {
        "id": "device-id:measure_temperature",
        "device": "Vardagsrumssensor",
        "zone": "Vardagsrum",
        "label": "Inne",
        "value": "21,8",
        "unit": "°C",
        "icon": "temperature"
      }
    ]
  }
}
```

## Flow cards

- **Then:** Send the dashboard now
- **Then:** Test the TRMNL connection
- **When:** Dashboard was sent (`value_count` token)
- **When:** Dashboard update failed (`error` token)

## Privacy and scope

The Webhook URL and selection are stored in Homey settings. Selected values leave the local network only when Homey sends them directly to the configured TRMNL endpoint. The URL validator accepts only HTTPS Private Plugin endpoints under `trmnl.com`.

This is an independent community project and is not affiliated with Athom or TRMNL. GitHub publication has deliberately not been performed yet.

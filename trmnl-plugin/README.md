# TRMNL private plugin

1. Create a Private Plugin in TRMNL and choose the **Webhook** strategy.
2. Copy `full.liquid`, `half_horizontal.liquid`, and `quadrant.liquid` into the matching markup editors.
3. Save the plugin and copy its generated Webhook URL into the Homey app settings.
4. Send the example payload from `../example-config.json` or use the Homey settings page's test button.

The templates read `dashboard` and `values` directly because TRMNL exposes keys below `merge_variables` as Liquid variables.

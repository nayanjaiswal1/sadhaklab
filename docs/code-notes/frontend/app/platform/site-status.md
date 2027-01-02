# frontend/app/platform/site-status

## actions.ts

### `refresh`
Banner and maintenance notice live in the root layout, so revalidate the whole tree.

## banner-form.tsx

### severity control
Segmented, not a Select: a Select inside a form adds a hidden native select (a second unlabelled combobox).

## maintenance-card.tsx

### `MaintenanceCard`
While on, every write by anyone but platform staff gets a 503 with this message.

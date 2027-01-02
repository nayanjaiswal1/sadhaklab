# frontend/app/platform/highlights/by-source

Design notes moved out of code comments. Keyed by file and the line of code each note sat above.
Update the entry when you change the code it describes.

## page.tsx

Groups and totals come from `GET /api/admin/highlights/analytics/groups?by=source_type`, which counts every row. The page used to
group the top 200 entries itself and showed partial totals as full ones.

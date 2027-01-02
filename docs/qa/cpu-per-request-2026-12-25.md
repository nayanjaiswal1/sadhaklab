# CPU per request baseline, 25 December 2026

Output of `scripts/cpu-per-request.sh` on the ideapad (4 CPUs), 100 sequential requests per endpoint. CPU ms per request of
the app's pods; monitoring and other apps' pods left out. Compare a new run against this.

| Endpoint | frontend | backend | postgres | redis |
|---|---|---|---|---|
| frontend `/healthz` | 7.26 | 0.13 | 0.47 | 0.26 |
| frontend `/` | 69.89 | 1.17 | 3.33 | 0.64 |
| backend `/health` | - | 0.80 | 0.19 | 0.06 |
| backend `/api/public/courses` | - | 1.51 | 2.71 | 0.25 |
| backend `/api/paths/catalog` | - | 1.84 | 4.75 | 0.30 |

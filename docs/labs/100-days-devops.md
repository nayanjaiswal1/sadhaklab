# 100 Days of DevOps

A course of 100 daily lab challenges (`100-days-of-devops`): Linux, Git, Docker, Kubernetes, CI/CD, IaC,
observability, cloud, security, reliability, capstone. Format inspired by KodeKloud; all task text is original.

## Where it lives

- Content: `content/bundles/100-days-of-devops` in the private content repo, copied in by `scripts/content-sync.sh`
  (edit it there, [content-repo.md](../content/content-repo.md)). Format:
  [content-pipeline.md](../content/content-pipeline.md).
- Images (`scripts/lib-lab-images.sh`): `lab-linux`, `lab-docker-static`, `lab-k8s` (kwok), `lab-ci`, `lab-iac`,
  `lab-obs`, `lab-cloud`, `lab-sec`, `lab-sre`. lab-ci behaviour: [100-days-devops-spikes.md](100-days-devops-spikes.md).
- Lab harness: `scripts/test-k8s-labs.py`.

| Days | Block | Image |
|---|---|---|
| 1-10, 11-20 | Linux, Git | `lab-linux` |
| 21-30 | Docker (daemonless; real `docker run` needs the nested-docker host fix) | `lab-docker-static` |
| 31-45 | Kubernetes (object state only) | `lab-k8s` |
| 46-55 | CI/CD | `lab-ci` |
| 56-65 | IaC (Terraform, Ansible) | `lab-iac` |
| 66-75 | Observability | `lab-obs` |
| 76-85 | Cloud | `lab-cloud` |
| 86-92, 93-100 | DevSecOps, reliability and capstone (98-100) | per day, see the bundle |

## Rules

- One section per day: a `notes` lesson with its lab nested (`[[lab]]` marker) and no per-day quiz. A "Revision &
  Test" section (recap plus one quiz) follows every 5 days.
- Sequential unlock (`enforce_sequential`) is the default. `ends_at` never blocks access, so finished content stays
  reviewable.
- Task text is original. Other repo courses are a topic map only: never copy third-party task text.
- Days 1-20 use the slim `lab-linux`, not `lab-debug`, for session density.
- CI is Gitea with a host-mode runner (GitHub Actions syntax, no nested Docker). Cloud is moto, not LocalStack (idle
  memory). Ansible and SSH days use one container (`ansible_connection=local`, loopback SSH): no multi-container runtime.
- Capstone days 98-100 are three linked `fresh` labs; artifacts pass between them by `files:` seeding from the
  previous day's reference output.

### Day authoring

- At most one `knowledge-check` block per day, at most 3 questions.
- Each task sits right after the concept it practises: a `[[lab-task:N]]` marker under that `##` heading, never a
  "Hands-on practice" block at the end. `tasks:` order follows lesson order so chained state flows.
- 3-5 tasks, each with a hidden `verification_script` that checks the state the student must create (never output the
  student can fake), `hint` levels 1-3, `hint_context` and `explanation`.
- Work in `/home/labuser/work/day-NN/`; Kubernetes namespace `day-NN`; Docker names prefixed `dNN-`. Verification reads
  only its own day's paths, namespace and names.
- No verification needs the internet or timing under 2 s. `setup_script` is safe to run twice.
- A lab using cluster-scoped Kubernetes objects, global Docker state or node/system configuration is marked `fresh`.
- `estimated_minutes` is measured, not guessed.
- Revision quizzes: 5-8 MCQ with one-sentence explanations plus one AI-graded scenario question (call once, cache);
  no question repeats a lab task.
- A day is done when `mf build` and `mf verify` pass, the harness passes (fail before, pass after, idempotent, cheat
  probes, no script leak), it is seeded, a human has completed it in the browser and `estimated_minutes` is set.
- Verification scripts must never be readable by students after a run; no cross-user environment leakage.

## Limits and open problems

- Open before launch: human browser run-through of each block, pilot cohort, each image's idle RAM, warm pool and
  egress rules (`scripts/labhost-egress.sh`).

## Not built

- Daily drip release for cohorts (a schedule gate on top of sequential unlock); deferred until a cohort is booked.
- A `lab-ci-docker` image for Docker builds inside CI (days 51-52).

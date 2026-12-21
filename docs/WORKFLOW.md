# Branching and development workflow

- `main`: immutable baseline of the imported Site until a reviewed release is approved.
- `develop`: integration branch, initially at the verified baseline.
- `refactor/modular-architecture`: first proposed refactor, reviewed against develop.
- `feature/<scope>`, `fix/<scope>`: start from current develop; one small purpose per branch.
- Review and merge into develop; then prepare a reviewed develop-to-main release PR. Production deployment is a separate explicit decision. Never force-push. Use GitHub protections if desired after owner approval.

## Commands (Node 22+ and Bash)

```sh
npm test             # generate and run pure domain and contract regressions
npm run test:scoring # focused domain tests
npm run test:contract
npm run test:sparks
npm run build        # regenerate worker and dist
npm run validate     # validate generated hosting artifact
npm run dev          # local preview
```

Use the source map and targeted tests first. Avoid opening the generated Worker, duplicating source or pasting all company records into an AI prompt. For assessment-only changes use the narrow service instead of changing application source or resubmitting every report section. Keep the existing scoring weights and ranking lock until separately authorized.

Tests run with synthetic records and tracked reference fixtures, not a live R2 bucket. Run the full suite and build before opening a PR. CI runs these commands if GitHub Actions is available; it does not deploy. Make sure to verify representative live-format records in a staging environment before release.

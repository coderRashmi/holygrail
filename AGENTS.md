# Think Tank India — repository guide

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and open only the modules relevant to the task. Do not load the generated Worker or the full research corpus unless explicitly necessary.

- Maintain the approved MACHINE, Four Cylinders, Spark Plugs, business-rank and technical rules unless the owner requests a methodology change.
- Keep scoring pure, data access in storage/services, and rendering in UI. Do not put scoring formulas into templates.
- For a MACHINE dimension, read and update just that dimension through the scoped interface; do not replace a complete report to change a single row. Preserve other sections and the locked winner/reserve selection. Do not confuse MACHINE A with Spark Plugs A1–A3.
- Never change a saved assessment, portfolio selection, repository visibility, credentials, or production deployment without explicit authorization. No confidential runtime R2 data in Git.
- Make focused changes from develop on feature/* or fix/*; do not commit directly to main. Run relevant tests and then npm test, npm run build, npm run validate. Submit a pull request for review.
- The Worker under worker/index.js and dist/ are generated. Edit src/ and the manifest, not the generated output.
- Keep comments understandable and grounded in evidence. For technical stage commentary, use the actual stage, not indicator branding.

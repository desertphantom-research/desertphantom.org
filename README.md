# Desert Phantom Research (`desertphantom.org`)

Public research portal for **Desert Phantom Research** — an independent AI research organization advancing state-of-the-art small language models and native multimodal adapters.

## Architecture

- **3D Experience (*Optical Mirage Horizon*):** Built with Vite + Three.js (`src/horizon.js`, `src/main.js`) in a *Warm Editorial Daylight* palette with free spatial exploration (`WASD`/drag/scroll) and 1-click waypoint flights across 5 kinetic monolith installations.
- **Reviewer-Ready Reader View:** 1-click **Reader View** toggle, full semantic HTML, `<noscript>` fallback, and `ResearchOrganization` JSON-LD metadata so grant and OSS program reviewers can verify the organization, leadership, ORCID iD, and contact email in seconds.
- **Centralized Content:** Edit [src/content.js](./src/content.js) to update researcher names, ORCID iD, GitHub links, and installation copy.

## Quickstart

```bash
npm install
npm run dev      # local dev server with HMR
npm run build    # production build to dist/
```

## Deployment (`desertphantom.org`)

Pushing to `main` triggers [.github/workflows/deploy.yml](./.github/workflows/deploy.yml) to build and deploy `dist/` to GitHub Pages with custom domain `desertphantom.org` (`public/CNAME`).

Configure these DNS records at your registrar (GoDaddy / Squarespace / Google Domains):

| Type | Host | Value |
| :--- | :--- | :--- |
| `A` | `@` | `185.199.108.153` |
| `A` | `@` | `185.199.109.153` |
| `A` | `@` | `185.199.110.153` |
| `A` | `@` | `185.199.111.153` |
| `CNAME` | `www` | `<your-github-username-or-org>.github.io` |

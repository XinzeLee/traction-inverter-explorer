# Publish with GitHub Pages

The explorer is a static Vite site. GitHub Actions builds it and deploys the generated `dist` folder; the local development server is not needed after publishing.

## Publish an update

A push to `main` triggers **Deploy GitHub Pages**. The workflow tests the project, builds it, and uploads only `dist/`. Check the latest run in [GitHub Actions](https://github.com/XinzeLee/traction-inverter-explorer/actions/workflows/pages.yml) and open the [published explorer](https://xinzelee.github.io/traction-inverter-explorer/).

Keep retired images, exports and old model code in the ignored `.legacy/` directory at the repository root. Vite copies everything in `public/` into the published site. When retiring a tracked file, stage its deletion and update any links to it. Check `git diff --cached --stat` before committing.

## Base path and local checks

The workflow uses the repository name as the Vite base path, so a project repository works at `/<repository>/`. A repository named `<owner>.github.io` builds at `/`. For a custom domain served at its root, set the repository Actions variable `PAGES_BASE_PATH` to `/`.

To check a project-style path locally, replace `YOUR-REPOSITORY` with the repository name:

```powershell
npm ci
npm test
npm run build -- --base=/YOUR-REPOSITORY/
npm run preview -- --base=/YOUR-REPOSITORY/
```

Open the preview URL printed by Vite, including the repository path. This is a local check, not a public deployment. The model runs in the browser and needs WebGL.

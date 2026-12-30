# Portfolio template

A built-in portfolio for someone who does not already have one. If they do, they link that repository instead and ExoKortex edits it in place. This folder is the fallback: copy it, mark it as the portfolio, and approved work from their other repositories lands here.

## What a project file holds

`exokortex.json` points at `src/content/projects/{slug}.json`. Those four fields are the ones a repository usually has, and they are the ones ExoKortex updates:

- `title` is the repository name.
- `summary` is the description on GitHub, or the first paragraph of `README.md`.
- `stack` is the main language GitHub detects and the frameworks in `package.json`. It stays empty when neither is known.
- `sourceUrl` is the repository URL.

Any other key you add stays. The engineer does not invent a picture.

`src/data/profile.json` is the person: name, role, bio, location, email, and links. When ExoKortex creates the site, it copies what your public GitHub profile shows. After that the file is yours to edit. Empty fields are not shown.

## Use it

**Fill portfolio from sources** in ExoKortex does steps 1 to 3 for you.

1. Copy this folder into its own GitHub repository.
2. Replace the sample person in `src/data/profile.json`. Delete the sample projects in `src/content/projects/`.
3. In ExoKortex, mark this repository as the portfolio.
4. Approve a connected repository. ExoKortex opens a pull request that adds or updates that one project file.
5. Merge it. Your existing CI deploys the site.

```powershell
pnpm install
pnpm dev
```

Open http://localhost:5173. `pnpm build` writes `dist/`.

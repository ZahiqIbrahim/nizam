# Nizam portfolio studio

The editor runs separately from the public site. Vite imports `portfolio/projects.json` during the Pages build. New media loads directly from Cloudinary. Existing local assets still load from `public/portfolio/marketing/`. The public site needs no connection to Render. This directory is outside the Pages artifact.

## Try the editor locally

Run `npm run admin:demo` with Node.js 24 from the repository root. Open http://127.0.0.1:3001 and use demo@example.com with the temporary password printed in that terminal. This mode reads local sample projects and saves drafts in your browser. It cannot publish. Stop it with Ctrl+C.

To run the publishing service locally, set the four settings below and `GITHUB_REPOSITORY` in the Git-ignored `admin/.env` file and run `npm run admin`. For local preview with your own login, omit GITHUB_TOKEN. The local service also accepts a salted scrypt ADMIN_PASSWORD_HASH instead of a plaintext password. Local publishing updates the configured GitHub repository. Render needs separate environment settings.

## Deploy the admin on Render Free

1. Push the site, catalog, media, admin files and `render.yaml` to `main` together. Keep GitHub Pages configured to deploy via GitHub Actions. The existing workflow uploads only `dist/`.
2. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new). Select only the Nizam repository and give it **Contents** read and write access. Use a limited expiration. The token owner must be able to push directly to `main`. The editor will not override branch protection.
3. In Render, create a **Blueprint** from this repository on `main` using [render.yaml](../render.yaml). Confirm the free web service and the repository name. Enter the following secrets when prompted.

| Render secret | Value |
| --- | --- |
| ADMIN_EMAIL | Email address for the admin account |
| ADMIN_PASSWORD | A unique random password of at least 10 characters for the single admin account |
| GITHUB_TOKEN | The repository token from step 2 |
| CLOUDINARY_URL | The Cloudinary connection URL from the API Keys page, formatted as `cloudinary://API_KEY:API_SECRET@CLOUD_NAME` |

4. Open the HTTPS address Render assigns and sign in with the admin email and password. Only the Render URL hosts this login. The service uses port `PORT` supplied by Render and exposes `/health`. No disk or database is needed.
5. To rotate any secret, update the service environment and redeploy. Never use a `VITE_` prefix, commit these secrets, or put the token in a browser. Set `GITHUB_REPOSITORY` to the correct owner/repository if using a fork.

If creating a Web Service manually, use the repository root, Node 24, build command `node --check admin/server.mjs && node --check admin/editor.js` and start command `node admin/server.mjs`. Set all four settings and `GITHUB_REPOSITORY`. The server only uses built-in Node modules. Limit automatic backend deploys to `admin/**` and `render.yaml` as in the Blueprint.

## Manage work

Choose a service, add a project and enter its name and unique URL slug. Add JPG, PNG, WebP or browser-playable MP4 files up to 20 MiB each. H.264 MP4 is recommended. The editor makes WebP photos and first-frame video posters in the browser. Videos keep their original size. Use short, compressed clips.

Each item needs a title and alternative text. The caption is optional. Reorder items to set the cover and starting frame. Reorder projects to change which one opens first. A project needs at least one item to publish. Empty services display “No projects yet.”

- **Save draft** saves all services, including pending uploads, in IndexedDB for this browser profile and origin. Use a trusted device. Anyone with access to this profile can access local drafts. Save before leaving. Clearing browser storage removes drafts.
- **Discard draft** replaces local changes for all services with the current GitHub version.
- **Publish** saves a draft, uploads new files directly to Cloudinary using [signed browser uploads](https://cloudinary.com/documentation/upload_images), then commits the catalog with verified CDN URLs on `main`. After GitHub accepts the commit, the server deletes removed or replaced Cloudinary images, videos and posters that are no longer used anywhere in the new catalog. Deleting from a draft alone does not delete live media. The previous Pages build may briefly reference removed files while the new build deploys. A Git revert does not restore deleted media. Keep original files. If cleanup fails, publish again before the Render service restarts to retry. For interrupted uploads or failures after a restart, check the Cloudinary Media Library for unused files under `nizam/`. Only upload material suitable for publication. Confirm deployment in [GitHub Actions](https://github.com/ZahiqIbrahim/nizam/actions). Pull changes before your next code push.
- If `main` changed, publishing stops to protect newer edits. Copy the pending text and keep the original media before discarding the draft and applying the edits to the latest version. A failed upload can be retried after signing back in. Check GitHub before retrying a timed-out publish.

[Render Free](https://render.com/docs/free) sleeps after 15 minutes of inactivity. The next admin visit can take a minute. Sessions expire after an hour or on restart. Sign back in using the same browser to recover a saved draft. Public visitors are unaffected.

## Verify

Run `npm run test:admin` for authentication, validation and simulated GitHub publishing tests. Run `npm run build` to check the Pages artifact. Publishing uses GitHub's [Git trees](https://docs.github.com/en/rest/git/trees) and [non-forced reference update](https://docs.github.com/en/rest/git/refs) APIs. No GitHub, Cloudinary or Render credentials are needed for tests.


# Nizam

The [portfolio admin guide](admin/README.md) covers the local demo, Render Free setup and publishing to GitHub Pages.

Run `npm ci` and `npm run dev` with Node.js 24. Run `npm run build` to generate the static site in `dist/`. Serve that folder at the domain root.

Before publishing, copy `.env.example` to `.env.local` and set `VITE_CONTACT_EMAIL` to the business inbox. Restart Vite or rebuild after changing it. The contact dialog opens the visitor's email app and includes a copy button. No mail is sent by the site itself.

The painting in `public/night.jpg` is the supplied reproduction of Vincent van Gogh’s *The Starry Night*. The WebGL component samples it into colored points, using the image itself only when WebGL is unavailable. The reference video is not shipped. Motion follows scroll position and the browser’s reduced-motion setting. Move the pointer across the dots to scatter them. They settle back into place automatically.



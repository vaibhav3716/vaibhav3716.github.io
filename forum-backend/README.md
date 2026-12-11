# Doubt box hosting

The forum frontend lives at `doubts.html` on GitHub Pages. The API is a Cloudflare Worker with a private D1 database. The frontend is configured to use the production Worker at `vaibhav-doubt-box.vaibhavyenare3716.workers.dev`. The `DB` binding points to the private production database `vaibhav-doubt-box`.

- Bind the database as `DB`. Apply the ordered migrations under `drizzle/` before the first deploy.
- Set a random secret of at least 32 characters as the Worker secret `FORUM_SECRET`. The portfolio origin defaults to `https://vaibhav3716.github.io`; the optional `PORTFOLIO_ORIGIN` Worker variable can override it for staging. Use a separate database for staging.
- Publish the Worker over HTTPS with `worker.mjs` as its entry point. The API base path is `/api/doubts`. For ChatGPT Sites packaging, use the Worker ESM output path `dist/server/index.js`, declare the `DB` binding in the Site's hosting manifest, and include the ordered migrations.
- Once the Worker responds on the portfolio origin, set the `doubt-box-api` meta value in `doubts.html` to the full API base URL. Verify that questions and replies persist across browsers before deploying this branch to GitHub Pages.

Question names and text and the submitted replies are public. Question email addresses and institutes appear only in the owner-accessible database. Do not grant public database access. The public Worker routes select only the fields that belong in the discussion. Posts and replies use an expiring browser token, server-side validation, rate limits, and idempotent submission IDs. No attachment or HTML rendering is supported.

To remove an inappropriate entry from public view, set `hidden` to `1` on its row in `forum_questions` or `forum_replies` through the authenticated D1 console. Hiding a question also hides its replies. Keep access to stored contact details limited to the site owner.

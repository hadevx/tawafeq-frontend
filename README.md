# Tawafeq frontend

React application built with Vite. It uses the Express API from `../backend`.

## Run locally

1. Start the backend and MongoDB using the instructions in `../backend/README.md`.
2. From this directory:

   ```sh
   npm install
   npm run dev
   ```

Vite serves the frontend on its local development address and proxies `/api`
requests to `http://localhost:3000`. To use another API base URL, set
`VITE_API_BASE_URL` in a local `.env` file.

Readers can repeatedly like or dislike any post without signing in. Each
reaction is counted and saved by the backend.

Readers can also open a post's comments, add a comment with an optional
nickname, and load older comments. Comments are public and anonymous.

The optional moderation panel asks for the backend's admin key at runtime and
holds it only in page memory. Moderators can remove posts and comments. Do not
put an admin key in a `VITE_` environment variable or ship it in the frontend
bundle. Anonymous posts use `x.jpeg` and named posts use the author's initial by
default; admins can set `pa.jpg` for individual posts.

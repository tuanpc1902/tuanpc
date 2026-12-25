# CV upload and traffic numbers (admin)

## How the CV is stored

The PDF is one object, `cv/current.pdf`, in the Firebase Storage bucket of the project.

- Anyone can read it (the homepage viewer and the download button need no sign-in).
- Only an admin (a user with a document in Firestore `admins/{uid}`) can write or delete it, and only a PDF of 1 byte to 5 MB. `storage.rules` enforces this; the admin screen checks the same limits first.
- The homepage still reads `CV_URL` from Firestore `constants/main` and hides the button when it is empty. "Hide the button" clears `CV_URL`; "Show" sets it again. The file stays in Storage until you delete it.
- No CV file is ever committed to git.

## One-time setup (project owner)

1. Firebase Console: Build, Storage, Get started. Pick a region. Storage on a new bucket needs the Blaze plan.
2. Environment variable in Cloudflare Pages (Production) and in `.env.local`: `VITE_FIREBASE_STORAGE_BUCKET=<project-id>.firebasestorage.app` (the bucket name shown in Storage). Redeploy.
3. Deploy the rules: `firebase deploy --only firestore:rules,storage`.
4. CORS, so the PDF viewer can fetch the file from the site:
   `gcloud storage buckets update gs://<bucket> --cors-file=storage.cors.json`
   (or `gsutil cors set storage.cors.json gs://<bucket>`). The file allows only GET and HEAD from any origin; the CV is public anyway.
5. No change to `public/_headers` is needed: its `connect-src` already allows `https:`.

## Traffic numbers

The homepage writes one small document per action to `analytics_events` (type, server time, path, and a short `metadata` such as the link clicked). Nothing about the visitor is stored: no IP address, no user agent. Before the rules in `firestore.rules` were deployed, every write was refused, so there is no history before that deploy.

# JobPilot

JobPilot helps job seekers find roles they can apply for, compare the requirements against a resume, and track applications through interviews and decisions.

## Run locally

Use Node.js 22.13 or newer with npm. The Cloud workspace was tested with Node 24.22.3.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. The default workspace loads active entry-level jobs posted in the past 30 days from [Simplify and Coder Quad](https://github.com/SimplifyJobs/New-Grad-Positions). No key is required. Preferences and activity persist in this browser.

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

Set `JOBPILOT_CHROMIUM_PATH` to use an installed Chromium executable. For end-to-end tests against an existing server, set `JOBPILOT_TEST_URL`. Run `JOBPILOT_LIVE=1 npm run test:e2e` to include the live Simplify integration check. The remaining browser checks use isolated feed responses.

## Search and match

1. Add a text-based PDF or DOCX under 5 MB. For a scanned PDF, run OCR and export a text-based copy first. Name each resume and choose the one to use for matching.
2. Download the CSV template from **Discover Jobs → Import CSV**. Provide `title`, `company`, `location`, `url`, and `posted` (YYYY-MM-DD). The template includes optional fields such as `mode`, `expires`, `salary_min`, `salary_max`, `currency`, `experience`, `industry`, `countries`, and `skills`. Separate multiple allowed countries or skills with `|` or `;`. Annual salaries use plain numbers with no symbols or separators. Eligibility accepts `Worldwide`, `Restricted`, or `Unclear`.
3. Set your country in **Settings**. Supported country codes and aliases include `NG` and `Nigeria`. Use the same country spelling in settings and the CSV for other locations.
4. Open a job to see location eligibility, matched skills, and missing terms. Compatibility is the percentage of listed or recognized skills found in your active resume. The score does not infer experience duration or seniority. The default ranking prioritizes eligible roles, then compatibility, title words in your resume and posting date. The Simplify list has no full descriptions. Open a role and paste the employer’s requirements into **Job requirements** for a skill score. Requirements are saved locally. Confirm availability at the linked employer page. Eligibility uses explicit listing statements or allowed countries. Ask the employer about unclear locations, work authorization, or sponsorship.
5. Save the job, change its tracker status, or add an interview time. The dashboard reflects current activity. Use **AI Assistant** to review, edit, and download plain-text resume and cover letter drafts. Verify the content before applying on the employer’s site.

## Optional services

Copy `.env.example` to `.env.local` and set only the values for services you intend to use.

### Job feeds

The server reads public listing metadata from `raw.githubusercontent.com` with a 15-minute cache. The app checks again every 30 minutes while visible. Failed refreshes keep existing data and show a retry action. Set `PUBLIC_JOB_FEED=off` to disable the default source. The list focuses on early-career technology positions, many in North America. A remote position alone provides no evidence of worldwide eligibility.

Set `AUTHORIZED_JOB_BOARDS` to explicitly authorized Greenhouse Job Board or Lever Postings feeds using the format in the example file. Confirm that your use fits the employer’s and provider’s terms. JobPilot refreshes configured feeds when a workspace opens and offers a manual refresh. It normalizes locations, dates, salary data where present, and recognizable skills. Successful refreshes retire postings that disappear from their source while preserving tracked entries. CSV expiration is enforced from an explicit `expires` date. Hosted Cloud use may require environment access to `boards-api.greenhouse.io` or `api.lever.co`, depending on the providers configured.

### LocalAI

Run LocalAI on a trusted machine, install a chat model, and set the server-side base URL and model name. Set `LOCALAI_API_KEY` if the instance requires it. The assistant includes only the current job and limited, contact-filtered lines from recognized resume sections in a request when you select the LocalAI option. The model returns indices into those lines. JobPilot verifies the indices and inserts only verbatim resume lines into the draft. When LocalAI is unavailable, the built-in draft generator works without a model or API key.

### Supabase

1. Create a project, apply the SQL migration in `supabase/migrations`, and enable email/password authentication.
2. Add the app origin to the Auth redirect URLs and provide the project URL and anon or publishable key from `.env.example`. Restart the dev server or rebuild if the public configuration changes.
3. Sign in from **Settings → Cloud backup**. Use the explicit backup, restore, or delete actions. Backups are per-user snapshots and replace the previous backup. Restoring replaces this browser’s workspace after confirmation. The migration restricts each row to its authenticated owner.

JobPilot discards the original file after processing and does not send resume data to Supabase until you choose to back it up. Use **Clear local data** to clear this browser on a shared device. Keep server credentials in environment settings and never use a Supabase service-role key in client variables. Keep local instances private, and apply request and resource limits at the hosting layer before a public deployment.

## Architecture and reference review

The browser reads PDF and DOCX files locally. The dev and build scripts copy the bundled PDF worker to the public directory. Next.js route handlers also support direct multipart uploads, fetch authorized job feeds, and talk to LocalAI. TypeScript and Zod handle validation, matching, and normalized job records. Zustand holds browser state. The responsive UI uses Tailwind, Shadcn-style primitives, and Lucide. Supabase is optional for authenticated snapshots. The current workflow runs in Next.js without a separate Python service.

- [AI Job Search](https://github.com/ai-job-search-dev/ai-job-search) informed the evaluate, tailor, and review sequence. JobPilot implements its own scoring, templates, and manual review.
- [Crawl4AI](https://github.com/unclecode/crawl4ai) was reviewed for structured career-page extraction. The MVP connects through the Greenhouse and Lever public APIs for authorized employers and does not need a crawler.
- [LocalAI](https://github.com/mudler/LocalAI) provides the optional OpenAI-compatible inference API.
- [Activepieces](https://github.com/activepieces/activepieces), [PraisonAI](https://github.com/MervinPraison/PraisonAI), and [Apache Airflow](https://github.com/apache/airflow) were reviewed for connector boundaries, local inference, and repeatable ingestion. The MVP uses small, repeatable adapters within the application.

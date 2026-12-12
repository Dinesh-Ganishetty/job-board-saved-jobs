# Job board starter

A small job board with fictional jobs and companies. Built with Node.js 20+ and no external packages.

## Run it

```bash
npm start
```

Open http://localhost:3000.

Run the tests:

```bash
npm test
```

## What is included

- `server.js`: HTTP server and JSON API routes.
- `lib/jobs.js`: reading and searching jobs.
- `lib/saved-jobs.js`: saved-job JSON storage operations.
- `jobs.json`: the fictional job listings.
- `saved-jobs.json`: created automatically when the first job is saved.
- `public/`: the job board page and browser script.
- `test/`: tests using Node's built-in test runner.

## Saved jobs feature

The page includes a Save button on each job and a Saved jobs section. Users can remove a saved job from that section. Saved jobs are stored as job IDs in `saved-jobs.json`, so they remain saved after a page refresh or server restart. Saving an already-saved job does not create a duplicate.

### API

- `GET /api/saved` — returns the saved job objects.
- `POST /api/saved` — accepts JSON such as `{ "jobId": "j1" }` and saves that job.
- `DELETE /api/saved/:jobId` — removes a saved job.

Unknown job IDs return a clear `404` error. Missing or invalid JSON input returns `400`.

## Implementation decision

The JSON file stores only job IDs rather than copies of full job records. This avoids duplicated job data and means the saved list always uses the current job details from `jobs.json`. The server serializes save/remove operations so simultaneous updates do not overwrite each other.

## What I would improve next

I would add user accounts so each person has a separate saved list, and add a small success message when a job is saved or removed.

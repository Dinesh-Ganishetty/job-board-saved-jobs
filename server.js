import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";
import { addSavedJob, deleteSavedJob, loadSavedJobs } from "./lib/saved-jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const DEFAULT_SAVED_JOBS_PATH = new URL("./saved-jobs.json", import.meta.url);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    const error = new Error("Request body must be valid JSON");
    error.status = 400;
    throw error;
  }
}

export function createApp({ savedJobsPath = DEFAULT_SAVED_JOBS_PATH } = {}) {
  const storagePath = typeof savedJobsPath === "string" ? resolve(savedJobsPath) : savedJobsPath;
  let writeQueue = Promise.resolve();
  const mutate = (operation) => {
    const result = writeQueue.then(operation);
    writeQueue = result.catch(() => {});
    return result;
  };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        return sendJson(res, 200, await loadSavedJobs(jobs, storagePath));
      }

      if (req.method === "POST" && url.pathname === "/api/saved") {
        const body = await readJsonBody(req);
        if (typeof body.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: "jobId is required" });
        }
        const jobs = await loadJobs();
        const job = findJob(jobs, body.jobId);
        if (!job) return sendJson(res, 404, { error: `Unknown job ID: ${body.jobId}` });
        const added = await mutate(() => addSavedJob(body.jobId, jobs, storagePath));
        return sendJson(res, added ? 201 : 200, { job, saved: true, alreadySaved: !added });
      }

      const deleteMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && deleteMatch) {
        const jobId = decodeURIComponent(deleteMatch[1]);
        const jobs = await loadJobs();
        if (!findJob(jobs, jobId)) {
          return sendJson(res, 404, { error: `Unknown job ID: ${jobId}` });
        }
        const removed = await mutate(() => deleteSavedJob(jobId, storagePath));
        if (!removed) return sendJson(res, 404, { error: "This job is not in your saved list" });
        return sendJson(res, 200, { success: true, jobId });
      }

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }

      return sendJson(res, 404, { error: "Not found" });
    } catch (error) {
      if (error.status) return sendJson(res, error.status, { error: error.message });
      console.error(error);
      return sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

async function readIds(path) {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === "string")) {
      throw new Error("Saved jobs file must contain an array of job IDs");
    }
    return [...new Set(parsed)];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeIds(path, ids) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(ids, null, 2)}\n`, "utf8");
}

export async function loadSavedJobs(jobs, path) {
  const ids = await readIds(path);
  const byId = new Map(jobs.map((job) => [job.id, job]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

export async function addSavedJob(id, jobs, path) {
  if (!jobs.some((job) => job.id === id)) {
    const error = new Error(`Unknown job ID: ${id}`);
    error.status = 404;
    throw error;
  }
  const ids = await readIds(path);
  if (ids.includes(id)) return false;
  ids.push(id);
  await writeIds(path, ids);
  return true;
}

export async function deleteSavedJob(id, path) {
  const ids = await readIds(path);
  const next = ids.filter((savedId) => savedId !== id);
  if (next.length === ids.length) return false;
  await writeIds(path, next);
  return true;
}

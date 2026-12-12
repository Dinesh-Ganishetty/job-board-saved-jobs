const jobsList = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const jobsCount = document.getElementById("jobs-count");
const savedCount = document.getElementById("saved-count");
const status = document.getElementById("status");

async function request(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

function makeJobCard(job, isSaved) {
  const item = document.createElement("li");
  item.className = "job-card";
  const copy = document.createElement("div");
  copy.className = "job-copy";
  const title = document.createElement("h3");
  title.className = "job-title";
  title.textContent = job.title;
  const company = document.createElement("p");
  company.className = "company";
  company.textContent = `${job.company} · ${job.location}`;
  const meta = document.createElement("div");
  meta.className = "meta";
  const stipend = document.createElement("span");
  stipend.className = "tag stipend";
  stipend.textContent = `₹${Number(job.stipend).toLocaleString("en-IN")} / month`;
  const type = document.createElement("span");
  type.className = "tag";
  type.textContent = "Internship";
  meta.append(stipend, type);
  copy.append(title, company, meta);

  const button = document.createElement("button");
  button.type = "button";
  button.className = isSaved ? "remove" : "";
  button.textContent = isSaved ? "Remove" : "☆ Save";
  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "";
    try {
      if (isSaved) {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
      } else {
        await request("/api/saved", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jobId: job.id }),
        });
      }
      await refresh();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  });
  item.append(copy, button);
  return item;
}

function renderList(element, jobs, emptyMessage, isSaved) {
  element.replaceChildren();
  if (!jobs.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = emptyMessage;
    element.append(empty);
    return;
  }
  for (const job of jobs) element.append(makeJobCard(job, isSaved));
}

async function refreshJobs(query = search.value) {
  const jobs = await request(`/api/jobs?q=${encodeURIComponent(query)}`);
  renderList(jobsList, jobs, "No jobs match your search. Try another keyword.", false);
  jobsCount.textContent = `${jobs.length} ${jobs.length === 1 ? "role" : "roles"}`;
}

async function refreshSaved() {
  const jobs = await request("/api/saved");
  renderList(savedList, jobs, "No saved jobs yet. Select Save on a role to keep it here.", true);
  savedCount.textContent = `${jobs.length} saved`;
}

async function refresh() {
  await Promise.all([refreshJobs(), refreshSaved()]);
}

let searchTimer;
search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    refreshJobs().catch((error) => { status.textContent = error.message; });
  }, 120);
});

refresh().catch((error) => { status.textContent = error.message; });

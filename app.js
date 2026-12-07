let API_BASE = "";
let API_KEY = "";
let TABLE_NAME = "tasks";
let tasksCache = [];

const statusEl = document.getElementById("status-message");
const taskForm = document.getElementById("task-form");
const editIdInput = document.getElementById("edit-task-id");
const titleInput = document.getElementById("task-title");
const descInput = document.getElementById("task-description");
const submitBtn = document.getElementById("task-submit");
const cancelEditBtn = document.getElementById("cancel-edit");
const formHeading = document.getElementById("form-heading");
const taskListEl = document.getElementById("task-list");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.className = isError ? "error" : "";
}

function getHeaders(extra = {}) {
  const headers = {
    apikey: API_KEY,
    "Content-Type": "application/json",
    ...extra
  };
  if (API_KEY.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${API_KEY}`;
  }
  return headers;
}

async function init() {
  try {
    const res = await fetch("config.json");
    if (!res.ok) throw new Error("Failed to load config.json");
    const config = await res.json();

    const baseUrl = (config.supabaseUrl || "").replace(/\/$/, "");
    API_KEY = config.supabasePublishableKey || config.supabaseKey || "";
    TABLE_NAME = config.tableName || "tasks";
    API_BASE = `${baseUrl}/rest/v1/${TABLE_NAME}`;

    await fetchTasks();
  } catch (err) {
    setStatus(`Initialization error: ${err.message}`, true);
  }
}

async function fetchTasks() {
  try {
    const res = await fetch(`${API_BASE}?select=*&order=id.asc`, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    tasksCache = await res.json();
    renderTasks();
  } catch (err) {
    setStatus(`Failed to load tasks: ${err.message}`, true);
  }
}

function renderTasks() {
  taskListEl.innerHTML = "";
  if (tasksCache.length === 0) {
    taskListEl.innerHTML = "<p>No tasks found.</p>";
    return;
  }

  tasksCache.forEach((task) => {
    const item = document.createElement("div");
    item.className = `task-item${task.completed ? " completed" : ""}`;
    item.setAttribute("data-id", task.id);

    item.innerHTML = `
      <div class="task-content">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <p class="task-description">${escapeHtml(task.description || "")}</p>
        <span class="task-status">${task.completed ? "Completed" : "Incomplete"}</span>
      </div>
      <div class="task-actions">
        <button type="button" class="toggle-task">${task.completed ? "Mark Incomplete" : "Mark Complete"}</button>
        <button type="button" class="edit-task">Edit</button>
        <button type="button" class="delete-task">Delete</button>
      </div>
    `;

    item.querySelector(".toggle-task").addEventListener("click", () => toggleTask(task));
    item.querySelector(".edit-task").addEventListener("click", () => startEdit(task));
    item.querySelector(".delete-task").addEventListener("click", () => deleteTask(task.id));

    taskListEl.appendChild(item);
  });
}

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const description = descInput.value.trim();
  if (!title) return;

  const editingId = editIdInput.value;

  try {
    if (editingId) {
      const existing = tasksCache.find((t) => String(t.id) === String(editingId));
      const res = await fetch(`${API_BASE}?id=eq.${editingId}`, {
        method: "PUT",
        headers: getHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          id: Number(editingId),
          title,
          description,
          completed: existing ? existing.completed : false
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("Task updated successfully.");
      resetForm();
    } else {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: getHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          title,
          description,
          completed: false
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus("Task added successfully.");
      taskForm.reset();
    }
    await fetchTasks();
  } catch (err) {
    setStatus(`Operation failed: ${err.message}`, true);
  }
});

function startEdit(task) {
  editIdInput.value = task.id;
  titleInput.value = task.title;
  descInput.value = task.description || "";
  formHeading.textContent = "Edit Task";
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.classList.remove("hidden");
}

function resetForm() {
  editIdInput.value = "";
  taskForm.reset();
  formHeading.textContent = "Add Task";
  submitBtn.textContent = "Add Task";
  cancelEditBtn.classList.add("hidden");
}

cancelEditBtn.addEventListener("click", resetForm);

async function toggleTask(task) {
  try {
    const res = await fetch(`${API_BASE}?id=eq.${task.id}`, {
      method: "PATCH",
      headers: getHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({ completed: !task.completed })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setStatus("Task status updated.");
    await fetchTasks();
  } catch (err) {
    setStatus(`Failed to update status: ${err.message}`, true);
  }
}

async function deleteTask(id) {
  try {
    const res = await fetch(`${API_BASE}?id=eq.${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setStatus("Task deleted.");
    await fetchTasks();
  } catch (err) {
    setStatus(`Failed to delete task: ${err.message}`, true);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

init();

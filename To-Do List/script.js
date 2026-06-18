/* ──────────── STATE ──────────── */
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];

// Migrate old plain-string tasks and fill missing fields
tasks = tasks.map(t =>
    typeof t === "string"
    ? { text: t, completed: false, category: "other", dueDate: "" }
    : { category: "other", dueDate: "", ...t }
);

let currentFilter = "all";
let draggedIndex  = null;
let editingIndex  = null;

// Init
applySavedTheme();
renderTasks();

/* ──────────── THEME ──────────── */
function applySavedTheme() {
    if (localStorage.getItem("theme") === "dark") {
        document.body.classList.add("dark");
    }
    updateThemeIcon();
}

function toggleTheme() {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    updateThemeIcon();
}

function updateThemeIcon() {
    const btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
}

/* ──────────── FILTER ──────────── */
function setFilter(f, btn) {
    currentFilter = f;
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    renderTasks();
}

/* ──────────── PERSIST ──────────── */
function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

/* ──────────── ADD TASK ──────────── */
function addTask() {
    const input    = document.getElementById("taskInput");
    const text     = input.value.trim();

    if (!text) { alert("Enter a task"); return; }

    const category = document.getElementById("categoryInput").value || "other";
    const dueDate  = document.getElementById("dueDateInput").value  || "";

    tasks.push({ text, completed: false, category, dueDate });
    saveTasks();

    input.value = "";
    document.getElementById("categoryInput").value = "other";
    document.getElementById("dueDateInput").value  = "";

    renderTasks();
}

/* ──────────── DELETE TASK ──────────── */
function deleteTask(index) {
    tasks.splice(index, 1);
    if (editingIndex === index) editingIndex = null;
    saveTasks();
    renderTasks();
}

/* ──────────── TOGGLE COMPLETE ──────────── */
function toggleComplete(index) {
    tasks[index].completed = !tasks[index].completed;
    saveTasks();
    renderTasks();
}

/* ──────────── EDIT TASK ──────────── */
function startEdit(index) {
    editingIndex = index;
    renderTasks();
    setTimeout(() => {
        const el = document.getElementById("edit-text-" + index);
        if (el) { el.focus(); el.select(); }
    }, 50);
}

function saveEdit(index) {
    const newText = document.getElementById("edit-text-" + index).value.trim();
    if (!newText) { alert("Task cannot be empty"); return; }

    tasks[index].text     = newText;
    tasks[index].category = document.getElementById("edit-cat-" + index).value;
    tasks[index].dueDate  = document.getElementById("edit-due-" + index).value;
    editingIndex = null;

    saveTasks();
    renderTasks();
}

function cancelEdit() {
    editingIndex = null;
    renderTasks();
}

/* ──────────── DUE DATE HELPERS ──────────── */
function getDueClass(dueDate, completed) {
    if (!dueDate || completed) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const due   = new Date(dueDate + "T00:00:00");
    const diff  = Math.round((due - today) / 86400000);
    if (diff < 0)  return "overdue";
    if (diff <= 2) return "soon";
    return "normal";
}

function formatDate(d) {
    if (!d) return "";
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
}

/* ──────────── SEARCH HIGHLIGHT ──────────── */
function highlight(text, query) {
    if (!query) return escHtml(text);
    const re = new RegExp("(" + escRe(query) + ")", "gi");
    return escHtml(text).replace(re, '<mark class="hl">$1</mark>');
}

function escHtml(s) {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function escRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* ──────────── RENDER ──────────── */
function renderTasks() {
    const query = document.getElementById("searchInput").value.trim().toLowerCase();
    const list  = document.getElementById("taskList");
    list.innerHTML = "";

    // Build filtered index list (keep real indices for mutations)
    const filtered = tasks.reduce((acc, task, realIndex) => {
        const matchesFilter =
            currentFilter === "all" ||
            (currentFilter === "active"    && !task.completed) ||
            (currentFilter === "completed" &&  task.completed) ||
            task.category === currentFilter;

        const matchesSearch = !query || task.text.toLowerCase().includes(query);

        if (matchesFilter && matchesSearch) acc.push({ task, realIndex });
        return acc;
    }, []);

    // Stats bar
    const total = tasks.length;
    const done  = tasks.filter(t => t.completed).length;
    document.getElementById("statsBar").textContent =
        `${done} of ${total} task${total !== 1 ? "s" : ""} completed`;

    if (!filtered.length) {
        list.innerHTML = `<div class="empty-msg">${
            query ? "No tasks match your search." : "No tasks here yet!"
        }</div>`;
        return;
    }

    const catMap  = { work: "Work", personal: "Personal", shopping: "Shopping", health: "Health", other: "Other" };
    const catIcon = { work: "💼",  personal: "🙂",       shopping: "🛒",      health: "❤️",   other: "🔖" };

    filtered.forEach(({ task, realIndex }) => {
        const li = document.createElement("li");
        li.className      = "task-item";
        li.dataset.index  = realIndex;
        li.dataset.cat    = task.category || "other";
        li.draggable      = true;

        const dueClass      = getDueClass(task.dueDate, task.completed);
        const dueLabelClass = dueClass === "overdue" ? "due-overdue"
                            : dueClass === "soon"    ? "due-soon"
                            :                          "due-normal";
        const duePrefix     = dueClass === "overdue" ? "⚠️ Overdue · "
                            : dueClass === "soon"    ? "⏰ Due soon · "
                            :                          "📅 ";

        if (editingIndex === realIndex) {
            // ── Edit mode ──
            li.innerHTML = `
            <div class="task-main">
                <span class="drag-handle" aria-hidden="true">⠿</span>
                <div class="task-body" style="flex:1">
                    <div class="edit-row">
                        <input type="text" id="edit-text-${realIndex}" value="${escHtml(task.text)}"
                            onkeydown="if(event.key==='Enter')saveEdit(${realIndex});if(event.key==='Escape')cancelEdit()">
                        <select id="edit-cat-${realIndex}">
                            ${["work","personal","shopping","health","other"].map(c =>
                                `<option value="${c}" ${task.category === c ? "selected" : ""}>${catIcon[c]} ${catMap[c]}</option>`
                            ).join("")}
                        </select>
                        <input type="date" id="edit-due-${realIndex}" value="${task.dueDate || ""}">
                        <button class="btn-save"   onclick="saveEdit(${realIndex})">Save</button>
                        <button class="btn-cancel" onclick="cancelEdit()">✕</button>
                    </div>
                </div>
            </div>`;
        } else {
            // ── View mode ──
            li.innerHTML = `
            <div class="task-main">
                <span class="drag-handle" aria-hidden="true">⠿</span>
                <div class="check-wrap">
                    <input type="checkbox" ${task.completed ? "checked" : ""}
                        onchange="toggleComplete(${realIndex})" title="Mark complete">
                </div>
                <div class="task-body">
                    <div class="task-text ${task.completed ? "completed" : ""}"
                         onclick="toggleComplete(${realIndex})">
                        ${highlight(task.text, query)}
                    </div>
                    <div class="task-meta">
                        <span class="cat-badge cat-${task.category || "other"}">
                            ${catIcon[task.category || "other"]} ${catMap[task.category || "other"]}
                        </span>
                        ${task.dueDate
                            ? `<span class="due-label ${dueLabelClass}">${duePrefix}${formatDate(task.dueDate)}</span>`
                            : ""}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="btn-edit"   onclick="startEdit(${realIndex})"  title="Edit task">✏️ Edit</button>
                    <button class="delete-btn" onclick="deleteTask(${realIndex})" title="Delete task">🗑️</button>
                </div>
            </div>`;
        }

        // Drag & drop listeners
        li.addEventListener("dragstart", handleDragStart);
        li.addEventListener("dragover",  handleDragOver);
        li.addEventListener("dragleave", handleDragLeave);
        li.addEventListener("drop",      handleDrop);
        li.addEventListener("dragend",   handleDragEnd);

        list.appendChild(li);
    });
}

/* ──────────── DRAG & DROP ──────────── */
function handleDragStart(e) {
    draggedIndex = Number(e.currentTarget.dataset.index);
    e.currentTarget.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", draggedIndex);
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const target = e.currentTarget;
    if (Number(target.dataset.index) !== draggedIndex) {
        target.classList.add("drag-over");
    }
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove("drag-over");
}

function handleDrop(e) {
    e.preventDefault();
    const targetIndex = Number(e.currentTarget.dataset.index);
    e.currentTarget.classList.remove("drag-over");
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const [moved] = tasks.splice(draggedIndex, 1);
    tasks.splice(targetIndex, 0, moved);

    saveTasks();
    renderTasks();
}

function handleDragEnd(e) {
    e.currentTarget.classList.remove("dragging");
    document.querySelectorAll("#taskList li").forEach(li => li.classList.remove("drag-over"));
    draggedIndex = null;
}
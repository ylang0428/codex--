<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";

type Priority = "high" | "medium" | "low";
type Filter = "all" | "today" | "upcoming" | "completed";

type Task = {
  id: string;
  title: string;
  note: string;
  due: string;
  priority: Priority;
  completed: boolean;
  createdAt: number;
};

const STORAGE_KEY = "qingdan-tasks-v1";

const seedTasks: Task[] = [
  {
    id: "welcome-1",
    title: "整理今天的工作重点",
    note: "先完成最重要的一件事",
    due: localDateKey(),
    priority: "high",
    completed: false,
    createdAt: Date.now(),
  },
  {
    id: "welcome-2",
    title: "回复项目邮件",
    note: "",
    due: localDateKey(),
    priority: "medium",
    completed: true,
    createdAt: Date.now() - 1,
  },
];

const priorityText: Record<Priority, string> = {
  high: "高优先级",
  medium: "中优先级",
  low: "低优先级",
};

const navigation: Array<[Filter, string, string]> = [
  ["all", "收件箱", "▣"],
  ["today", "今天", "●"],
  ["upcoming", "即将到来", "◷"],
  ["completed", "已完成", "✓"],
];

const tasks = ref<Task[]>([]);
const ready = ref(false);
const filter = ref<Filter>("all");
const search = ref("");
const quickTitle = ref("");
const editing = ref<Task | null>(null);
const showForm = ref(false);
const modalTitleInput = ref<HTMLInputElement | null>(null);

const formTitle = ref("");
const formNote = ref("");
const formDue = ref(localDateKey());
const formPriority = ref<Priority>("medium");

function localDateKey(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function formatDue(due: string) {
  if (!due) return "无截止日期";
  const today = localDateKey();
  const tomorrow = localDateKey(new Date(Date.now() + 86_400_000));
  if (due === today) return "今天";
  if (due === tomorrow) return "明天";
  return new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric" }).format(
    new Date(`${due}T12:00:00`),
  );
}

function isTask(value: unknown): value is Task {
  if (!value || typeof value !== "object") return false;
  const task = value as Partial<Task>;
  return (
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    typeof task.note === "string" &&
    typeof task.due === "string" &&
    (task.priority === "high" || task.priority === "medium" || task.priority === "low") &&
    typeof task.completed === "boolean" &&
    typeof task.createdAt === "number"
  );
}

function readStoredTasks(): Task[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return seedTasks;
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.every(isTask) ? parsed : seedTasks;
  } catch {
    return seedTasks;
  }
}

onMounted(() => {
  tasks.value = readStoredTasks();
  ready.value = true;
});

watch(
  tasks,
  (value) => {
    if (ready.value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  },
  { deep: true },
);

const counts = computed<Record<Filter, number>>(() => {
  const today = localDateKey();
  return {
    all: tasks.value.filter((task) => !task.completed).length,
    today: tasks.value.filter((task) => !task.completed && task.due === today).length,
    upcoming: tasks.value.filter(
      (task) => !task.completed && Boolean(task.due) && task.due > today,
    ).length,
    completed: tasks.value.filter((task) => task.completed).length,
  };
});

const visibleTasks = computed(() => {
  const today = localDateKey();
  const term = search.value.trim().toLowerCase();
  return tasks.value
    .filter((task) => {
      if (filter.value === "all" && task.completed) return false;
      if (filter.value === "today" && (task.completed || task.due !== today)) return false;
      if (
        filter.value === "upcoming" &&
        (task.completed || !task.due || task.due <= today)
      ) return false;
      if (filter.value === "completed" && !task.completed) return false;
      return !term || `${task.title} ${task.note}`.toLowerCase().includes(term);
    })
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        a.due.localeCompare(b.due) ||
        b.createdAt - a.createdAt,
    );
});

const completionPercentage = computed(() =>
  tasks.value.length ? Math.round((counts.value.completed / tasks.value.length) * 100) : 0,
);

const dateLabel = new Intl.DateTimeFormat("zh-CN", {
  month: "long",
  day: "numeric",
  weekday: "long",
}).format(new Date());

const heading = computed(() => {
  if (filter.value === "today") return "今天";
  if (filter.value === "upcoming") return "即将到来";
  if (filter.value === "completed") return "已完成";
  return "我的任务";
});

function addQuickTask() {
  const title = quickTitle.value.trim();
  if (!title) return;
  tasks.value.unshift({
    id: crypto.randomUUID(),
    title,
    note: "",
    due: localDateKey(),
    priority: "medium",
    completed: false,
    createdAt: Date.now(),
  });
  quickTitle.value = "";
}

async function openTask(task: Task | null) {
  editing.value = task;
  formTitle.value = task?.title ?? "";
  formNote.value = task?.note ?? "";
  formDue.value = task?.due ?? localDateKey();
  formPriority.value = task?.priority ?? "medium";
  showForm.value = true;
  await nextTick();
  modalTitleInput.value?.focus();
}

function closeTaskForm() {
  showForm.value = false;
  editing.value = null;
}

function saveTask() {
  const title = formTitle.value.trim();
  if (!title) return;
  const task: Task = {
    id: editing.value?.id ?? crypto.randomUUID(),
    title,
    note: formNote.value.trim(),
    due: formDue.value,
    priority: formPriority.value,
    completed: editing.value?.completed ?? false,
    createdAt: editing.value?.createdAt ?? Date.now(),
  };
  const index = tasks.value.findIndex((item) => item.id === task.id);
  if (index >= 0) tasks.value[index] = task;
  else tasks.value.unshift(task);
  closeTaskForm();
}

function toggleTask(task: Task) {
  task.completed = !task.completed;
}

function deleteTask(id: string) {
  tasks.value = tasks.value.filter((task) => task.id !== id);
}

function clearCompleted() {
  tasks.value = tasks.value.filter((task) => !task.completed);
}

function onModalBackdrop(event: MouseEvent) {
  if (event.target === event.currentTarget) closeTaskForm();
}
</script>

<template>
  <main class="app-shell">
    <aside class="sidebar">
      <div class="brand"><span class="brand-mark">✓</span><span>清单</span></div>
      <button class="new-task-button" type="button" @click="openTask(null)">
        <span>＋</span> 新建任务
      </button>

      <nav class="nav-list" aria-label="任务筛选">
        <button
          v-for="[key, label, icon] in navigation"
          :key="key"
          type="button"
          :class="['nav-item', { active: filter === key }]"
          @click="filter = key"
        >
          <span class="nav-icon">{{ icon }}</span><span>{{ label }}</span><b>{{ counts[key] }}</b>
        </button>
      </nav>

      <div class="sidebar-note">
        <span>小提示</span>
        <p>每天只抓住三件最重要的事，进展会比想象中更快。</p>
      </div>
    </aside>

    <section class="workspace">
      <header class="topbar">
        <label class="search-box">
          <span>⌕</span>
          <input v-model="search" placeholder="搜索任务…" aria-label="搜索任务" />
          <kbd>⌘ K</kbd>
        </label>
        <div class="avatar" title="本地个人清单">我</div>
      </header>

      <div class="content">
        <div class="hero-row">
          <div>
            <p class="eyebrow">{{ dateLabel }}</p>
            <h1>{{ heading }}</h1>
            <p class="subtitle">
              {{ counts.all ? `还有 ${counts.all} 项任务待完成，专注当下，一件一件来。` : "所有任务都完成了，做得漂亮。" }}
            </p>
          </div>
          <div class="progress-ring" :style="{ '--progress': `${completionPercentage}%` }">
            <span>{{ completionPercentage }}%</span>
            <small>已完成</small>
          </div>
        </div>

        <form class="quick-add" @submit.prevent="addQuickTask">
          <span class="quick-plus">＋</span>
          <input v-model="quickTitle" placeholder="添加一个新任务，按 Enter 保存" aria-label="快速添加任务" />
          <button type="submit" :disabled="!quickTitle.trim()">添加</button>
        </form>

        <div class="list-header">
          <span>{{ visibleTasks.length }} 项任务</span>
          <button v-if="filter === 'completed' && counts.completed > 0" type="button" @click="clearCompleted">
            清除已完成
          </button>
        </div>

        <div class="task-list" aria-live="polite">
          <div v-if="!ready" class="empty-state"><span>···</span><p>正在读取清单</p></div>
          <div v-else-if="visibleTasks.length === 0" class="empty-state">
            <span>✓</span>
            <h2>{{ search ? "没有匹配的任务" : "这里已经清空了" }}</h2>
            <p>{{ search ? "换个关键词试试看。" : "去喝杯水，或者添加下一件要做的事。" }}</p>
          </div>
          <template v-else>
            <article
              v-for="task in visibleTasks"
              :key="task.id"
              :class="['task-card', { completed: task.completed }]"
            >
              <button
                class="check-button"
                type="button"
                :aria-label="task.completed ? `将“${task.title}”标为未完成` : `完成“${task.title}”`"
                @click="toggleTask(task)"
              >{{ task.completed ? "✓" : "" }}</button>
              <button class="task-main" type="button" @click="openTask(task)">
                <strong>{{ task.title }}</strong>
                <span class="task-meta">
                  <i :class="['priority-dot', task.priority]" />{{ priorityText[task.priority] }}<em>·</em>
                  <span>{{ formatDue(task.due) }}</span>
                  <template v-if="task.note"><em>·</em><span>{{ task.note }}</span></template>
                </span>
              </button>
              <button class="delete-button" type="button" :aria-label="`删除“${task.title}”`" @click="deleteTask(task.id)">×</button>
            </article>
          </template>
        </div>
      </div>
    </section>

    <div v-if="showForm" class="modal-backdrop" @mousedown="onModalBackdrop" @keydown.esc="closeTaskForm">
      <form class="task-modal" @submit.prevent="saveTask">
        <div class="modal-header">
          <div><p>{{ editing ? "编辑任务" : "新任务" }}</p><h2>{{ editing ? "更新任务详情" : "记录要做的事" }}</h2></div>
          <button type="button" aria-label="关闭" @click="closeTaskForm">×</button>
        </div>
        <label>任务名称<input ref="modalTitleInput" v-model="formTitle" placeholder="例如：完成项目周报" /></label>
        <label>备注<textarea v-model="formNote" placeholder="补充一些细节（可选）" rows="3" /></label>
        <div class="form-row">
          <label>截止日期<input v-model="formDue" type="date" /></label>
          <label>优先级<select v-model="formPriority"><option value="high">高优先级</option><option value="medium">中优先级</option><option value="low">低优先级</option></select></label>
        </div>
        <div class="modal-actions">
          <button type="button" class="cancel" @click="closeTaskForm">取消</button>
          <button type="submit" class="save" :disabled="!formTitle.trim()">{{ editing ? "保存修改" : "添加任务" }}</button>
        </div>
      </form>
    </div>
  </main>
</template>

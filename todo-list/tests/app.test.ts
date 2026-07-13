// @vitest-environment happy-dom
import { readFile } from "node:fs/promises";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App.vue";
import worker from "../worker/index";

const root = process.cwd();
const storageKey = "qingdan-tasks-v1";

function today() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function dayAfterToday() {
  const date = new Date(Date.now() + 86_400_000);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

beforeEach(() => localStorage.clear());
afterEach(() => document.body.replaceChildren());

describe("task list behavior", () => {
  it("loads the seed list and falls back when stored data is invalid", async () => {
    localStorage.setItem(storageKey, "not-json");
    const wrapper = mount(App);
    await flushPromises();

    expect(wrapper.text()).toContain("整理今天的工作重点");
    await wrapper.findAll(".nav-item")[3].trigger("click");
    expect(wrapper.text()).toContain("回复项目邮件");
    expect(JSON.parse(localStorage.getItem(storageKey) ?? "[]")).toHaveLength(2);
  });

  it("reads the existing storage schema and supports all filters and search", async () => {
    localStorage.setItem(storageKey, JSON.stringify([
      { id: "today", title: "今天任务", note: "关键字甲", due: today(), priority: "high", completed: false, createdAt: 1 },
      { id: "future", title: "未来任务", note: "关键字乙", due: dayAfterToday(), priority: "low", completed: false, createdAt: 2 },
      { id: "done", title: "完成任务", note: "", due: today(), priority: "medium", completed: true, createdAt: 3 },
    ]));
    const wrapper = mount(App);
    await flushPromises();
    const nav = wrapper.findAll(".nav-item");

    expect(wrapper.findAll(".task-card")).toHaveLength(2);
    await nav[1].trigger("click");
    expect(wrapper.text()).toContain("今天任务");
    expect(wrapper.text()).not.toContain("未来任务");
    await nav[2].trigger("click");
    expect(wrapper.text()).toContain("未来任务");
    await nav[3].trigger("click");
    expect(wrapper.text()).toContain("完成任务");
    await nav[0].trigger("click");
    await wrapper.find(".search-box input").setValue("关键字乙");
    expect(wrapper.findAll(".task-card")).toHaveLength(1);
    expect(wrapper.text()).toContain("未来任务");
  });

  it("adds, completes, edits, deletes, and clears tasks while persisting changes", async () => {
    localStorage.setItem(storageKey, "[]");
    const wrapper = mount(App);
    await flushPromises();

    await wrapper.find(".quick-add input").setValue("新建任务");
    await wrapper.find(".quick-add").trigger("submit");
    expect(wrapper.text()).toContain("新建任务");
    expect(JSON.parse(localStorage.getItem(storageKey) ?? "[]")[0].title).toBe("新建任务");

    await wrapper.find(".task-main").trigger("click");
    await wrapper.find(".task-modal input").setValue("已编辑任务");
    await wrapper.find(".task-modal").trigger("submit");
    expect(wrapper.text()).toContain("已编辑任务");

    await wrapper.find(".check-button").trigger("click");
    expect(wrapper.findAll(".task-card")).toHaveLength(0);
    await wrapper.findAll(".nav-item")[3].trigger("click");
    expect(wrapper.text()).toContain("已编辑任务");
    await wrapper.find(".list-header button").trigger("click");
    expect(JSON.parse(localStorage.getItem(storageKey) ?? "[]")).toHaveLength(0);

    await wrapper.find(".new-task-button").trigger("click");
    await wrapper.find(".task-modal input").setValue("待删除任务");
    await wrapper.find(".task-modal").trigger("submit");
    await wrapper.findAll(".nav-item")[0].trigger("click");
    await wrapper.find(".delete-button").trigger("click");
    expect(JSON.parse(localStorage.getItem(storageKey) ?? "[]")).toHaveLength(0);
  });
});

describe("build contract", () => {
  it("ships Vue metadata, responsive styles, and no React runtime", async () => {
    const [html, styles, packageText] = await Promise.all([
      readFile(`${root}/index.html`, "utf8"),
      readFile(`${root}/src/styles.css`, "utf8"),
      readFile(`${root}/package.json`, "utf8"),
    ]);
    const packageJson = JSON.parse(packageText);

    expect(html).toContain('<html lang="zh-CN">');
    expect(html).toContain("清单 · 简单专注的 Todo List");
    expect(html).toContain('property="og:image"');
    expect(styles).toContain("@media (max-width: 760px)");
    expect(packageJson.dependencies.vue).toBeTruthy();
    expect(packageText).not.toMatch(/"(?:react|react-dom|next|vinext)"/);
  });

  it("forwards requests through the static asset worker", async () => {
    const request = new Request("https://example.test/tasks");
    let forwarded: Request | undefined;
    const response = await worker.fetch(request, {
      ASSETS: { fetch: async (value) => { forwarded = value; return new Response("app"); } },
    });

    expect(forwarded).toBe(request);
    expect(await response.text()).toBe("app");
  });
});

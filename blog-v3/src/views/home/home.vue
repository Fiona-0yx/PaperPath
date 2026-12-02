<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from "vue";
import { categoryArticles, currentRecommendationArticles } from "@/utils/recommended-papers";
import { groveCategories } from "../../../../复杂前端/lun-path/shared/grove-categories.js";
import { currentProfileInput, loadCurrentProfile } from "../../../../复杂前端/lun-path/src/current-profile.js";
import { profileInput } from "../../../../复杂前端/lun-path/src/profile-input.js";
import { generateOneLineProfile } from "@/utils/one-line-profile";
import HomeHeader from "@/components/PageHeader/home-header.vue";
import HomeArticleList from "@/components/HomeArticle/home-article-list.vue";

defineOptions({ name: "Home" });

function journalState() {
  try {
    const saved = JSON.parse(localStorage.getItem("lunjing-intake-v1"));
    return { started: Boolean(saved?.started), submitted: Boolean(saved?.submitted) };
  } catch {
    return { started: false, submitted: false };
  }
}

function openedPaperCount() {
  try {
    const events = JSON.parse(localStorage.getItem("lunjing-journal-v1"))?.events;
    if (!Array.isArray(events)) return 0;
    return new Set(events.filter(event => event?.type === "open_paper" && event.paperId)
      .map(event => event.paperId)).size;
  } catch {
    return 0;
  }
}

const currentProfile = ref(null);
const activeCategory = ref(null);
const recommendations = computed(() => currentRecommendationArticles(currentProfile.value?.recommendations || []));
const paperCards = computed(() => activeCategory.value ? categoryArticles(activeCategory.value.id) : recommendations.value);
const refreshing = ref(false);
const refreshStatus = ref("");
let refreshTimer;
let refreshVersion = 0;
let lastInputs;
let pendingInputs;
let homeActive = false;
const selected = ref(sessionStorage.getItem("lun-path-selected") || "");
const journal = ref(journalState());
const openedPapers = ref(openedPaperCount());
const paperArea = ref(null);
const paperHeading = ref(null);
const personalCenter = ref(null);
const personalCenterEntered = ref(false);
const sceneRoute = ref("home");
let personalCenterObserver;

// 一句话画像：大模型优先、规则兜底；点击可修改（展示层）
const oneLine = ref("");
const oneLineDraft = ref("");
const editingOneLine = ref(false);
async function loadOneLine() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem("lunjing-intake-v1")); } catch { saved = null; }
  if (!saved?.submitted?.answers) { oneLine.value = ""; return; }
  try {
    const profile = await profileInput(saved.submitted.answers, "./lun-path/shared/journal-questions.json");
    oneLine.value = await generateOneLineProfile({ self_report: profile });
  } catch {
    oneLine.value = "";
  }
}
function startOneLineEdit() { oneLineDraft.value = oneLine.value; editingOneLine.value = true; }
function commitOneLine() { const t = oneLineDraft.value.trim(); if (t) oneLine.value = t; editingOneLine.value = false; }

async function refreshProfile(manual = false) {
  const input = currentProfileInput();
  const signature = JSON.stringify(input);
  if (!manual && (signature === pendingInputs || (signature === lastInputs && !refreshing.value))) return;
  const version = ++refreshVersion;
  pendingInputs = signature;
  refreshing.value = true;
  refreshStatus.value = "";
  try {
    const updated = await loadCurrentProfile(input);
    if (version !== refreshVersion) return;
    currentProfile.value = updated;
    lastInputs = signature;
    if (manual) {
      refreshStatus.value = "目前画像和论文推荐已更新。";
    }
  } catch {
    if (version === refreshVersion) refreshStatus.value = "暂时无法更新目前画像和论文推荐，请重试。";
  } finally {
    if (version === refreshVersion) {
      refreshing.value = false;
      pendingInputs = undefined;
    }
  }
}

function scheduleProfileRefresh() {
  if (!homeActive) return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => refreshProfile(), 200);
}

async function restoreCards() {
  homeActive = true;
  selected.value = sessionStorage.getItem("lun-path-selected") || "";
  journal.value = journalState();
  openedPapers.value = openedPaperCount();
  loadOneLine();
  await refreshProfile();
  const returning = sessionStorage.getItem("return-to-recommended-paper");
  if (returning) {
    sessionStorage.removeItem("return-to-recommended-paper");
    focusPaper(returning);
  }
}

async function focusPaper(id) {
  if (!paperCards.value.some(paper => paper.id === id)) return;
  selected.value = id;
  sessionStorage.setItem("lun-path-selected", id);
  await nextTick();
  const card = paperArea.value?.querySelector('[data-paper="' + CSS.escape(id) + '"]');
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block: "center",
  });
}

function receivePaper(event) {
  const scene = document.querySelector('iframe[name="blog-home-grove"]');
  if (event.origin !== location.origin || event.source !== scene?.contentWindow) return;
  if (event.data?.type === "scene-route") {
    sceneRoute.value = event.data.name;
    return;
  }
  if (event.data?.type === "category-papers") {
    const category = groveCategories.find(item => item.id === event.data.category);
    if (!category) return;
    activeCategory.value = category;
    selected.value = "";
    nextTick(() => {
      paperHeading.value?.focus({ preventScroll: true });
      scrollToSection(paperHeading.value);
    });
    return;
  }
  if (event.data?.type === "show-recommendations") {
    journal.value = journalState();
    activeCategory.value = null;
    nextTick(() => scrollToSection(paperArea.value?.closest(".paper-home")));
    scheduleProfileRefresh();
  }
}

function scrollToSection(target) {
  target?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block: "start",
  });
}

function updateJournal(event) {
  if (event.key === "lunjing-intake-v1") { journal.value = journalState(); loadOneLine(); }
  if (event.key === "lunjing-journal-v1") openedPapers.value = openedPaperCount();
  if (event.key === null || event.key === "lunjing-intake-v1" || event.key === "lunjing-journal-v1" ||
      event.key?.startsWith("lunjing.activity.")) scheduleProfileRefresh();
}

function showScene() {
  window.scrollTo({ top: 0 });
}

function resetDemo() {
  if (!window.confirm("确认清空所有本地学习记录并重新开始演示？")) return;
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("lunjing") || k === "lun-path-selected")) keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
    sessionStorage.removeItem("lun-path-selected");
    sessionStorage.removeItem("return-to-recommended-paper");
  } catch {}
  location.reload();
}

onMounted(() => {
  window.addEventListener("message", receivePaper);
  window.addEventListener("storage", updateJournal);
  window.addEventListener("learning-recorded", scheduleProfileRefresh);
  loadOneLine();
  if (typeof IntersectionObserver === "function" && personalCenter.value) {
    personalCenterObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      personalCenterEntered.value = true;
      personalCenterObserver.disconnect();
    });
    personalCenterObserver.observe(personalCenter.value);
  }
});
onBeforeUnmount(() => {
  window.removeEventListener("message", receivePaper);
  window.removeEventListener("storage", updateJournal);
  window.removeEventListener("learning-recorded", scheduleProfileRefresh);
  clearTimeout(refreshTimer);
  refreshVersion++;
  personalCenterObserver?.disconnect();
});
onActivated(restoreCards);
onDeactivated(() => {
  homeActive = false;
  clearTimeout(refreshTimer);
});
</script>

<template>
  <HomeHeader :class="{ 'profile-home': sceneRoute === 'profile' }" />
  <main v-show="sceneRoute !== 'profile' && sceneRoute !== 'paper-search'" class="paper-home">
    <section class="paper-current-profile" aria-labelledby="current-profile-title" :aria-busy="refreshing">
      <header class="paper-current-heading">
        <h2 id="current-profile-title">目前画像</h2>
        <button
          type="button"
          class="paper-profile-refresh"
          aria-label="刷新目前画像和论文推荐"
          title="刷新目前画像和论文推荐"
          :disabled="refreshing || !journal.submitted"
          @click="refreshProfile(true)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 11a8 8 0 1 0-2.1 6.4M20 5v6h-6" />
          </svg>
        </button>
      </header>
      <p v-if="!journal.submitted">
        <a href="./lun-path/index.html#/journal" target="blog-home-grove" @click="showScene">建立初始画像</a>
      </p>
      <template v-else-if="currentProfile">
        <dl v-if="currentProfile.activity" class="paper-profile-fields paper-profile-activity">
          <div><dt>有学习记录的论文</dt><dd>{{ currentProfile.activity.paperCount }} 篇</dd></div>
          <div v-if="currentProfile.activity.focus.length"><dt>近期阅读方向</dt><dd>{{ currentProfile.activity.focus.join("、") }}</dd></div>
          <div v-if="currentProfile.activity.mastered.length"><dt>已掌握概念</dt><dd>{{ currentProfile.activity.mastered.join("、") }}</dd></div>
          <div v-if="currentProfile.activity.gaps.length"><dt>待巩固概念</dt><dd>{{ currentProfile.activity.gaps.join("、") }}</dd></div>
          <div v-if="currentProfile.activity.unsure.length"><dt>理解待确认</dt><dd>{{ currentProfile.activity.unsure.join("、") }}</dd></div>
          <div v-if="currentProfile.activity.latestReview">
            <dt>最近读后回顾 · {{ currentProfile.activity.latestReview.title }}</dt>
            <dd>{{ currentProfile.activity.latestReview.text }}</dd>
          </div>
        </dl>
        <component :is="currentProfile.activity ? 'details' : 'div'" class="paper-profile-baseline">
          <summary v-if="currentProfile.activity">初始画像</summary>
          <div class="paper-profile-baseline-actions">
            <p v-if="!currentProfile.activity" class="paper-profile-note">开始阅读后，画像会随学习记录更新。</p>
            <a class="paper-profile-edit" href="./lun-path/index.html#/journal" target="blog-home-grove" @click="showScene">
              修改初始画像
            </a>
          </div>
          <dl class="paper-profile-fields">
            <div v-for="field in currentProfile.fields" :key="field.id">
              <dt>{{ field.label }}</dt><dd :title="field.basis">{{ field.value }}</dd>
            </div>
          </dl>
        </component>
      </template>
      <p v-if="refreshing || refreshStatus" class="paper-profile-note" role="status">
        {{ refreshing ? "正在更新目前画像和论文推荐…" : refreshStatus }}
      </p>
    </section>
    <header ref="paperHeading" class="paper-home-heading" tabindex="-1">
      <h2 id="paper-recommendation-title">{{ activeCategory ? activeCategory.title.zh + " · 站内论文" : "推荐论文" }}</h2>
      <button v-if="activeCategory" type="button" class="paper-show-recommendations" @click="activeCategory = null">返回推荐</button>
    </header>
    <div class="paper-home-grid">
      <aside ref="personalCenter" class="paper-home-center" :class="{ 'paper-home-center-entered': personalCenterEntered }" aria-labelledby="paper-home-center-title">
        <div class="paper-home-cover"></div>
        <div class="paper-home-center-content">
          <div class="paper-home-identity">
            <img :src="'./lun-path/favicon.svg'" alt="" width="60" height="60" />
            <h3 id="paper-home-center-title">论径读者</h3>
          </div>
          <p v-if="editingOneLine" class="paper-home-oneline">
            <input v-model="oneLineDraft" @blur="commitOneLine" @keyup.enter="commitOneLine" />
          </p>
          <p v-else-if="oneLine" class="paper-home-oneline" @click="startOneLineEdit">{{ oneLine }}</p>
          <a v-else class="paper-home-oneline paper-home-oneline-empty" href="./lun-path/index.html#/journal" target="blog-home-grove" @click="showScene">还没有画像，去建立 →</a>
          <dl class="paper-home-center-stats">
            <div><dt>打开过的论文</dt><dd>{{ openedPapers }}</dd></div>
            <div><dt>推荐论文</dt><dd>{{ recommendations.length }}</dd></div>
          </dl>
          <nav class="paper-home-tools" aria-label="个人中心入口">
            <a class="paper-home-start" href="./lun-path/index.html#/profile" target="blog-home-grove" @click="showScene">我的画像</a>
            <a href="./lun-path/index.html#/recommendations/search" target="blog-home-grove" @click="showScene">检索论文</a>
          </nav>
          <button type="button" class="paper-home-reset" @click="resetDemo">重置演示</button>
        </div>
      </aside>
      <section ref="paperArea" class="paper-home-list" aria-labelledby="paper-recommendation-title">
        <HomeArticleList v-if="paperCards.length" :article-list="paperCards" paper-mode :selected="selected" @select-paper="focusPaper" />
        <div v-else class="paper-home-empty">
          <p v-if="activeCategory">这个方向暂时没有站内论文。</p>
          <p v-else-if="journal.submitted">{{ refreshing ? "正在准备论文推荐…" : "暂时没有推荐，可点击上方刷新。" }}</p>
          <template v-else>
            <p>提交初始画像后，这里会显示适合你的论文。</p>
            <a href="./lun-path/index.html#/journal" target="blog-home-grove" @click="showScene">
              {{ journal.started ? "继续手账" : "开始手账" }} <span aria-hidden="true">→</span>
            </a>
          </template>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
:global(html:has(.profile-home)),
:global(body:has(.profile-home)) {
  margin: 0;
  overflow: hidden;
}
.paper-home {
  --recommend-background: #f6f4ed;
  --recommend-paper: #fff;
  --recommend-border: #e6e6e6;
  --recommend-ink: #333333;
  --recommend-muted: #666666;
  --recommend-accent: #444444;
  --recommend-hover: #f4f4f4;
  --recommend-action-text: #fff;
  --recommend-action-hover: #222222;
  --recommend-cover: #eeeeee;
  --recommend-center-shadow-hover: 0 6px 18px rgb(0 0 0 / 10%);
  box-sizing: border-box;
  min-height: 20rem;
  padding: clamp(2rem, 5vw, 4rem) max(clamp(1rem, 4vw, 4rem), calc((100% - 86rem) / 2));
  background: var(--recommend-background);
  color: var(--recommend-ink);
}
:global(html.dark .paper-home) {
  --recommend-background: var(--lun-dark-page);
  --recommend-paper: var(--lun-dark-panel);
  --recommend-border: var(--lun-dark-line);
  --recommend-ink: var(--lun-dark-text);
  --recommend-muted: var(--lun-dark-muted);
  --recommend-accent: var(--lun-dark-accent);
  --recommend-hover: var(--lun-dark-raised);
  --recommend-action-text: var(--lun-dark-action-text);
  --recommend-action-hover: #c2d9be;
  --recommend-cover: var(--lun-dark-raised);
  --recommend-center-shadow-hover: 0 6px 18px rgb(0 0 0 / 34%);
}
.paper-home-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: .75rem;
  scroll-margin-top: 1rem;
  padding-bottom: .85rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--recommend-border);
}
.paper-home-heading h2 { margin: 0; font-size: clamp(1.5rem, 3vw, 2rem); }
.paper-show-recommendations {
  flex: none;
  padding: .4rem .7rem;
  border: 1px solid var(--recommend-border);
  border-radius: .45rem;
  color: var(--recommend-accent);
  background: var(--recommend-paper);
}
.paper-show-recommendations:hover { background: var(--recommend-hover); }
.paper-current-profile {
  margin-bottom: clamp(1.4rem, 3vw, 2.4rem);
  padding: clamp(1rem, 2.6vw, 1.8rem);
  border-radius: .7rem;
  border: 1px solid var(--recommend-border);
  background: var(--recommend-paper);
  box-shadow: 0 2px 8px rgb(53 59 45 / 6%);
}
.paper-current-heading { display: flex; align-items: center; justify-content: space-between; gap: .8rem; }
.paper-current-heading h2 { font-size: clamp(1.45rem, 3vw, 1.85rem); }
.paper-profile-refresh {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--recommend-border);
  border-radius: 50%;
  color: var(--recommend-accent);
  background: var(--recommend-hover);
  cursor: pointer;
}
.paper-profile-refresh svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.paper-profile-refresh:disabled { opacity: .55; cursor: default; }
.paper-profile-refresh:focus-visible { outline: 2px solid var(--recommend-accent); outline-offset: 3px; }
@media (prefers-reduced-motion: no-preference) {
  .paper-profile-refresh svg { transition: transform .25s ease; }
  .paper-profile-refresh:hover:not(:disabled) svg { transform: rotate(40deg); }
  .paper-current-profile[aria-busy="true"] .paper-profile-refresh svg { animation: rotate-profile-refresh .85s linear infinite; }
}
@keyframes rotate-profile-refresh { to { transform: rotate(360deg); } }
.paper-profile-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
  gap: .6rem;
  margin: .85rem 0 0;
}
.paper-profile-fields > div { padding: .65rem .85rem; border-radius: .5rem; background: var(--recommend-hover); overflow-wrap: anywhere; }
.paper-profile-fields dt, .paper-profile-note { color: var(--recommend-muted); font-size: .875rem; }
.paper-profile-fields dd { margin: .2rem 0 0; font-weight: 550; }
.paper-profile-note, .paper-profile-baseline, .paper-current-heading + p { margin-top: .75rem; }
.paper-profile-baseline summary { width: fit-content; cursor: pointer; }
.paper-profile-baseline-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .5rem 1rem;
  margin-top: .5rem;
}
.paper-profile-baseline-actions .paper-profile-note { margin: 0; }
.paper-profile-edit {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  margin-inline-start: auto;
  padding: .35rem .75rem;
  border: 1px solid var(--recommend-border);
  border-radius: .45rem;
  color: var(--recommend-accent);
  background: var(--recommend-paper);
  text-decoration: none;
}
.paper-profile-edit:hover { background: var(--recommend-hover); }
.paper-profile-edit:focus-visible { outline: 2px solid var(--recommend-accent); outline-offset: 3px; }
.paper-current-heading + p a { color: var(--recommend-accent); text-decoration: underline; }
.paper-home-grid {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(14rem, 1fr);
  grid-template-areas: "list tools";
  align-items: start;
  gap: clamp(.85rem, 2vw, 1.4rem);
}
.paper-home-list { grid-area: list; min-width: 0; }
.paper-home-center, .paper-home-empty {
  border-radius: .7rem;
  border: 1px solid var(--recommend-border);
  background: var(--recommend-paper);
  box-shadow: 0 2px 8px rgb(53 59 45 / 6%);
}
.paper-home-center {
  grid-area: tools;
  position: sticky;
  top: 1rem;
  overflow: hidden;
}
.paper-home-center:focus-within { box-shadow: var(--recommend-center-shadow-hover); }
@media (hover: hover) {
  .paper-home-center:hover { box-shadow: var(--recommend-center-shadow-hover); }
}
@media (prefers-reduced-motion: no-preference) {
  .paper-home-center { transition: box-shadow .3s ease-in-out; }
  .paper-home-center-entered { animation: paper-home-center-enter .32s ease-out both; }
  @keyframes paper-home-center-enter {
    from { opacity: 0; transform: translateY(14px); }
    to { opacity: 1; transform: none; }
  }
}
.paper-home-cover {
  display: block;
  width: 100%;
  height: clamp(8.5rem, 13vw, 11.75rem);
  background: linear-gradient(135deg, #3f5c47, #7d956b);
}
.paper-home-center-content { padding: clamp(1rem, 2.5vw, 1.4rem); }
.paper-home-center-content, .paper-home-empty { padding: clamp(1rem, 2.5vw, 1.4rem); }
.paper-home-identity {
  display: flex;
  align-items: center;
  gap: .7rem;
  margin-top: -2.65rem;
}
.paper-home-identity img {
  flex: none;
  width: 60px;
  height: 60px;
  border: 3px solid var(--recommend-paper);
  border-radius: 50%;
  background: var(--recommend-paper);
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .paper-home-identity img { transition: transform 1s ease-in-out; }
  .paper-home-identity img:hover { transform: rotate(360deg); }
}
.paper-home-identity h3 { margin: 0; font-size: 1.125rem; font-weight: 650; }
.paper-home-oneline {
  margin: .8rem 0 1rem;
  min-height: 2.6em;
  line-height: 1.5;
  color: var(--recommend-muted);
  font-size: .9rem;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.paper-home-oneline input {
  box-sizing: border-box;
  width: 100%;
  padding: .4rem .5rem;
  border: 1px solid var(--recommend-border);
  border-radius: .4rem;
  font: inherit;
  color: var(--recommend-ink);
  background: transparent;
}
.paper-home-oneline-empty { color: var(--recommend-accent); text-decoration: none; }
.paper-home-oneline-empty:hover { text-decoration: underline; }
.paper-home-center-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0 0 1rem;
  padding: .75rem 0;
  border-block: 1px solid var(--recommend-border);
  text-align: center;
}
.paper-home-center-stats div + div { border-inline-start: 1px solid var(--recommend-border); }
.paper-home-center-stats dt { color: var(--recommend-muted); font-size: .8rem; }
.paper-home-center-stats dd { margin: .15rem 0 0; font-size: 1.2rem; font-weight: 650; }
.paper-home-tools {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .5rem;
}
.paper-home-tools a {
  display: block;
  padding: .6rem .25rem;
  border: 1px solid var(--recommend-border);
  border-radius: .4rem;
  color: var(--recommend-accent);
  font-size: .875rem;
  text-align: center;
  text-decoration: none;
}
.paper-home-tools a:not(.paper-home-start):hover { background: var(--recommend-hover); }
.paper-home-tools .paper-home-start {
  grid-column: 1 / -1;
  background: var(--recommend-accent);
  border-color: var(--recommend-accent);
  color: var(--recommend-action-text);
}
.paper-home-tools .paper-home-start:is(:hover, :focus-visible) { background: var(--recommend-action-hover); }
@media (prefers-reduced-motion: no-preference) {
  .paper-home-tools .paper-home-start {
    position: relative;
    isolation: isolate;
    overflow: hidden;
  }
  .paper-home-tools .paper-home-start:is(:hover, :focus-visible) { background: var(--recommend-accent); }
  .paper-home-tools .paper-home-start::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--recommend-action-hover);
    transform: scaleX(0);
    transform-origin: left center;
    transition: transform .4s ease-out;
  }
  .paper-home-tools .paper-home-start:is(:hover, :focus-visible)::before {
    transform: scaleX(1);
    transition-timing-function: cubic-bezier(.45, 1.5, .47, .75);
  }
}
.paper-home-reset { display: block; width: 100%; margin-top: .6rem; padding: .5rem; border: 0; background: transparent; color: var(--recommend-muted); font-size: .8rem; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.paper-home-reset:hover { color: var(--recommend-accent); }
.paper-home-empty h3 { margin: 0 0 .5rem; font-size: 1.125rem; }
.paper-home-empty p { margin: 0 0 .8rem; color: var(--recommend-muted); line-height: 1.55; }
.paper-home-empty a { color: var(--recommend-accent); font-weight: 600; text-underline-offset: .2em; }
.paper-home :is(a, button, textarea, input):focus-visible { outline: 2px solid var(--recommend-accent); outline-offset: 3px; }
@media (max-width: 760px) {
  .paper-home-grid { grid-template-columns: minmax(0, 1fr); grid-template-areas: "tools" "list"; }
  .paper-home-center { position: static; }
  .paper-home-cover { height: clamp(5.25rem, 22vw, 7rem); }
}
</style>

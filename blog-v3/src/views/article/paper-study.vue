<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { api, generatePretest, readLocal, recordLearningEvent, writeLocal } from '../../../../复杂前端/lun-path/src/reader-api.js';
import { profileInput } from '../../../../复杂前端/lun-path/src/profile-input.js';
import { generateOneLineProfile, ruleBasedOneLine } from '@/utils/one-line-profile';
import PaperReading from './paper-reading.vue';
const props = defineProps({ paper:Object, paragraph:String });
const material=ref(null), plan=ref(null), test=ref(null), profile=ref(null);
const busy=ref(''), error=ref(''), reading=ref(false);
const generating=ref(false);
const progress=ref(0);
const phase=ref('preparing'), attempt=ref(1);
const phaseLabel=computed(()=>{
  if (phase.value==='complete') return '读前题已准备好';
  if (phase.value==='validating') return '正在校验题目…';
  if (phase.value==='generating') return attempt.value>1 ? '正在重新生成读前题…' : '正在根据论文和画像生成读前题…';
  return '正在准备出题材料…';
});
const estimatedLimit=94;
let modelRequest;
let progressTimer;
const key='lunjing.blog-study.'+props.paper.id;
const state=readLocal(key,{});
const choices=ref(state.choices || {});
const save=()=>writeLocal(key,{...state,choices:choices.value});
watch(choices,save,{deep:true});
async function run(label, action) {
  if (busy.value) return;
  busy.value=label; error.value='';
  try { await action(); } catch(e) { error.value=e.message; } finally { busy.value=''; }
}
async function prepare(){
  material.value=await api('materials/'+encodeURIComponent(props.paper.id));
  const version=material.value.version || 'v1';
  if(state.version && state.version!==version){
    delete state.planId; delete state.testId; delete state.reading; choices.value={};
  }
  state.version=version;
  if (state.planId) {
    try { plan.value=await api('plans/'+state.planId); }
    catch(e){ if(e.status!==404) throw e; delete state.planId; delete state.testId; delete state.reading; choices.value={}; save(); }
  }
  if (!plan.value) {
    const answers=readLocal('lunjing-intake-v1',{})?.submitted?.answers || {};
    const profile=await profileInput(answers,'./lun-path/shared/journal-questions.json');
    plan.value=await api('plans','POST',{paperId:props.paper.id,contentVersion:material.value.version || 'v1',input:{profile}});
    state.planId=plan.value.planId; save();
  }
  if(state.testId){
    try {
      test.value=await api('pretests/'+state.testId);
      profile.value=await api('pretests/'+state.testId+'/paper-profile');
      reading.value=Boolean(state.reading);
    } catch(e) {
      if(e.status===404){delete state.testId;delete state.reading;choices.value={};test.value=null;save();}
      else if(e.status!==409) throw e;
    }
  }
}
async function generate(mode) {
  const payload={planId:state.planId,revision:plan.value.revision,mode};
  const apply = result => {
    test.value=result;
    state.testId=test.value.test_id; choices.value={}; profile.value=test.value.paper_profile; save();
    if(mode==='skip')record('finish_test',{testId:state.testId,status:'skipped'});
  };
  if (mode!=='quick') {
    cancelGeneration();
    return run(mode==='skip'?'正在整理本篇画像…':'正在载入样题…',async()=>apply(await api('pretests','POST',payload)));
  }
  if (modelRequest || busy.value) return;
  const request=new AbortController();
  modelRequest=request; generating.value=true; error.value='';
  startProgress();
  try {
    const result=await generatePretest({...payload,...(material.value.excerpt?{count:1}:{})},request.signal,updateStage);
    if(modelRequest!==request) return;
    clearInterval(progressTimer);
    phase.value='complete';
    progress.value=100;
    await new Promise(resolve=>setTimeout(resolve,250));
    if(modelRequest===request)apply(result);
  } catch(e) {
    if(modelRequest===request) {
      error.value=e.message==='模型服务尚未配置完成'
        ? '请在服务端的 论径后端/llm.local.json 填写完整接口地址、模型名和 API 密钥，然后重试。'
        : e.message;
    }
  } finally {
    if(modelRequest===request){modelRequest=null;generating.value=false;clearInterval(progressTimer);}
  }
}
function updateStage(event) {
  phase.value=event.stage;
  attempt.value=event.attempt || 1;
}
function startProgress(){
  clearInterval(progressTimer);
  progress.value=0;
  updateStage({stage:'preparing'});
  const started=performance.now();
  progressTimer=setInterval(()=>{
    progress.value=Math.min(estimatedLimit,(performance.now()-started)/500);
    if(progress.value===estimatedLimit) clearInterval(progressTimer);
  }, 100);
}
function cancelGeneration(){
  modelRequest?.abort();
  modelRequest=null;
  generating.value=false;
  clearInterval(progressTimer);
  progress.value=0;
}
onBeforeUnmount(cancelGeneration);
function grade(skip){
  run('正在整理本篇画像…',async()=>{
    const report=await api('pretests/'+state.testId+'/grade','POST',skip?{skip:true}:{answers:choices.value});
    profile.value=report.paper_profile; save();
    record('finish_test',{
      testId:state.testId, status:profile.value.completion_status,
      concepts:profile.value.concept_evidence?.map(({concept,status})=>({concept,status})),
    });
  });
}
function record(type, detail={}) {
  return recordLearningEvent(type,{paperId:props.paper.id,categoryId:props.paper.category,
    version:material.value?.version||'v1',title:props.paper.article_title,...detail});
}
function enter(){reading.value=true;state.reading=true;save();}
function retake(){
  reading.value=false;
  profile.value=null;
  test.value=null;
  choices.value={};
  delete state.testId;
  delete state.reading;
  save();
}
function resolveSection(evidence) {
  if (!evidence) return null;
  const norm = (s) => String(s || '').replace(/\s+/g, '');
  const target = norm(evidence);
  if (!target || !material.value?.sections) return null;
  const exact = material.value.sections.find((x) => norm(x.heading) === target);
  if (exact) return exact;
  return material.value.sections.find((x) => norm(x.heading).includes(target) || target.includes(norm(x.heading))) || null;
}
const selfReport = computed(() => profile.value?.self_report || {});
const adjustments = computed(() => {
  const list = [];
  const evidence = Array.isArray(profile.value?.concept_evidence) ? profile.value.concept_evidence : [];
  const gaps = evidence.filter(e => e.status === 'gap');
  const unsure = evidence.filter(e => e.status === 'unsure');
  const mastered = evidence.filter(e => e.status === 'mastered');
  for (const e of gaps) {
    const where = resolveSection(e.selection_evidence);
    list.push({ cause: `因为「${e.concept}」待补`, action: where ? `进入「${where.heading}」前先补讲这个概念` : '会先补讲再继续' });
  }
  for (const e of unsure) {
    const where = resolveSection(e.selection_evidence);
    list.push({ cause: `因为「${e.concept}」待确认`, action: where ? `到「${where.heading}」时先给一句提示` : '涉及它时先给提示' });
  }
  if (mastered.length) list.push({ cause: `因为「${mastered.map(e => e.concept).join('、')}」已掌握`, action: '相关讲解一带而过' });
  const sr = selfReport.value;
  if (sr.english_comfort === '逐句翻译') list.push({ cause: '因为你标了「英文吃力」', action: '先给中文要点' });
  else if (sr.english_comfort === '查词可读') list.push({ cause: '因为你标了「可查词读英文」', action: '给查词级中文辅助' });
  const stuck = Array.isArray(sr.stuck_points) ? sr.stuck_points : [];
  if (stuck.includes('公式')) list.push({ cause: '因为你标了「公式困难」', action: '遇到公式先讲符号再给推导' });
  if (stuck.includes('生词')) list.push({ cause: '因为你标了「生词困难」', action: '遇到生词先给中文' });
  if (stuck.includes('结构')) list.push({ cause: '因为你标了「结构困难」', action: '先讲清这一节在全文里的作用' });
  const depth = sr.default_depth || profile.value?.reading_plan?.depth;
  if (depth === '能讲清楚') list.push({ cause: '因为你的目标是「能讲清楚」', action: '问 AI 最后给一句可复述的总结' });
  else if (depth === '能复现') list.push({ cause: '因为你的目标是「能复现」', action: '问 AI 给实现步骤' });
  else if (depth === '看懂大意') list.push({ cause: '因为你的目标是「看懂大意」', action: '问 AI 只给核心要点' });
  return list;
});
// 一句话画像（大模型优先，规则兜底）
const oneLine=ref('');
watch(profile, async (p) => { if (p) oneLine.value = await generateOneLineProfile(p); });
const oneLineEditing=ref(false), oneLineDraft=ref('');
function startOneLineEdit(){ oneLineDraft.value=oneLine.value; oneLineEditing.value=true; }
function commitOneLine(){ const text=oneLineDraft.value.trim(); if (text) oneLine.value=text; oneLineEditing.value=false; }
// 标签卡：分组 + 悬停依据 + 编辑/删除/新增（均为展示层覆盖，不改动画像数据结构）
const GROUP_DEFS = [
  { key:'mastered', title:'已掌握', fg:'#2f6a45', bg:'#e4f1e8' },
  { key:'gap', title:'待补', fg:'#8a4b16', bg:'#f8e7d2' },
  { key:'interest', title:'兴趣', fg:'#2c5a8f', bg:'#e6eef7' },
  { key:'difficulty', title:'困难', fg:'#8a4638', bg:'#f7e6e1' },
  { key:'preference', title:'读法偏好', fg:'#555b59', bg:'#eceeec' },
];
function baseTags() {
  const tags = [];
  const evidence = Array.isArray(profile.value?.concept_evidence) ? profile.value.concept_evidence : [];
  for (const e of evidence) {
    if (e.status === 'mastered') tags.push({ id:'c-'+e.question_id, group:'mastered', label:e.concept, basis:'来自读前测试' });
    else if (e.status === 'gap') tags.push({ id:'c-'+e.question_id, group:'gap', label:e.concept, basis:'来自读前测试' });
    else tags.push({ id:'c-'+e.question_id, group:'gap', label:e.concept+'（待确认）', basis:'来自读前测试' });
  }
  const sr = selfReport.value;
  (Array.isArray(sr.interests) ? sr.interests : []).forEach((v,i)=>tags.push({ id:'i-'+i, group:'interest', label:v, basis:'来自你的读前问卷' }));
  if (sr.primary_purpose) tags.push({ id:'p-purpose', group:'interest', label:sr.primary_purpose, basis:'来自你的读前问卷' });
  (Array.isArray(sr.stuck_points) ? sr.stuck_points : []).forEach((v,i)=>tags.push({ id:'d-'+i, group:'difficulty', label:v, basis:'来自你的读前问卷' }));
  (Array.isArray(sr.formula_help) ? sr.formula_help : []).forEach((v,i)=>tags.push({ id:'f-'+i, group:'difficulty', label:'公式：'+v, basis:'来自你的读前问卷' }));
  if (sr.english_comfort) tags.push({ id:'pref-english', group:'preference', label:sr.english_comfort, basis:'来自你的读前问卷' });
  if (sr.detail_level) tags.push({ id:'pref-detail', group:'preference', label:'详细度：'+sr.detail_level, basis:'来自你的读前问卷' });
  if (sr.stuck_preference) tags.push({ id:'pref-stuck', group:'preference', label:'卡住时：'+sr.stuck_preference, basis:'来自你的读前问卷' });
  if (sr.reading_habit) tags.push({ id:'pref-habit', group:'preference', label:sr.reading_habit, basis:'来自你的读前问卷' });
  if (sr.deadline) tags.push({ id:'pref-deadline', group:'preference', label:'时间：'+sr.deadline, basis:'来自你的读前问卷' });
  const depth = sr.default_depth || profile.value?.reading_plan?.depth;
  if (depth) tags.push({ id:'pref-depth', group:'preference', label:'目标：'+depth, basis:'来自你的读前问卷' });
  return tags;
}
const hiddenTags=ref({}), extraTags=ref({}), tagEdits=ref({});
const tagGroups = computed(() => {
  const groups = GROUP_DEFS.map(g => ({ ...g, tags: [] }));
  const map = Object.fromEntries(groups.map(g => [g.key, g]));
  for (const t of baseTags()) {
    if (hiddenTags.value[t.id]) continue;
    map[t.group]?.tags.push({ ...t, label: tagEdits.value[t.id] ?? t.label });
  }
  for (const [group, list] of Object.entries(extraTags.value))
    for (const t of list) map[group]?.tags.push(t);
  return groups.filter(g => g.tags.length);
});
const portraitStats = computed(() => {
  const ev = Array.isArray(profile.value?.concept_evidence) ? profile.value.concept_evidence : [];
  return [
    { key:'mastered', label:'已掌握', value:ev.filter(e=>e.status==='mastered').length, target:'mastered' },
    { key:'gap', label:'待补', value:ev.filter(e=>e.status==='gap').length, target:'gap' },
    { key:'unsure', label:'待确认', value:ev.filter(e=>e.status==='unsure').length, target:'gap' },
  ];
});
const conceptEmpty = computed(() => portraitStats.value.every(s => s.value === 0));
function scrollToGroup(group){ document.querySelector('[data-tag-group="'+group+'"]')?.scrollIntoView({ behavior:'smooth', block:'center' }); }
function handleTagJump(sourceId) {
  reading.value = false;
  nextTick(() => document.querySelector('[data-tag-id="'+sourceId+'"]')?.scrollIntoView({ behavior:'smooth', block:'center' }));
}
function removeTag(group, id) {
  if (id.startsWith('x-')) extraTags.value[group] = (extraTags.value[group] || []).filter(t => t.id !== id);
  else hiddenTags.value[id] = true;
}
const editingId=ref(''), editingText=ref('');
function startEdit(t){ editingId.value=t.id; editingText.value=t.label; }
function commitEdit(){
  const text=editingText.value.trim();
  if (text && editingId.value) {
    if (editingId.value.startsWith('x-')) for (const list of Object.values(extraTags.value)) { const t=list.find(x=>x.id===editingId.value); if (t) t.label=text; }
    else tagEdits.value[editingId.value]=text;
  }
  editingId.value='';
}
const addingGroup=ref(''), newTagText=ref('');
function startAdd(group){ addingGroup.value=group; newTagText.value=''; }
function commitAdd(){
  const text=newTagText.value.trim();
  if (text && addingGroup.value) {
    const group=addingGroup.value;
    extraTags.value[group]=[...(extraTags.value[group]||[]), { id:'x-'+crypto.randomUUID(), group, label:text, basis:'系统推测 · 待确认' }];
  }
  addingGroup.value=''; newTagText.value='';
}
// 阅读行为统计（默认折叠，全空时给一行提示）
const behaviorOpen=ref(false);
const behaviorLabels = { open_paper:'打开论文', view_section:'阅读章节', ask_ai:'问 AI', highlight:'划线', bookmark:'收藏', view_source:'回看原文', finish_review:'读后回顾' };
const behaviorStats = computed(() => {
  const events = (readLocal('lunjing-journal-v1',{})?.events || []).filter(e => e.paperId === props.paper.id);
  const counts = {};
  for (const e of events) if (behaviorLabels[e.type]) counts[behaviorLabels[e.type]] = (counts[behaviorLabels[e.type]] || 0) + 1;
  return counts;
});
onMounted(()=>run('正在准备本篇读前方案…',prepare));
</script>
<template>
  <paper-reading v-if="reading && profile" :material="material" :profile="profile"
    :paragraph="paragraph" :review-type="plan.plan.post_reading_test?.type" :record="record" :retake="retake" :jump-tag="handleTagJump" />
  <div v-else-if="profile" class="portrait-page">
    <!-- 名片卡 -->
    <section class="portrait-card">
      <div class="portrait-card-body">
        <h2 class="portrait-title">我读这篇的画像</h2>
        <p v-if="oneLineEditing" class="portrait-oneline">
          <input v-model="oneLineDraft" @blur="commitOneLine" @keyup.enter="commitOneLine" />
        </p>
        <p v-else class="portrait-oneline" @click="startOneLineEdit">{{ oneLine || ruleBasedOneLine(profile) }}</p>
        <div class="portrait-stats">
          <button v-for="s in portraitStats" :key="s.key" type="button" @click="scrollToGroup(s.target)">
            <b>{{ s.value }}</b><span>{{ s.label }}</span>
          </button>
        </div>
        <button class="portrait-primary" type="button" @click="enter">进入论文阅读 →</button>
        <div class="portrait-secondary">
          <button type="button" @click="retake">重新测试</button>
          <a href="./lun-path/index.html#/profile/initial">修改画像</a>
        </div>
      </div>
    </section>

    <!-- 标签卡 -->
    <section class="portrait-tags">
      <h3>本篇画像标签</h3>
      <p v-if="conceptEmpty" class="portrait-note">你跳过了读前测试，概念掌握情况待确认；下面的标签来自你的读前问卷。</p>
      <section v-for="g in tagGroups" :key="g.key" class="tag-group" :data-tag-group="g.key">
        <h4><i class="tag-group-dot" :style="{ background: g.fg }"></i>{{ g.title }}</h4>
        <div class="tag-list">
          <span v-for="t in g.tags" :key="t.id" class="tag" :data-tag-id="t.id" :style="{ color: g.fg, background: g.bg }">
            <input v-if="editingId===t.id" v-model="editingText" @blur="commitEdit" @keyup.enter="commitEdit" />
            <template v-else>
              <span class="tag-label" @click="startEdit(t)">{{ t.label }}</span>
              <span class="tag-basis">{{ t.basis }}</span>
              <button type="button" class="tag-remove" aria-label="删除标签" @click="removeTag(g.key, t.id)">×</button>
            </template>
          </span>
          <span v-if="addingGroup===g.key" class="tag tag-add-input"><input v-model="newTagText" @blur="commitAdd" @keyup.enter="commitAdd" placeholder="新标签" /></span>
          <button type="button" class="tag-add" @click="startAdd(g.key)">＋</button>
        </div>
      </section>
    </section>

    <!-- 这一篇我会这样帮你 -->
    <section v-if="adjustments.length" class="portrait-help">
      <h3>这一篇我会这样帮你</h3>
      <ul class="help-list">
        <li v-for="a in adjustments" :key="a.cause">
          <span class="help-cause">{{ a.cause }}</span>
          <span class="help-arrow">→</span>
          <span class="help-action">{{ a.action }}</span>
        </li>
      </ul>
    </section>

    <!-- 阅读行为统计 -->
    <section class="portrait-behavior">
      <button type="button" class="behavior-toggle" @click="behaviorOpen = !behaviorOpen">
        阅读行为统计 <span>{{ behaviorOpen ? '收起' : '展开' }}</span>
      </button>
      <template v-if="behaviorOpen">
        <p v-if="!Object.keys(behaviorStats).length" class="behavior-empty">读 3 页后，我会根据你的右键和笔记行为更新画像。</p>
        <dl v-else class="behavior-grid">
          <div v-for="(v,k) in behaviorStats" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></div>
        </dl>
      </template>
    </section>
  </div>
  <el-card v-else class="md-preview intake-test" shadow="never">
    <h2>读前测试</h2>
    <p role="status">{{busy || error}}</p>
    <div v-if="generating" class="generation-progress">
      <div class="generation-phase-row">
        <span role="status">{{ phaseLabel }}</span>
        <b aria-hidden="true">{{ Math.floor(progress) }}%</b>
      </div>
      <div
        class="progress-track"
        role="progressbar"
        aria-label="读前测试预计生成进度"
        :aria-valuenow="Math.floor(progress)"
      >
        <div class="progress-fill" :class="{ 'is-complete': phase==='complete' }" :style="{ width: progress + '%' }"></div>
      </div>
      <p v-if="phase!=='complete'" class="generation-hint">
        {{ progress===estimatedLimit ? '仍在等待生成结果，请稍候。' : '百分比为预计进度。' }}
      </p>
    </div>
    <form v-if="test" @submit.prevent="grade(false)">
      <fieldset v-for="(q,i) in test.questions" :key="q.id"><legend>{{i+1}}. {{q.stem}}</legend>
        <label v-for="(v,k) in q.options" :key="k"><input type="radio" required :name="q.id" :value="k" v-model="choices[q.id]"> {{v}}</label>
      </fieldset>
      <button :disabled="!!busy">提交并生成本篇画像</button>
      <button v-if="test.skippable" type="button" :disabled="!!busy" @click="grade(true)">跳过本次测试</button>
    </form>
    <template v-else-if="plan">
      <section class="pretest-brief">
        <h3>摘要</h3>
        <p class="brief-summary">{{ paper.article_description }}</p>
        <h3>目录</h3>
        <ol class="brief-toc">
          <li v-for="s in material.sections" :key="s.id">{{ s.heading }}</li>
        </ol>
      </section>
      <p class="brief-hint">出题将使用本篇{{material.excerpt?'原文摘录':'材料'}}和手账中确认的画像。每题可选"不确定"。</p>
      <button :disabled="!!busy || generating" @click="generate('quick')">生成个性化读前测试</button>
      <button v-if="plan.plan.pre_reading_test.skippable" :disabled="!!busy" @click="generate('skip')">跳过本次测试</button>
    </template>
    <button v-else-if="error" @click="run('正在重试…',prepare)">重新连接</button>
  </el-card>
</template>
<style scoped>
.intake-test {
  max-width: 860px;
  margin: 0 auto;
  border-radius: 10px;
  border-color: var(--paper-line);
  background: var(--paper-card);
  color: var(--paper-text);
  box-shadow: 0 3px 14px #18251d0a;
  font-size: 17px;
}
.intake-test :deep(.el-card__body) { padding: clamp(20px, 3vw, 42px); }
.intake-test h2 { font-size: 26px; font-weight: 700; border-bottom: 1px solid var(--paper-line); padding-bottom: 16px; }
.intake-test p, .intake-test li { line-height: 1.9; margin: 12px 0; }
.intake-test p:empty { display: none; }
.intake-test [role="status"] { color: var(--paper-muted); }
.intake-test fieldset { border: 1px solid var(--paper-line); border-radius: 8px; padding: 12px; margin: 16px 0; }
.intake-test legend { padding: 0 4px; font-weight: 700; font-size: 16px; }
.intake-test label { display: block; padding: 8px; border-radius: 5px; cursor: pointer; font-weight: 500; }
.intake-test label:has(input:checked) { background: color-mix(in srgb, var(--paper-card), #b5b5b5 17%); }
.intake-test input { accent-color: #444444; }
.intake-test button { padding: 10px 16px; border: 1px solid var(--paper-line); border-radius: 6px; margin: 8px 8px 0 0; font-size: 15px; font-weight: 600; }
.intake-test button:first-of-type { background: #444444; color: white; border-color: #444444; }
.intake-test button:disabled { opacity: .55; }
.pretest-brief h3 { margin: 20px 0 6px; font-size: 16px; font-weight: 700; color: var(--paper-text); }
.pretest-brief h3:first-child { margin-top: 0; }
.brief-summary {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--paper-muted);
}
.brief-toc { margin: 0; padding-left: 1.5em; }
.brief-toc li { margin: 4px 0; line-height: 1.7; }
.brief-hint { margin: 18px 0 0; color: var(--paper-muted); font-size: 15px; }
.generation-progress { display: grid; gap: 10px; margin: 18px 0; }
.generation-phase-row { display: flex; justify-content: space-between; align-items: baseline; font-weight: 600; }
.generation-phase-row b { font-variant-numeric: tabular-nums; color: #345641; }
.progress-track { height: 8px; border-radius: 6px; background: color-mix(in srgb, var(--paper-card), #b5b5b5 18%); overflow: hidden; }
.progress-fill { height: 100%; border-radius: 6px; background: linear-gradient(90deg, #3f5c47, #7d956b); transition: width 100ms linear; }
.progress-fill.is-complete { transition-duration: 220ms; }
@media (prefers-reduced-motion: reduce) {
  .progress-fill, .progress-fill.is-complete { transition: none; }
}
.generation-hint { margin: 0; color: var(--paper-muted); font-size: 14px; }

/* 画像页：博客名片卡风格 */
.portrait-page { display: grid; gap: 14px; max-width: 920px; margin: 0 auto; color: var(--paper-text); }
.portrait-card, .portrait-tags, .portrait-help, .portrait-behavior {
  border: 1px solid var(--paper-line);
  border-radius: 10px;
  background: var(--paper-card);
  box-shadow: 0 2px 8px #18251d0a;
  transition: box-shadow .3s ease, transform .3s ease;
}
.portrait-card:hover, .portrait-tags:hover, .portrait-help:hover, .portrait-behavior:hover { box-shadow: 0 10px 28px #18251d12; }
.portrait-card-body { padding: 1.4rem; }
.portrait-title { margin: 0 0 .6rem; font-size: 1.3rem; font-weight: 700; text-align: center; }
.portrait-oneline { margin: .8rem 0 0; min-height: 2.6em; line-height: 1.5; color: var(--paper-muted); cursor: pointer; overflow-wrap: anywhere; }
.portrait-oneline input { width: 100%; padding: .4rem .5rem; border: 1px solid var(--paper-line); border-radius: .4rem; font: inherit; color: var(--paper-text); background: #fff; }
.portrait-stats { display: flex; border-block: 1px solid var(--paper-line); padding: .8rem 0; margin: .8rem 0; }
.portrait-stats button { flex: 1; display: grid; gap: .1rem; background: transparent; border: 0; cursor: pointer; font: inherit; }
.portrait-stats button + button { border-left: 1px solid var(--paper-line); }
.portrait-stats b { font-size: 1.35rem; font-weight: 700; }
.portrait-stats span { color: var(--paper-muted); font-size: .85rem; }
.portrait-primary { width: 100%; padding: .7rem; border: 0; border-radius: 8px; background: #345641; color: #fff; font-size: 1rem; font-weight: 600; cursor: pointer; }
.portrait-primary:hover { background: #28473a; }
.portrait-secondary { display: flex; justify-content: center; gap: 1rem; margin-top: .7rem; }
.portrait-secondary button, .portrait-secondary a { background: transparent; border: 0; color: var(--paper-accent); font-size: .9rem; text-decoration: none; cursor: pointer; }
.portrait-secondary a { text-decoration: underline; text-underline-offset: 3px; }
.portrait-tags, .portrait-help, .portrait-behavior { padding: 1.2rem 1.4rem; }
.portrait-tags h3, .portrait-help h3, .portrait-behavior .behavior-toggle { margin: 0 0 .9rem; font-size: 1.05rem; font-weight: 700; }
.portrait-note { margin: 0 0 .9rem; color: var(--paper-muted); font-size: .9rem; }
.tag-group { margin-bottom: 1rem; }
.tag-group:last-child { margin-bottom: 0; }
.tag-group h4 { display: flex; align-items: center; gap: .45rem; margin: 0 0 .5rem; font-size: .95rem; font-weight: 700; }
.tag-group-dot { width: .6em; height: .6em; border-radius: 50%; flex: none; }
.tag-list { display: flex; flex-wrap: wrap; gap: .45rem; }
.tag { display: inline-flex; align-items: center; gap: .4rem; padding: .3rem .6rem; border-radius: .45rem; font-size: .92rem; line-height: 1.4; }
.tag-label { cursor: pointer; }
.tag-basis { display: none; font-size: .78rem; opacity: .85; }
.tag:hover .tag-basis { display: inline; }
.tag-remove { border: 0; background: transparent; cursor: pointer; opacity: .5; font-size: 1rem; line-height: 1; padding: 0 0 0 .1rem; color: inherit; }
.tag-remove:hover { opacity: 1; }
.tag input { width: 6.5em; border: 1px solid var(--paper-line); border-radius: .3rem; padding: .15rem .3rem; font: inherit; background: #fff; color: #26342d; }
.tag-add { border: 1px dashed var(--paper-line); background: transparent; border-radius: .45rem; padding: .3rem .7rem; cursor: pointer; color: var(--paper-muted); font-size: .92rem; }
.tag-add:hover { border-color: var(--paper-accent); color: var(--paper-accent); }
.help-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
.help-list li { display: flex; flex-wrap: wrap; gap: .2rem .6rem; align-items: baseline; }
.help-cause { color: var(--paper-muted); }
.help-arrow { color: var(--paper-accent); }
.help-action { font-weight: 600; }
.behavior-toggle { display: flex; justify-content: space-between; align-items: baseline; width: 100%; border: 0; background: transparent; padding: 0; font: inherit; color: var(--paper-text); cursor: pointer; }
.behavior-toggle span { font-weight: 400; font-size: .85rem; color: var(--paper-muted); }
.behavior-empty { color: var(--paper-muted); margin: .8rem 0 0; }
.behavior-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); gap: .5rem; margin: .8rem 0 0; }
.behavior-grid div { padding: .5rem; border: 1px solid var(--paper-line); border-radius: .5rem; text-align: center; }
.behavior-grid dt { color: var(--paper-muted); font-size: .8rem; }
.behavior-grid dd { margin: .2rem 0 0; font-size: 1.1rem; font-weight: 700; }
@media (max-width: 768px) {
  .portrait-card-body, .portrait-tags, .portrait-help, .portrait-behavior { padding-left: 1rem; padding-right: 1rem; }
}
</style>

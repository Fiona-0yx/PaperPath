// 读前画像 → 补讲讲法参数。纯规则，不用大模型。
// profile = 读前画像 paper_profile（self_report 问卷偏好 + concept_evidence 读前测试 + reading_plan 目标）。
// 返回的同一份 plan 既拼进提示词，也渲染成「为什么这样讲」依据，保证两侧一致。

export function buildExplainPlan(profile, concept, paperGoal) {
  const plan = [];
  const sr = profile?.self_report || {};
  const evidence = (Array.isArray(profile?.concept_evidence) ? profile.concept_evidence : [])
    .find((e) => e.concept === concept);

  // 读前测试结果
  if (evidence) {
    if (evidence.status === 'gap') {
      plan.push({ decision: '补讲该概念：先给直观定义，再联系原文', source: '读前测试·' + concept + '：没答对', sourceId: 'c-' + evidence.question_id });
    } else if (evidence.status === 'unsure') {
      plan.push({ decision: '补讲该概念：先给一句提示', source: '读前测试·' + concept + '：不确定', sourceId: 'c-' + evidence.question_id });
    }
  }

  // 初始问卷偏好（值取自读前画像的 self_report，不是 localStorage 初始画像）
  if (sr.detail_level === '简明要点') {
    plan.push({ decision: '控制在两句话', source: '初始问卷·讲解详细度：简明要点', sourceId: 'pref-detail' });
  } else if (sr.detail_level === '尽量详细') {
    plan.push({ decision: '展开分层次讲', source: '初始问卷·讲解详细度：尽量详细', sourceId: 'pref-detail' });
  }

  const formulaMap = {
    '讲直觉': '用类比开头',
    '讲符号含义': '先讲符号含义',
    '讲推导步骤': '给出推导步骤',
    '给对应代码': '给对应代码',
  };
  (Array.isArray(sr.formula_help) ? sr.formula_help : []).forEach((v, i) => {
    if (formulaMap[v]) plan.push({ decision: formulaMap[v], source: '初始问卷·公式帮助：' + v, sourceId: 'f-' + i });
  });

  if (sr.stuck_preference === '只给提示，我自己想') {
    plan.push({ decision: '先给提示，不直接给答案', source: '初始问卷·卡住时：只给提示', sourceId: 'pref-stuck' });
  } else if (sr.stuck_preference === '直接给答案') {
    plan.push({ decision: '直接给结论', source: '初始问卷·卡住时：直接给答案', sourceId: 'pref-stuck' });
  }

  if (sr.reading_habit === '先看全文脉络') {
    plan.push({ decision: '先给脉络，再讲细节', source: '初始问卷·阅读习惯：先看全文脉络', sourceId: 'pref-habit' });
  }

  if (sr.english_comfort === '逐句翻译' || sr.english_comfort === '查词可读') {
    plan.push({ decision: '英文术语附中文', source: '初始问卷·英文阅读：' + sr.english_comfort, sourceId: 'pref-english' });
  }

  (Array.isArray(sr.stuck_points) ? sr.stuck_points : []).forEach((v, i) => {
    if (v === '生词') plan.push({ decision: '遇到生词先给中文', source: '初始问卷·阅读困难：生词', sourceId: 'd-' + i });
    else if (v === '结构') plan.push({ decision: '先讲清这一节在全文里的作用', source: '初始问卷·阅读困难：结构', sourceId: 'd-' + i });
  });

  // 本篇阅读目标
  const goal = paperGoal || sr.default_depth || profile?.reading_plan?.depth;
  if (goal === '能讲清楚') {
    plan.push({ decision: '结尾给一句可复述的话', source: '本篇目标·能讲清楚', sourceId: 'pref-depth' });
  } else if (goal === '能复现') {
    plan.push({ decision: '涉及实现给步骤', source: '本篇目标·能复现', sourceId: 'pref-depth' });
  } else if (goal === '看懂大意') {
    plan.push({ decision: '只给核心要点', source: '本篇目标·看懂大意', sourceId: 'pref-depth' });
  }

  return plan;
}

// 在正文里定位概念首次出现的位置（精确匹配）；找不到返回 null，前端回退到 selection_evidence。
export function findFirstOccurrence(concept, material) {
  const needle = String(concept || '').trim();
  if (!needle || !Array.isArray(material?.sections)) return null;
  let position = 0;
  for (const section of material.sections) {
    for (let i = 0; i < section.paragraphs.length; i++) {
      const idx = section.paragraphs[i].indexOf(needle);
      if (idx >= 0) {
        return {
          section,
          sectionId: section.id,
          paragraphIndex: i,
          paragraphId: section.id + '-p' + (i + 1),
          index: idx,
          position: position + i,
        };
      }
    }
    position += section.paragraphs.length;
  }
  return null;
}

// 薄弱概念排序：正文首次出现越靠前、被后文依赖的步骤越多越靠前。
export function rankWeakConcepts(profile, material) {
  const evidence = Array.isArray(profile?.concept_evidence) ? profile.concept_evidence : [];
  return evidence
    .filter((e) => e.status === 'gap' || e.status === 'unsure')
    .map((e) => {
      const loc = findFirstOccurrence(e.concept, material);
      return {
        ...e,
        location: loc,
        position: loc ? loc.position : Number.MAX_SAFE_INTEGER,
        dependency: Array.isArray(e.steps) ? e.steps.length : 0,
      };
    })
    .sort((a, b) => a.position - b.position || b.dependency - a.dependency);
}

export async function profileInput(answers = parent.journalShell?.intake?.submitted?.answers || {}, questionsUrl = "../shared/journal-questions.json") {
  const response = await fetch(questionsUrl);
  return mapReadingProfile(answers, await response.json());
}

export function mapReadingProfile(answers, questions) {
  const mapped = {};
  function field(id, key, list, group = 0, multiple = false) {
    const a = answers[id];
    if (!a || a.source !== "self") return;
    const q = questions.find((q) => q.id === id);
    const options = (q.groups ? q.groups[group].options : q.options).map(
      (o) => o[0],
    );
    const values = list || options;
    if (a.edited || a.text) {
      const text = (a.text || "").trim();
      if (!text) return;
      const i = options.indexOf(text),
        value = i < 0 ? (values.includes(text) ? text : null) : values[i];
      if (value) mapped[key] = multiple ? [value] : value;
      return;
    }
    const indices = multiple ? a.values : [a.values?.[group]];
    const selected = (indices || [])
      .filter(Number.isInteger)
      .map((i) => values[i])
      .filter((v) => Boolean(v) && v !== "不确定");
    if (selected.length) mapped[key] = multiple ? selected : selected[0];
  }
  field("education", "grade", null, 0);
  field("education", "major", null, 1);
  field("purpose", "primary_purpose", [
    "课程作业",
    "科研入门",
    "竞赛",
    "保研准备",
    "兴趣",
  ]);
  field("direction", "interests", null, 0, true);
  field("english", "english_comfort", ["逐句翻译", "查词可读", "基本无障碍"]);
  field(
    "difficulty",
    "stuck_points",
    ["生词", "结构", "不知道读什么"],
    0,
    true,
  );
  field("formula", "formula_help", null, 0, true);
  field("detail", "detail_level", null);
  field("stuck", "stuck_preference", null);
  field("habit", "reading_habit", null);
  field("deadline", "deadline", null);
  field("outcome", "default_depth", ["看懂大意", "能讲清楚", "能复现"]);
  return mapped;
}

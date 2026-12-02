import { api } from "../../../复杂前端/lun-path/src/reader-api.js";

const fallback = "刚开始读论文，画像待补充";

export function ruleBasedOneLine(profile) {
  const sr = profile?.self_report || {};
  const ev = Array.isArray(profile?.concept_evidence) ? profile.concept_evidence : [];
  const gaps = ev.filter((e) => e.status === "gap").length;
  const mastered = ev.filter((e) => e.status === "mastered").length;
  const purpose = sr.primary_purpose || "";
  const stuck = (Array.isArray(sr.stuck_points) ? sr.stuck_points : []).slice(0, 2).join("、");
  const english =
    sr.english_comfort === "逐句翻译"
      ? "英文吃力"
      : sr.english_comfort === "查词可读"
        ? "可查词读英文"
        : "";
  const deadline = sr.deadline && sr.deadline !== "没有截止" ? sr.deadline + "要读" : "";
  const parts = [];
  if (purpose) parts.push("为" + purpose);
  if (stuck) parts.push("怕" + stuck);
  if (english) parts.push(english);
  if (deadline) parts.push(deadline);
  if (mastered) parts.push("已懂" + mastered + "个概念");
  else if (gaps) parts.push("有" + gaps + "处待补");
  if (!parts.length) return fallback;
  return parts.slice(0, 3).join("，") + "。";
}

// 优先调用大模型压缩成一句话，失败或未配置时回退到规则模板。
export async function generateOneLineProfile(profile) {
  if (!profile) return fallback;
  try {
    const result = await api("profile-line", "POST", { profile });
    const summary = result?.summary;
    if (typeof summary === "string" && summary.trim()) return summary.trim().slice(0, 30);
  } catch {
    // fall through to the rule-based template
  }
  return ruleBasedOneLine(profile);
}

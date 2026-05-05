#!/usr/bin/env node
/**
 * 生成 MM 宠物动画清单（manifest.json）
 * 扫描 SWF 目录，为每个动画分类并标注含义
 */
const fs = require("fs");
const path = require("path");

const ASSETS_DIR = path.resolve(__dirname, "../qqpet_automation/qq-pet-macos/src/assets/Action");
const OUTPUT = path.resolve(__dirname, "../assets/gif/manifest.json");

// 动画名称中文映射
const LABEL_MAP = {
  // === 通用动作 ===
  "Appear": "出现",
  "Hide": "隐藏",
  "Hide_left": "向左隐藏",
  "Hide_left1": "向左隐藏1",
  "Hide_left2": "向左隐藏2",
  "Hide_right": "向右隐藏",
  "Hide_right1": "向右隐藏1",
  "Hide_right2": "向右隐藏2",
  "Stand": "站立",
  "Stand1": "站立变体1",
  "Speak": "说话",
  "Speak1": "说话1",
  "Speak2": "说话2",
  "Speak3": "说话3",

  // === 生命事件 ===
  "First": "初次登场",
  "Enter1": "进入1",
  "Enter2": "进入2",
  "Enter3": "进入3",
  "Exit1": "退出1",
  "Exit2": "退出2",
  "Exit3": "退出3",
  "Exit4": "退出4",
  "Bury": "埋葬/装死",
  "Die": "死亡",
  "Dying": "濒死",
  "Revival": "复活",
  "LevUp": "升级",

  // === 日常行为 ===
  "Eat1": "吃东西1",
  "Eat2": "吃东西2",
  "Clean": "洗澡",
  "Clean1": "洗澡1",
  "Clean2": "洗澡2",
  "Sick": "生病",
  "Sick1": "生病1",
  "Sick2": "生病2",
  "Cure": "治疗",
  "Cure1": "治疗1",
  "Cure2": "治疗2",
  "Hungry": "饥饿",
  "Dirty": "脏了",
};

// 心情映射
const MOOD_MAP = {
  "happy": "开心",
  "peaceful": "平静",
  "sad": "难过",
  "prostrate": "趴着/沮丧",
  "upset": "烦躁",
};

// 子目录类型映射
const SUBDIR_MAP = {
  "interact": "交互动画",
  "play": "玩耍动画",
  "stand": "站立动画",
  "new": "新生动画",
};

// 文件名前缀映射（interact/play 中的编号文件）
const PREFIX_MAP = {
  "BE": "身体动作",
  "H": "头部动作",
  "LE": "左眼动作",
  "LF": "左脚动作",
  "LFA": "左前肢动作",
  "LH": "左手动作",
  "RE": "右眼动作",
  "RF": "右脚动作",
  "RFA": "右前肢动作",
  "RH": "右手动作",
  "T": "尾巴动作",
  "M": "嘴部动作",
  "E": "眼睛动作",
  "F": "脚部动作",
  "B": "身体动作",
  "S": "特殊动作",
};

function classifyFile(name) {
  const base = name.replace(/\.swf$/i, "");

  // 精确匹配
  if (LABEL_MAP[base]) return LABEL_MAP[base];

  // 前缀匹配 (如 BE1, H3, P10)
  const prefixMatch = base.match(/^([A-Z]+)\d*$/);
  if (prefixMatch && PREFIX_MAP[prefixMatch[1]]) {
    return PREFIX_MAP[prefixMatch[1]] + " " + base;
  }

  // 纯数字 (如 010)
  if (/^\d+$/.test(base)) {
    return "动画 " + base;
  }

  return base;
}

function scanDir(dir) {
  const items = [];

  function walk(d, relPath) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      const rel = path.join(relPath, entry.name);

      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.name.endsWith(".swf")) {
        const parts = rel.replace(/\\/g, "/").split("/");
        // MM / {stage} / {mood?} / {subdir?} / file.swf
        const stage = parts[1]; // Egg, Kid, Adult
        let mood = null;
        let subdir = null;

        if (parts.length === 5) {
          // MM/Adult/happy/interact/file.swf
          mood = parts[2];
          subdir = parts[3];
        } else if (parts.length === 4) {
          // MM/Adult/happy/file.swf OR MM/Egg/interact/file.swf
          if (MOOD_MAP[parts[2]]) {
            mood = parts[2];
          } else {
            subdir = parts[2];
          }
        }

        items.push({
          file: rel.replace(/\\/g, "/"),
          gif: rel.replace(/\.swf$/i, ".gif").replace(/\\/g, "/"),
          stage: stage,
          stageLabel: stage === "Egg" ? "蛋" : stage === "Kid" ? "幼年" : "成年",
          mood: mood,
          moodLabel: mood ? MOOD_MAP[mood] || mood : null,
          category: subdir,
          categoryLabel: subdir ? SUBDIR_MAP[subdir] || subdir : null,
          label: classifyFile(entry.name),
        });
      }
    }
  }

  walk(dir, "MM");
  return items;
}

function main() {
  const mmDir = path.join(ASSETS_DIR, "MM");
  const items = scanDir(mmDir);

  // 按路径排序
  items.sort((a, b) => a.file.localeCompare(b.file));

  // 统计
  const stats = {
    total: items.length,
    byStage: {},
    byMood: {},
  };
  for (const item of items) {
    stats.byStage[item.stage] = (stats.byStage[item.stage] || 0) + 1;
    if (item.mood) {
      stats.byMood[item.mood] = (stats.byMood[item.mood] || 0) + 1;
    }
  }

  const manifest = {
    description: "QQ宠物 MM（母）动画资源清单",
    generatedAt: new Date().toISOString(),
    stats,
    animations: items,
  };

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, JSON.stringify(manifest, null, 2), "utf8");

  console.log(`已生成 ${items.length} 条动画记录`);
  console.log(`统计: ${JSON.stringify(stats)}`);
  console.log(`输出: ${OUTPUT}`);
}

main();

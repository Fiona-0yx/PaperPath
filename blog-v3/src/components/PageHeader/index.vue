<script setup>
import { computed, nextTick, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { staticData } from "@/store/index.js";
import { storeToRefs } from "pinia";

import { numberFormate } from "@/utils/tool";
import { gsapTransFont } from "@/utils/transform";

import Tooltip from "../ToolTip/tooltip.vue";
import GsapCount from "@/components/GsapCount/index";
import HomeHeader from "./home-header.vue";
import Waves from "@/components/WelcomeComps/waves.vue";

const staticStore = staticData();
const { codeTheme, previewTheme, getPageHeaderList } = storeToRefs(staticStore);
const route = useRoute();
const materialLabels = {
  teaching: "站内教学材料",
  "reading-note": "站内阅读摘记",
  excerpt: "站内原文摘录",
  "open-text": "开放获取 · 站内正文",
};

const props = defineProps({
  loading: {
    type: Boolean,
    default: false,
  },
  article: {
    type: Object,
    default: () => {},
  },
  bgUrl: {
    type: String,
    default: "",
  },
  photoAlbumList: {
    type: Array,
    default: () => {
      [];
    },
  },
});

const toggleMdTheme = (type, theme) => {
  staticStore[type] = theme;
};

const finalUrl = ref("");

const readingDuration = (times) => {
  if (times > 3.6e6) {
    const hours = (times / 3.6e6).toFixed(0);
    const minutes = ((times % 3.6e6) / 6e4).toFixed(0);
    return `${addZero(hours)} 时 ${addZero(minutes)} 分`;
  } else {
    const minutes = (times / 6e4).toFixed(0);
    return `${addZero(minutes)} 分`;
  }
};

// 时间小于10的补一个0
const addZero = (time) => {
  if (time > 0 && time < 10) {
    return `0${time}`;
  } else {
    return time;
  }
};

const getBgCover = computed(() => {
  const bgList = getPageHeaderList.value;
  // 做一个根据路由来判断判断页面背景图片
  let url;
  let myUrl = "http://img.mrzym.top/FvmVKfygxBKoJbFVXJwzjgAASL9S";
  if (route.path == "/article") {
    url = props.article.article_cover || myUrl;
  } else if (props.bgUrl) {
    url = props.bgUrl || myUrl;
  } else {
    let index = bgList.findIndex((bg) => bg.route_name == route.name);
    url = index == -1 ? myUrl : bgList[index].bg_url;
  }
  // eslint-disable-next-line
  finalUrl.value = url;
  return { backgroundImage: `url("${url}")` };
});
const getTitle = computed(() => {
  return route.query.pageTitle ? route.meta.name + " - " + route.query.pageTitle : route.meta.name;
});
const paperScenes = {
  "botanic-gardens": { palette: "sage", composition: "grove" },
  "gardens-by-the-bay": { palette: "sage", composition: "grove" },
  "marina-bay-sands": { palette: "blue", composition: "waterfront" },
  "singapore-river": { palette: "blue", composition: "waterfront" },
  "joo-chiat": { palette: "clay", composition: "streetscape" },
  "merlion": { palette: "blue", composition: "grove" },
  "buddha-tooth": { palette: "clay", composition: "streetscape" },
  "lau-pa-sat": { palette: "gold", composition: "streetscape" },
};
const scenesByCategory = {
  "machine-learning": ["botanic-gardens", "lau-pa-sat", "singapore-river"],
  "neural-networks": ["gardens-by-the-bay", "botanic-gardens", "marina-bay-sands"],
  "deep-learning": ["marina-bay-sands", "gardens-by-the-bay", "buddha-tooth"],
  "computer-vision": ["singapore-river", "merlion", "marina-bay-sands"],
  "natural-language": ["joo-chiat", "buddha-tooth", "lau-pa-sat"],
};
const paperScene = computed(() => {
  const choices = scenesByCategory[props.article?.category] || Object.keys(paperScenes);
  const id = props.article?.id || String(route.query.paper || "");
  // A paper keeps the same scene when reopened, even from another entry point.
  let hash = 0;
  for (const character of id) hash = (Math.imul(hash, 31) + character.codePointAt(0)) >>> 0;
  const scene = choices[hash % choices.length];
  return { ...paperScenes[scene], url: `./paper-scenes/${scene}.webp` };
});
const paperMetaItems = computed(() => {
  const items = [];
  if (props.article?.categoryName) items.push({ icon: "icon-folder", text: props.article.categoryName });
  if (props.article?.year) items.push({ icon: "icon-calendar2", text: props.article.year });
  const label = materialLabels[props.article?.materialKind] || (props.article?.excerpt && materialLabels.excerpt);
  if (label) items.push({ icon: "icon-label_fill", text: label });
  return items;
});

watch(
  () => route.path,
  () => {
    nextTick(() => {
      gsapTransFont(".char");
    });
  },
  {
    immediate: true,
  }
);
</script>

<template>
  <!-- 其实不同的路由通过插槽来做会好一些 之前没考虑到这么多复杂的情况 -->
  <HomeHeader class="!w-[100%] !h-[100vh]" v-if="route.path == '/home'" />
  <header
    v-else-if="route.path === '/article' && route.query.paper"
    class="paper-banner"
    :data-palette="paperScene.palette"
    :data-composition="paperScene.composition"
  >
    <img class="paper-illustration" :src="paperScene.url" alt="" fetchpriority="high" />
    <div class="paper-banner-inner">
      <div class="paper-heading">
        <h1>{{ article.article_title || '推荐论文' }}</h1>
        <p v-if="paperMetaItems.length" class="paper-meta">
          <template v-for="(item, i) in paperMetaItems" :key="i">
            <span v-if="i" class="meta-separator" aria-hidden="true">|</span>
            <span class="paper-meta-item"><i class="iconfont" :class="item.icon"></i><span>{{ item.text }}</span></span>
          </template>
        </p>
      </div>
    </div>
  </header>
  <div v-else class="page-header" :style="getBgCover">
    <div v-if="route.path == '/article'" class="article main-article">
      <div class="loading" v-image="props.article.article_cover"></div>
      <Tooltip
        width="80%"
        weight="500"
        size="2.4rem"
        color="#fff"
        align="center"
        :name="article.article_title"
      />
      <div class="!mt-[20px]">
        <span class="to_pointer">
          <i class="iconfont icon-calendar2"></i>
          <span class="meta-label">发表于</span>
          <span class="meta-value">{{ article.createdAt }}</span>
        </span>
        <span class="to_pointer">
          <i class="iconfont icon-schedule"></i>
          <span class="meta-label">更新于</span>
          <span class="meta-value">{{ article.updatedAt }}</span>
        </span>
        <span class="meta-separator"></span>
        <span class="to_pointer">
          <i class="iconfont icon-folder"></i>
          <span class="meta-value">{{ article.categoryName }}</span>
        </span>
        <span class="meta-separator"></span>
        <span class="to_pointer">
          <i class="iconfont icon-label_fill"></i>
          <span class="meta-value" v-for="(item, index) in article.tagNameList" :key="item">{{
            index + 1 == article.tagNameList.length ? item : item + "、"
          }}</span>
        </span>
        <span class="meta-separator"></span>
        <span class="to_pointer">
          <i class="iconfont icon-icon1"></i>
          <span class="meta-label">点赞数</span>
          <GsapCount
            class="meta-value"
            v-if="article.thumbs_up_times - 0 < 1000"
            :value="article.thumbs_up_times"
          />
          <span v-else class="meta-value">
            {{ numberFormate(article.thumbs_up_times) }}
          </span>
        </span>
        <span class="meta-separator"></span>
        <span class="to_pointer">
          <i class="iconfont icon-chakan"></i>
          <span class="meta-label">浏览次数</span>
          <GsapCount
            class="meta-value"
            v-if="article.view_times - 0 < 1000"
            :value="article.view_times"
          />
          <span v-else class="meta-value">{{ numberFormate(article.view_times) }}</span>
        </span>
        <span class="meta-separator"></span>
        <span class="to_pointer">
          <i class="iconfont icon-speechbubble"></i>
          <span class="meta-label">阅读时长</span>
          <span class="meta-value">{{ readingDuration(article.reading_duration) }}</span>
        </span>
      </div>
      <div class="toggle-theme">
        <el-dropdown class="theme-card-dropdown">
          <div class="flex_c_center">
            <span>预览主题</span>
            <span>{{ previewTheme }}</span>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="(item, index) in staticStore.previewThemeList"
                :key="index"
                @click="toggleMdTheme('previewTheme', item)"
                >{{ item }}</el-dropdown-item
              >
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-dropdown class="theme-card-dropdown">
          <div class="flex_c_center">
            <span>代码主题</span>
            <span>{{ codeTheme }}</span>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="(item, index) in staticStore.codeThemeList"
                :key="index"
                @click="toggleMdTheme('codeTheme', item)"
                >{{ item }}</el-dropdown-item
              >
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>
    <div v-else class="route-font">
      <div class="loading !pt-[80px]" v-image="finalUrl"></div>
      <!-- 想修改路由 就修改插槽即可 -->
      <slot name="route">
        <span style="display: inline-block" class="char" v-for="i in getTitle.length" :key="i">
          {{ getTitle.charAt(i - 1) }}
        </span>
      </slot>
      <slot />
    </div>
    <Waves height="4rem" />
  </div>
</template>

<style lang="scss" scoped>
.paper-banner {
  --day-ink: #273e32;
  --day-caption: #536454;
  --wash: #cdd5bb;
  --wash-deep: #bdc8a3;
  --scene-width: 56%;
  --scene-anchor: max(2%, calc((100% - 1320px) / 2));
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 92% 85%, var(--wash-deep), transparent 64%),
    radial-gradient(ellipse at 75% 38%, var(--wash), transparent 64%),
    var(--global-gradient);
  color: var(--ink, var(--day-ink));

  &::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: 3.5rem;
    background: linear-gradient(transparent, var(--global-gradient));
    pointer-events: none;
  }
}
.paper-banner[data-palette="blue"] {
  --day-ink: #253a42;
  --day-caption: #465f67;
  --wash: #dbe6e5;
  --wash-deep: #bfced8;
}
.paper-banner[data-palette="clay"] {
  --day-ink: #49382f;
  --day-caption: #644f44;
  --wash: #f4e2cf;
  --wash-deep: #e6c7b1;
}
.paper-banner[data-palette="gold"] {
  --day-ink: #423a2b;
  --day-caption: #655940;
  --wash: #f1e6ca;
  --wash-deep: #e2cfa3;
}
.paper-banner[data-composition="waterfront"] {
  --scene-width: 62%;
  --scene-anchor: 0;
}
.paper-banner[data-composition="streetscape"] {
  --scene-width: 59%;
  --scene-anchor: 2%;
}
.paper-banner-inner {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: min(88%, 1200px);
  min-height: clamp(300px, 28vw, 410px);
  margin: auto;
  padding: 76px 0 62px;
  display: flex;
  align-items: center;
}
.paper-heading {
  width: min(50%, 42rem);

  h1 {
    view-transition-name: recommended-paper-title;
    margin: 0;
    font-family: "Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", Georgia, serif;
    font-size: clamp(28px, 3vw, 48px);
    font-weight: 600;
    line-height: 1.32;
    overflow-wrap: anywhere;
    text-wrap: pretty;
  }
  .paper-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin: 18px 0 0;
    font-size: 14px;
    color: var(--caption, var(--day-caption));
  }
  .paper-meta-item { display: inline-flex; align-items: center; gap: 6px; }
  .meta-separator { opacity: .55; }
}
.paper-illustration {
  position: absolute;
  inset-inline-end: var(--scene-anchor);
  bottom: 5px;
  width: min(var(--scene-width), 830px);
  height: 90%;
  object-fit: contain;
  object-position: right bottom;
  mask-image: linear-gradient(90deg, transparent, #000 22%);
}
:global(html.dark .paper-banner) {
  --ink: #eeeadd;
  --caption: #c1ccbb;
  --wash: #263222;
  --wash-deep: #3c4c36;
}
:global(html.dark .paper-banner[data-palette="blue"]) {
  --wash: #26343a;
  --wash-deep: #354a55;
}
:global(html.dark .paper-banner[data-palette="clay"]) {
  --wash: #382d29;
  --wash-deep: #503c32;
}
:global(html.dark .paper-banner[data-palette="gold"]) {
  --wash: #373022;
  --wash-deep: #4c422e;
}
:global(html.dark .paper-banner .paper-illustration) {
  opacity: .8;
}
@media (max-width: 680px) {
  .paper-banner-inner {
    display: block;
    min-height: 0;
    padding: 65px 0 clamp(133px, 36vw, 195px);
  }
  .paper-heading { width: auto; }
  .paper-illustration {
    inset-inline-end: 0;
    width: min(92%, 420px);
    height: clamp(120px, 34vw, 178px);
    mask-image: linear-gradient(90deg, transparent, #000 15%);
  }
}
.page-header {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: var(--header-bg);
  background-position: center center;
  background-size: cover;
  background-repeat: no-repeat;
  width: 100%;
  height: 22rem;

  .loading {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    right: 0;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    display: block;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.6);
  }

  .route-font {
    font-size: 2.4rem;
    font-weight: 500;
    line-height: 2.4;
    text-align: center;
    color: var(--router-color);
    z-index: 1000;
    cursor: pointer;
    transition: all 0.3s;
  }

  .article {
    z-index: 2000;
    background: transparent;
    font-size: 1.1rem;
    line-height: 1.4;
    margin-top: 5rem;
    color: transparent;
    text-align: center;
    color: var(--global-white);

    .to_pointer {
      padding: 0 0.3rem;
    }

    .iconfont {
      margin-right: 0.3rem;
    }
  }

  .meta {
    .icon-speechbubble {
      font-size: 1rem;
    }

    &-separator {
      margin: 0 0.4rem;
      font-size: 1.1rem;
      position: relative;

      &::after {
        content: "|";
        position: absolute;
        top: -3px;
        right: 0;
      }
    }
    &-value {
      margin-left: 3px;
    }

    i {
      margin: 0 0.2rem 0 0;
    }
  }

  .apply-button {
    display: inline-block;
    padding: 0 20px;
    background-color: transparent;
    box-sizing: border-box;
    border-radius: 20px;
    font-weight: 900;
    font-size: 16px;
    border: 3px solid #dddddd;
    color: #dddddd;
    cursor: pointer;
    transition: all 0.3s;

    &:hover {
      color: var(--global-white);
      border: 3px solid var(--global-white);
      transform: scale(1.1);
    }
  }

  .toggle-theme {
    position: relative;
    display: flex;
    justify-content: center;
    margin-top: 1rem;

    h3 {
      line-height: 1.4;
    }

    .theme-card-dropdown {
      width: 8rem;
      overflow: auto;
      margin: 0.5rem;
      text-align: center;
      display: block;
      padding: 0.2rem 0;
      background: transparent;
      border: 1px solid var(--global-white);
      color: var(--global-white);
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.5s;

      span {
        &:first-child {
          line-height: 1.2;
        }
      }
      &:hover {
        transform: translateY(-3px);
      }
    }
  }
}

@media screen and (max-width: 768px) {
  .main-article {
    max-width: 90%;
  }
}

@media screen and (min-width: 768px) {
  .main-article {
    max-width: 60%;
  }
}
</style>

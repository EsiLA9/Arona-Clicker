import type {AreaDef,SpotDef} from '../../../data-services/contracts/world';
import type {EnhancementDef} from '../../../data-services/contracts/enhancement';
import type {AffectorPackDef} from '../../../engine/contracts/affector';
import type {TagPath} from '../../../engine/core/tag';

// Display categories only. No registry keys, gameplay tags, conditions, or new
// authored schema are created by choosing artwork.
type Art={label:string;shape:string};
const face='var(--fallback-face,#fff)',ink='var(--fallback-ink,#294561)';
const accent='var(--fallback-accent,#46bcf3)',tint='var(--fallback-tint,#bdeaff)',spark='var(--fallback-spark,#ffe83f)';
const outline='var(--fallback-outline,#ffffff)',shadow='var(--fallback-shadow,#29456155)',depth='var(--fallback-depth,#209dc9)';
const areaArt={
  campus:{label:'校园 / 教学楼',shape:`<path d="m5 46 25 10 29-10-24-9Z" fill="${tint}"/>
    <path d="m9 23 21 8v20L9 42Z" fill="${tint}"/><path d="m30 31 25-8v20L30 51Z" fill="${face}"/>
    <path d="m8 23 25-11 24 11-27 10Z" fill="${accent}"/><path d="m8 23 22 10 27-10v4L30 37 8 27Z" fill="${depth}"/>
    <path d="m26 22 1-12 10-7 11 7v12l-11 5Z" fill="${face}"/><path d="m37 3 11 7v12l-11 5V14Z" fill="${tint}"/>
    <path d="M37 3V1m0 1 9 2-3 4-6-2" fill="${spark}"/><circle cx="35" cy="15" r="4" fill="${tint}"/><path d="M35 12.5V15l2 1" fill="none"/>
    <path d="m13 32 11 4v6l-11-4Zm31 0 7-2v7l-7 2Z" fill="${accent}"/><path d="M33 49V39l8-2v10" fill="${accent}"/>
    <path d="M32 51l10-3m-14 7 15-5" fill="none"/>`},
  office:{label:'办公 / 资料楼',shape:`<path d="m6 47 24 11 29-10-22-9Z" fill="${tint}"/>
    <path d="m14 20 19 7v24L14 43Z" fill="${tint}"/><path d="m33 27 24-9v25l-24 8Z" fill="${face}"/>
    <path d="m14 20 24-9 19 7-24 9Z" fill="${accent}"/>
    <path d="m17 10 19 7v31l-19-7Z" fill="${tint}"/><path d="m36 17 11-5v31l-11 5Z" fill="${face}"/><path d="m17 10 11-5 19 7-11 5Z" fill="${depth}"/>
    <path d="m21 19 11 4v5l-11-4Zm0 11 11 4v5l-11-4Zm20-9 3-1v8l-3 1Zm0 12 3-1v7l-3 1Z" fill="${accent}"/>
    <path d="m48 35 5-2v10l-5 2Z" fill="${accent}"/><path d="m8 42 7-3 7 3-7 3Z" fill="${spark}"/><path d="m8 42 7 3v9l-7-3m7-6 7-3v9l-7 3" fill="${face}"/>`},
  research:{label:'科研 / 数据中心',shape:`<path d="m5 48 28 9 26-10-25-9Z" fill="${tint}"/>
    <path d="m9 28 22 10v13L9 42Z" fill="${tint}"/><path d="m31 38 25-10v14L31 51Z" fill="${face}"/>
    <path d="m8 28 25-11 24 11-26 11Z" fill="${accent}"/>
    <path d="M16 27a16 16 0 0 1 32 0c0 6-32 6-32 0Z" fill="${face}"/>
    <path d="M16 27c0 4 7 6 16 6s16-2 16-6" fill="${tint}"/><path d="M32 11v17m-11-8c6 3 16 3 22 0" stroke="${depth}" fill="none"/>
    <path d="M32 11V5m-4 1h8" fill="none"/><circle cx="32" cy="4" r="3" fill="${spark}"/>
    <path d="m14 35 12 5v5l-12-5Zm23 6 14-6v5l-14 6Z" fill="${depth}"/>
    <path d="m48 13 7-4 4 6-8 4Z" fill="${accent}"/><path d="m52 17-4 6" fill="none"/>`},
  commerce:{label:'商业街 / 食堂',shape:`<path d="m4 47 25 10 30-10-25-9Z" fill="${tint}"/>
    <path d="m8 25 13 6v18L8 42Z" fill="${tint}"/><path d="m21 31 34-11v22L21 49Z" fill="${face}"/>
    <path d="m7 25 34-12 15 7-35 12Z" fill="${accent}"/>
    <path d="m17 31 38-12 3 8-38 13Z" fill="${face}"/><path d="M20 40 58 27v5l-6 3-3-2-7 4-3-2-7 4-3-2-7 4Z" fill="${accent}"/>
    <path d="m26 42 10-4v7l-10 4Zm17-5 9-3v8l-9 3Z" fill="${tint}"/>
    <path d="m11 11 13 3v13l-13-3Z" fill="${face}"/><path d="M13 15l9 2v6l-9-2Z" fill="${accent}"/>
    <path d="m14 9 7 2" stroke="${spark}" stroke-width="3"/><path d="M12 25v12" fill="none"/>`},
  industrial:{label:'工业 / 机库',shape:`<path d="m4 47 25 11 31-12-23-9Z" fill="${tint}"/>
    <path d="m7 22 14 10v20L7 43Z" fill="${tint}"/><path d="m21 32 35-10v20L21 52Z" fill="${face}"/>
    <path d="m7 22 19-15 21 7 10 8-36 11Z" fill="${accent}"/><path d="M7 22 26 7l21 7-26 19Z" fill="${depth}"/>
    <path d="m29 47 1-13 19-6v14Z" fill="${depth}"/><path d="m33 40 13-4v8l-13 4Z" fill="${tint}"/><path d="M39 37v9m-7-3 14-4" fill="none"/>
    <path d="m12 45 6-3 8 3-6 3Z" fill="${spark}"/><path d="m12 45 8 3v8l-8-3m8-5 6-3v8l-6 3" fill="${face}"/>
    <path d="m32 55 9-4m1 7 9-4" stroke="${depth}" fill="none"/>`},
  outdoor:{label:'户外 / 天台 / 堤岸',shape:`<path d="m5 40 30-13 24 11-30 15Z" fill="${face}"/><path d="m5 40 24 13v5L5 45Zm24 13 30-15v5L29 58Z" fill="${depth}"/>
    <path d="m6 36 24 12 28-15" stroke="${accent}" stroke-width="4" fill="none"/><path d="M6 36v-8m10 13v-8m14 15v-8m13 1v-8m15 0v-8M6 28l24 12 28-15" fill="none"/>
    <path d="m18 35-7-3V19q0-6 7-6t7 6v16l-7 2Z" fill="${tint}"/><path d="M18 26v12" fill="none"/>
    <circle cx="46" cy="12" r="8" fill="${spark}"/><path d="M32 18c-3 0-3-5 0-5 1-4 6-4 8-1 4-2 7 1 7 4v2Z" fill="${face}"/>
    <path d="m36 48 12-6" stroke="${accent}" stroke-width="3"/>`},
  ruins:{label:'废墟 / 旧址',shape:`<path d="m5 47 25 10 29-10-21-9Z" fill="${tint}"/>
    <path d="m10 19 15 6v26l-15-7Z" fill="${tint}"/><path d="m25 25 9-4 4 5 7-4 11 3v20L25 51Z" fill="${face}"/>
    <path d="m10 19 7-9 11 5 4-8 6 10 7-5 11 13-11-3-7 4-4-5-9 4Z" fill="${accent}"/>
    <path d="m35 21-4 11 6 3-5 12m18-21-4 8 5 5" fill="none"/>
    <path d="m14 30 7 3v8l-7-3Zm27 1 9-3v8l-9 3Z" fill="${depth}"/>
    <path d="m8 51 7-6 10 4-7 6Z" fill="${face}"/><path d="m44 48 5-5 8 4-4 6Z" fill="${tint}"/>
    <path d="m6 13 3 5 5 3-5 2-3 6-2-6-4-2 4-3Z" fill="${spark}" stroke="none"/>`},
  cultural:{label:'礼堂 / 文化场所',shape:`<path d="m6 48 25 9 28-10-25-10Z" fill="${tint}"/>
    <path d="m10 25 17 8v18l-17-9Z" fill="${tint}"/><path d="m27 33 28-10v19L27 51Z" fill="${face}"/>
    <path d="m9 25 14-17 20 7 14 8-30 12Z" fill="${accent}"/><path d="M9 25 23 8l20 7-16 20Z" fill="${depth}"/>
    <path d="m27 33 1-18 13-12 13 12v8l-13 10Z" fill="${face}"/><path d="M41 3v13l13 7v-8Z" fill="${tint}"/>
    <circle cx="40" cy="18" r="5" fill="${spark}"/><path d="M40 13v10m-5-5h10" stroke="${depth}" fill="none"/>
    <path d="M33 49v-9a7 7 0 0 1 14-5v9Z" fill="${accent}"/><path d="m32 52 16-6m-19 9 18-6" fill="none"/>
    <path d="m14 35 7 3v6l-7-3Z" fill="${accent}"/>`},
  generic:{label:'未分类区域',shape:`<path d="m5 37 28-14 27 12v9L32 58 5 45Z" fill="${face}"/><path d="m5 37 27 13 28-15v9L32 58 5 45Z" fill="${tint}"/>
    <path d="m10 37 10-5 7 3-10 6Zm19-9 10-5 8 4-10 6Zm13 10 10-5 5 2-10 6Z" fill="${accent}"/>
    <path d="M20 36c-6-9-9-13-9-19a12 12 0 0 1 24 0c0 6-8 15-12 20Z" fill="${accent}"/><path d="M23 5a12 12 0 0 1 12 12c0 6-8 15-12 20v-9c8-8 10-12 9-16Z" fill="${depth}"/><circle cx="23" cy="17" r="5" fill="${face}"/>
    <path d="m40 47 8-4m-19 9 7-3" stroke="${depth}" fill="none"/><path d="m46 7 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="${spark}" stroke="none"/>`},
} satisfies Record<string,Art>;

const spotArt={
  production:{label:'生产 / 制造设备',shape:`<path d="m9 19 25-9 22 10-25 9Z" fill="${accent}"/>
    <path d="m9 19 22 10v23L9 42Z" fill="${depth}"/><path d="m31 29 25-9v23l-25 9Z" fill="${face}"/>
    <path d="m13 25 14 6v10l-14-6Z" fill="${tint}"/><path d="m35 31 16-6v8l-16 6Z" fill="${depth}"/>
    <path d="m35 39 18-6v4l-18 6Z" fill="${accent}"/><path d="m34 45 17-6 7 7-17 8Z" fill="${face}"/>
    <path d="m36 44 16-5 2 4-15 6Z" fill="${tint}"/><path d="m21 17 14-5 13 6-14 5Z" fill="${face}"/>
    <circle cx="19" cy="47" r="9" fill="${spark}"/><path d="M19 42v10m-3-7h6m-6 4h6" fill="none"/>`},
  communication:{label:'通讯 / 联络',shape:`<path d="m10 50 17-8 22 8-17 10Z" fill="${tint}"/><path d="m10 50 22 10 17-10v4L32 63 10 54Z" fill="${depth}"/>
    <path d="M24 46l8-16 5 3-5 18Z" fill="${face}"/>
    <path d="M10 10c-3 14 5 29 18 34 8 4 20 2 26-7Z" fill="${accent}"/>
    <path d="M10 10c4-5 16-2 28 6 13 9 19 17 16 21-4 5-16 1-28-7S7 15 10 10Z" fill="${face}"/>
    <path d="M14 14c6 0 14 4 20 8 8 5 13 11 13 14" stroke="${tint}" stroke-width="5" fill="none"/>
    <path d="m31 25 11-13" stroke="${ink}" stroke-width="3"/><circle cx="44" cy="10" r="4" fill="${spark}"/>
    <path d="M49 4c6 0 10 4 11 10m-9-6c3 0 5 2 5 5" stroke="${depth}" stroke-width="2.7" fill="none"/>`},
  shop:{label:'商店 / 售货',shape:`<path d="m8 22 18 9v23L8 45Z" fill="${tint}"/><path d="m26 31 27-9v23l-27 9Z" fill="${face}"/>
    <path d="m7 22 26-11 21 11-28 11Z" fill="${accent}"/>
    <path d="m25 32 30-12 4 10-31 12Z" fill="${face}"/><path d="m28 42 31-12v5q-3 6-7 3-3 6-7 3-3 6-7 3-3 6-10 3Z" fill="${accent}"/>
    <path d="m31 46 10-4v5l-10 4Zm15-5 6-3v9l-6 3Z" fill="${tint}"/>
    <path d="m12 38 14 5-1 14-16-5Z" fill="${face}"/><path d="M13 39v-4c0-5 9-2 9 3v4" fill="none"/><path d="m14 47 7 2" stroke="${accent}" stroke-width="4"/><path d="m49 9 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="${spark}" stroke="none"/>`},
  transport:{label:'交通 / 调度',shape:`<path d="m8 22 22-13q6-3 11 0l11 6q5 3 5 8v20L30 56 8 45Z" fill="${face}"/>
    <path d="m8 22 22 13v21L8 45Z" fill="${tint}"/><path d="m30 35 27-12v20L30 56Z" fill="${accent}"/>
    <path d="m12 21 20-12q4-2 8 0l10 6-20 12Z" fill="${depth}"/>
    <path d="m12 26 14 8v11l-14-9Zm22 8 19-9v11l-19 9Z" fill="${face}"/><path d="m15 29 8 5v6l-8-5Z" fill="${accent}"/><path d="m37 35 13-6v6l-13 6Z" fill="${tint}"/>
    <circle cx="17" cy="46" r="3" fill="${spark}"/><circle cx="25" cy="51" r="2.5" fill="${spark}"/><path d="m34 54 6 5m-18-4-5 5m-8-1 30-1" fill="none"/>`},
  investigation:{label:'调查 / 野外作业',shape:`<path d="M9 15 24 7l17 5 12-6v37l-12 7-17-5-15 7Z" fill="${face}"/><path d="M24 7v38m17-33v38" stroke="${depth}" fill="none"/>
    <path d="m12 20 9-5v11l-9 4Zm15 1 11 4v10l-11-4Z" fill="${tint}"/><path d="m11 42 12-9 13 4 11-13" stroke="${accent}" stroke-width="3" stroke-dasharray="4 4" fill="none"/>
    <circle cx="41" cy="34" r="13" fill="${accent}"/><circle cx="41" cy="34" r="9" fill="${face}"/><path d="m41 27 4 7-4 7-4-7Z" fill="${depth}"/>
    <path d="m49 44 10 10-5 5-10-10Z" fill="${tint}"/><circle cx="41" cy="34" r="1.8" fill="${spark}" stroke="none"/>`},
  research:{label:'研发 / 电子终端',shape:`<path d="m30 13 18-9 10 6v25l-19 10-9-7Z" fill="${depth}"/>
    <path d="m34 14 18-9v24l-18 9Z" fill="${face}"/><path d="m37 17 12-6v14l-12 6Z" fill="${accent}"/>
    <path d="m40 31 6-3" stroke="${spark}" stroke-width="3"/><path d="m37 42 14 6-15 8-16-7Z" fill="${tint}"/>
    <path d="M12 9h16v17l11 20q4 8-5 11H9q-9-3-5-11l12-20V9" fill="${face}"/><path d="M10 39h23l6 10q1 7-6 8H10q-7-1-5-8Z" fill="${accent}"/>
    <path d="M12 9h16m-10 3v16l-6 10" fill="none"/><circle cx="23" cy="46" r="4" fill="${tint}"/><circle cx="15" cy="51" r="2" fill="${spark}" stroke="none"/>`},
  archive:{label:'资料 / 档案',shape:`<path d="m8 22 21-10 26 13L34 36Z" fill="${depth}"/><path d="m8 22 26 14v20L8 43Z" fill="${tint}"/><path d="m34 36 21-11v20L34 56Z" fill="${face}"/>
    <path d="m13 23 16-8 20 10-16 8Z" fill="${accent}"/>
    <path d="M13 20V8l22 10v19l-9-4V22Z" fill="${face}"/><path d="m16 12 16 7v12l-16-7Z" fill="${tint}"/>
    <path d="m26 16 7 3V9l-7-3Z" fill="${spark}"/><path d="M39 36l11-6v11l-11 6Z" fill="${accent}"/>
    <path d="m44 37 4-2M13 39l15 8" stroke="${depth}" fill="none"/>`},
  training:{label:'训练 / 活动场',shape:`<path d="m18 40-8 13 5 4 11-16m12 0 6 17 6-3-5-17" fill="${tint}"/>
    <ellipse cx="32" cy="26" rx="20" ry="22" transform="rotate(-17 32 26)" fill="${depth}"/><ellipse cx="28" cy="25" rx="17" ry="20" transform="rotate(-17 28 25)" fill="${face}"/>
    <ellipse cx="28" cy="25" rx="11" ry="14" transform="rotate(-17 28 25)" fill="${accent}"/><ellipse cx="28" cy="25" rx="5" ry="7" transform="rotate(-17 28 25)" fill="${tint}"/>
    <path d="m39 13 16-8 4 7-11 11Z" fill="${spark}"/><path d="m41 17 10-6" stroke="${depth}" fill="none"/>
    <path d="M7 57h50" stroke="${depth}" stroke-width="3" fill="none"/>`},
  rest:{label:'休息 / 茶会',shape:`<ellipse cx="32" cy="48" rx="25" ry="8" fill="${tint}"/><ellipse cx="32" cy="46" rx="25" ry="8" fill="${face}"/>
    <path d="M47 22h7q8 1 7 10-1 10-13 10l-5-1 2-7q7 2 8-3 0-5-7-3Z" fill="${accent}"/>
    <path d="M10 22h36l-3 17q-2 11-15 11-14 0-16-11Z" fill="${face}"/>
    <ellipse cx="28" cy="22" rx="18" ry="7" fill="${accent}"/><ellipse cx="28" cy="22" rx="14" ry="4" fill="${depth}"/>
    <path d="M19 28c1 6 1 12 8 15" stroke="${tint}" stroke-width="5" fill="none"/><path d="M23 34c4-4 10-4 13 2-3 7-9 7-13 2Z" fill="${accent}"/>
    <path d="M23 12q-6-5 0-9m10 10q5-5 0-10" stroke="${accent}" stroke-width="2.8" fill="none"/><path d="m43 6 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="${spark}" stroke="none"/>`},
  recruitment:{label:'招募 / 学生联络',shape:`<path d="m16 10 35 6-7 40-35-6Z" fill="${depth}"/><rect x="11" y="9" width="35" height="43" rx="4" transform="rotate(9 28 30)" fill="${face}"/>
    <path d="m17 13 25 4-2 9-25-4Z" fill="${accent}"/><circle cx="27" cy="31" r="6" fill="${tint}"/><path d="M16 44q3-11 11-9 8 1 9 12Z" fill="${accent}"/>
    <path d="m9 13 6-7 11 2-3 6" fill="${tint}"/>
    <path d="M45 27q9-3 14 4 6 10-5 18l-9 2-5-6 1-12Z" fill="${spark}"/><path d="M50 34v10m-5-5h10" stroke="${depth}" stroke-width="3"/>`},
  maintenance:{label:'维护 / 重整装置',shape:`<path d="m17 10 11 4 4-5 8 3 1 8 8 1 4 8-5 7 5 6-5 9-9-1-2 8-10 1-4-8-9 1-5-8 4-7-6-6 4-9 9-1Z" fill="${accent}"/>
    <circle cx="31" cy="33" r="15" fill="${face}"/><circle cx="31" cy="33" r="9" fill="${tint}"/>
    <path d="M28 37 45 20a11 11 0 0 1 12-13l-8 7 3 4 9-5a11 11 0 0 1-11 12L34 43Z" fill="${face}"/><path d="m34 43-6 7-6-6 6-7" fill="${depth}"/><circle cx="27" cy="44" r="2" fill="${spark}"/>
    <path d="M11 7h8m-4-4v8" stroke="${spark}" stroke-width="3" fill="none"/>`},
  generic:{label:'未分类设施',shape:`<path d="m8 24 23-14 25 11-23 14Z" fill="${accent}"/>
    <path d="m8 24 25 11v23L8 44Z" fill="${tint}"/><path d="m33 35 23-14v23L33 58Z" fill="${face}"/>
    <path d="m15 25 16-9 17 7-16 10Z" fill="${face}"/><path d="m37 36 14-9v15l-14 9Z" fill="${depth}"/>
    <path d="m12 30 16 8v9l-16-8Z" fill="${accent}"/><path d="m16 36 8 4" stroke="${face}" stroke-width="2.6"/>
    <path d="m41 39 6-4v6l-6 4Z" fill="${spark}"/><circle cx="51" cy="9" r="3" fill="${spark}" stroke="none"/>`},
} satisfies Record<string,Art>;

const enhancementArt={
  economy:{label:'经济 / 资源收益',shape:`<path d="M9 39v12c0 10 31 10 31 0V39Z" fill="${depth}"/><ellipse cx="24.5" cy="39" rx="15.5" ry="7.5" fill="${face}"/><path d="M9 45c0 10 31 10 31 0" fill="none"/>
    <ellipse cx="24.5" cy="39" rx="11" ry="4.5" fill="${tint}"/><path d="m36 7 7 3v10l8-4 2 14-9 5v-8l-8 17-9-4 9-18-8 4-2-13Z" fill="${accent}"/>
    <circle cx="17" cy="19" r="10" fill="${spark}"/><path d="M17 13v12m-4-8h8m-8 4h8" fill="none"/>`},
  efficiency:{label:'效率 / 产能提升',shape:`<path d="M7 45a24 24 0 0 1 48-1l-5 8H13Z" fill="${depth}"/><path d="M7 42a24 24 0 0 1 48 0l-5 7H13Z" fill="${face}"/>
    <path d="M14 40a17 17 0 0 1 34 0" fill="none" stroke="${accent}" stroke-width="7"/><path d="M31 39 46 16l4 4-15 21Z" fill="${depth}"/><circle cx="31" cy="40" r="5" fill="${spark}"/>
    <path d="m45 7 15 1-4 13-5-4-5 4 1-9Z" fill="${accent}"/><path d="M18 54h25m-21 5h17" stroke="${depth}" stroke-width="3" fill="none"/>`},
  character:{label:'角色 / 培养',shape:`<path d="m13 11 35-4 5 44-35 7Z" fill="${depth}"/><rect x="10" y="10" width="35" height="43" rx="4" transform="rotate(-8 27.5 31.5)" fill="${face}"/>
    <path d="m15 16 25-3 2 8-26 3Z" fill="${accent}"/><circle cx="28" cy="29" r="6" fill="${tint}"/><path d="M16 46q2-12 12-12t13 10Z" fill="${accent}"/>
    <path d="m47 5 4 8 9 1-6 7 2 9-9-4-8 4 1-9-6-7 9-1Z" fill="${spark}"/><path d="m47 14 2 5-2 4-2-4Z" fill="${face}" stroke="none"/>`},
  unlock:{label:'解锁 / 新能力',shape:`<path d="M11 32q0-5 5-5h34q5 0 5 5v18l-5 6H16l-5-6Z" fill="${depth}"/><rect x="8" y="25" width="44" height="28" rx="6" fill="${face}"/>
    <path d="M19 25V16a13 13 0 0 1 26-2l-7 1a6 6 0 1 0-12 1v9" fill="${tint}"/><path d="M14 43h32v6H14Z" fill="${accent}"/>
    <path d="M30 31a5 5 0 0 1 3 9v6h-6v-6a5 5 0 0 1 3-9Z" fill="${depth}"/>
    <path d="m51 5 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="${spark}" stroke="none"/>`},
  logistics:{label:'后勤 / 移动效率',shape:`<path d="m7 28 20-10 21 10-20 10Z" fill="${accent}"/><path d="m7 28 21 10v21L7 49Z" fill="${tint}"/><path d="m28 38 20-10v21L28 59Z" fill="${face}"/><path d="m16 23 21 10v8l-9 4v-7L7 28" fill="${depth}"/>
    <path d="m34 4 24 12-11 3 7 9-6 6-8-11-10 8Z" fill="${accent}"/><path d="m41 13 9 4-7 2Z" fill="${face}"/>
    <path d="m12 48 9 4" stroke="${depth}" stroke-width="3"/><path d="M6 12h13m-9-5h13" stroke="${spark}" stroke-width="3" fill="none"/>`},
  defense:{label:'防护 / 战术',shape:`<path d="m34 7 20 7v17c0 16-11 23-20 28-9-4-21-12-21-28V15Z" fill="${depth}"/><path d="M30 4 51 12v18c0 12-9 22-21 27C20 52 9 42 9 30V12Z" fill="${face}"/>
    <path d="M30 11 44 17v13c0 8-6 15-14 19-8-4-14-11-14-19V17Z" fill="${accent}"/>
    <path d="m20 30 7 7 14-15 4 4-18 19-11-11Z" fill="${face}"/>
    <path d="m51 4 2 4 5 2-5 2-2 5-2-5-4-2 4-2Z" fill="${spark}" stroke="none"/>`},
  medical:{label:'医疗 / 恢复',shape:`<path d="m12 20 27-9 18 8v27l-27 10-18-8Z" fill="${depth}"/><path d="m8 21 22 10v25L8 46Z" fill="${tint}"/><path d="m30 31 27-12v27L30 56Z" fill="${face}"/>
    <path d="m8 21 27-11 22 9-27 12Z" fill="${face}"/><path d="m23 15 2-7 14-5 9 4v7l-6 2V10l-12 4-1 4Z" fill="${accent}"/>
    <path d="m39 32 7-3v6l6-3v7l-6 3v6l-7 3v-6l-6 3v-7l6-3Z" fill="${accent}"/>
    <path d="m13 32 12 5v7l-12-5Z" fill="${depth}"/><path d="m15 35 6 3" stroke="${spark}" stroke-width="3"/>`},
  technology:{label:'科研 / 情报',shape:`<rect x="11" y="14" width="44" height="42" rx="7" fill="${depth}"/><rect x="8" y="9" width="43" height="43" rx="6" fill="${face}"/>
    <path d="M15 18h29v26H15Z" fill="${accent}"/><path d="M19 7V3m10 4V3m10 4V3M19 52v7m10-7v7m10-7v7M3 20h5m-5 10h5m-5 10h5m43-20h7m-7 10h7m-7 10h7" stroke="${depth}" stroke-width="3"/>
    <path d="m20 34 9-9 6 6 7-9" stroke="${face}" stroke-width="4" fill="none"/><circle cx="20" cy="34" r="3" fill="${spark}"/><circle cx="42" cy="22" r="3" fill="${tint}"/>`},
  theme:{label:'主题 / 外观',shape:`<path d="m13 17 12-8 30 37-13 10Z" fill="${depth}"/><path d="m8 20 12-10 30 35-12 10Z" fill="${face}"/>
    <path d="m11 23 12-10 8 10-11 10Z" fill="${accent}"/><path d="m22 35 11-10 8 10-11 10Z" fill="${tint}"/>
    <path d="m25 9 15-4 15 41-16 6Z" fill="${face}"/><path d="m28 12 13-5 4 12-13 5Z" fill="${accent}"/><path d="m33 26 13-5 5 13-13 5Z" fill="${depth}"/>
    <path d="m39 43 14-5 3 8-15 5Z" fill="${tint}"/><circle cx="42" cy="48" r="3" fill="${spark}"/><path d="m6 6 3 5 5 2-5 3-3 5-2-5-4-3 4-2Z" fill="${spark}" stroke="none"/>`},
  generic:{label:'通用强化',shape:`<path d="m34 7 23 14v25L34 59 11 45V20Z" fill="${depth}"/><path d="M30 4 52 18v26L30 57 8 43V18Z" fill="${face}"/>
    <path d="M30 11 45 21v19L30 49 15 40V21Z" fill="${accent}"/><path d="m19 31 11-10 11 10-5 5-6-6-6 6Zm0 10 11-10 11 10-5 5-6-6-6 6Z" fill="${face}"/>
    <path d="m51 6 3 5 6 2-6 3-3 6-2-6-5-3 5-2Z" fill="${spark}" stroke="none"/>`},
} satisfies Record<string,Art>;

type ArtKey<T,N extends string>=`${N}:${Extract<keyof T,string>}`;
export type AreaFallback=ArtKey<typeof areaArt,'area'>;
export type SpotFallback=ArtKey<typeof spotArt,'spot'>;
export type EnhancementFallback=ArtKey<typeof enhancementArt,'enhancement'>;
export type EntityFallback=AreaFallback|SpotFallback|EnhancementFallback;
export const fallbackArtCatalog=Object.freeze(Object.fromEntries([
  ...Object.entries(areaArt).map(([k,v])=>['area:'+k,v]),
  ...Object.entries(spotArt).map(([k,v])=>['spot:'+k,v]),
  ...Object.entries(enhancementArt).map(([k,v])=>['enhancement:'+k,v]),
]) as Record<EntityFallback,Art>);

function tags(paths:readonly TagPath[]|undefined):Set<string>{
  return new Set((paths??[]).flatMap(path=>path.map(segment=>segment.replace(/^.*:/,'').toLowerCase())));
}
const contains=(set:Set<string>,...values:string[])=>values.some(value=>set.has(value));
const matches=(name:string,pattern:RegExp)=>pattern.test(name);

// Areas often have no tags in the shipped content. Common vocabulary is a
// low-priority visual hint, never a dependency on any built-in entity ID.
export function areaFallback(def?:Pick<AreaDef,'name'|'tags'>):AreaFallback{
  if(!def)return 'area:generic';
  const t=tags(def.tags),n=def.name;
  if(contains(t,'ruins','abandoned','derelict'))return 'area:ruins';
  if(contains(t,'campus','school','academy','classroom'))return 'area:campus';
  if(contains(t,'office','archive','administration','library'))return 'area:office';
  if(contains(t,'laboratory','research','tech','server'))return 'area:research';
  if(contains(t,'commercial','shop','market','dining'))return 'area:commerce';
  if(contains(t,'industrial','hangar','factory','transport','logistics','vehicle'))return 'area:industrial';
  if(contains(t,'outdoor','park','field','rooftop','waterfront'))return 'area:outdoor';
  if(contains(t,'culture','faith','church','hall','tea'))return 'area:cultural';
  if(matches(n,/废弃|废墟|遗迹|荒废|ruin|abandoned/i))return 'area:ruins';
  if(matches(n,/校舍|校园|教室|学校|学园|campus|school|academy/i))return 'area:campus';
  if(matches(n,/办公室|主厅|资料室|档案|本部|行政|office|archive|library|headquarters/i))return 'area:office';
  if(matches(n,/实验|研究|服务器|机房|数据中心|laborator|research|server/i))return 'area:research';
  if(matches(n,/商业|食堂|商场|商店|市场|街区|market|shop|canteen|commercial/i))return 'area:commerce';
  if(matches(n,/机库|工厂|车站|车库|工业|轨道|hangar|factory|station|depot/i))return 'area:industrial';
  if(matches(n,/天台|堤防|公园|广场|海岸|草地|rooftop|park|embankment|outdoor/i))return 'area:outdoor';
  if(matches(n,/圣堂|礼堂|茶话|茶室|剧院|cathedral|chapel|tea room|theater/i))return 'area:cultural';
  return 'area:generic';
}

export function spotFallback(def?:Pick<SpotDef,'name'|'tags'|'functionalities'>,effectiveTags?:readonly TagPath[]):SpotFallback{
  if(!def)return 'spot:generic';
  const t=tags(effectiveTags??def.tags),n=def.name,kind=new Set(def.functionalities?.map(f=>f.kind));
  // Explicit operation types and specific tags override generic income/tech.
  if(kind.has('mapEntry')||contains(t,'investigation','field','exploration'))return 'spot:investigation';
  if(kind.has('shop')||contains(t,'shop','business','market'))return 'spot:shop';
  if(kind.has('retireInitRun')||contains(t,'maintenance','reset'))return 'spot:maintenance';
  if(contains(t,'vehicle','logistics','transport'))return 'spot:transport';
  if(contains(t,'archive','book','library'))return 'spot:archive';
  if(contains(t,'training','sport'))return 'spot:training';
  if(contains(t,'rest','tea','cafe'))return 'spot:rest';
  if(contains(t,'credit','production','manufacturing','resource'))return 'spot:production';
  if(contains(t,'communication','comms','network','link')||matches(n,/通讯|联络|信号|通信|communication|comms|radio/i))return 'spot:communication';
  if(contains(t,'recruitment','gacha')||kind.has('gacha'))return 'spot:recruitment';
  if(contains(t,'tactical','combat','intel'))return 'spot:investigation';
  if(contains(t,'tech','research','math','game','display','theme'))return 'spot:research';
  if(kind.has('parkInit'))return 'spot:communication';
  if(matches(n,/训练|体育|练习|training|gym/i))return 'spot:training';
  if(matches(n,/研究|实验|分析|终端|计算|research|laborator|computer/i))return 'spot:research';
  if(kind.has('flow')||kind.has('linearYield')||kind.has('clickYield'))return 'spot:production';
  return 'spot:generic';
}

export function enhancementFallback(def?:Pick<EnhancementDef,'name'|'tags'|'effects'|'addsFunctionalities'>,packs:readonly AffectorPackDef[]=[]):EnhancementFallback{
  if(!def)return 'enhancement:generic';
  const t=tags(def.tags),n=def.name,entries=packs.flatMap(pack=>pack.entries);
  const ops=new Set([...def.effects,...entries.flatMap(entry=>[...entry.effects,...(entry.perTickEffects??[])])].map(effect=>effect.op));
  if(contains(t,'theme','appearance')||ops.has('setTheme'))return 'enhancement:theme';
  if(contains(t,'medical','health','heal'))return 'enhancement:medical';
  if(contains(t,'character','training','affinity','recruitment')||ops.has('grantCharacter')||def.addsFunctionalities?.some(fn=>fn.kind==='gacha'))return 'enhancement:character';
  if(contains(t,'unlock','capability')||ops.has('unlockInit')||ops.has('revealInformation')||ops.has('acquireAreaMap')||packs.some(pack=>pack.capabilities?.length))return 'enhancement:unlock';
  if(contains(t,'defense','combat','tactical','security'))return 'enhancement:defense';
  if(contains(t,'logistics','vehicle','transport','area')||entries.some(entry=>entry.areaConnections?.length||entry.areaTransitNetworks?.length))return 'enhancement:logistics';
  if(contains(t,'intel','tech','network','research'))return 'enhancement:technology';
  if(contains(t,'credit','economy','resource','income')||ops.has('addResource')||ops.has('setResource')||entries.some(entry=>entry.flows?.length))return 'enhancement:economy';
  if(matches(n,/财政|信用|拨款|投资|基金|速采|finance|income|grant|fund/i))return 'enhancement:economy';
  if(matches(n,/训练|学生|角色|好感|training|affinity/i))return 'enhancement:character';
  if(matches(n,/解锁|权限|开放|unlock|access/i))return 'enhancement:unlock';
  if(matches(n,/庇护|防护|安全|shield|defen[cs]e/i))return 'enhancement:defense';
  if(matches(n,/部署|后勤|物流|供应链|logistics|deploy/i))return 'enhancement:logistics';
  if(contains(t,'efficiency','core','field')||entries.some(entry=>entry.zoneModifiers?.length))return 'enhancement:efficiency';
  return 'enhancement:generic';
}

// Derive one continuous sticker edge from the same silhouette. Opaque face
// shapes cover internal outline strokes again, so only the outside and open
// contours carry the white offset. No duplicated hand-authored geometry or IDs.
const silhouette=(shape:string)=>shape
  .replace(/(fill|stroke)="([^"]*)"/g,(attr,property,value)=>property==='fill'&&value==='none'?attr:`${property}="${outline}"`)
  .replace(/stroke-width="([\d.]+)"/g,(_attr,value)=>`stroke-width="${Math.max(6.2,Number(value)+4)}"`);
const poses:Partial<Record<EntityFallback,number>>={'spot:archive':-2,'spot:rest':-3,'spot:shop':-2,'spot:recruitment':-2,'enhancement:economy':-2,'enhancement:theme':-2,'enhancement:logistics':-2};
const glyphCache=new Map<EntityFallback,string>();
const glyph=(key:EntityFallback)=>{
  const cached=glyphCache.get(key);if(cached)return cached;
  const shape=fallbackArtCatalog[key].shape;
  const markup=`<g data-fallback-sticker="" transform="translate(32 32) rotate(${poses[key]??0}) scale(.9) translate(-32 -32)" style="filter:drop-shadow(0 1px 0.7px ${shadow})"><g stroke="${outline}" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round" fill="none">${silhouette(shape)}</g><g stroke="${ink}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none">${shape}</g></g>`;
  glyphCache.set(key,markup);return markup;
};
/** A single geometry works in both light and dark contexts. Banner framing
 * leaves the text half free; neither the picture nor its type consumes clicks. */
/** The same small illustration slot in navigation and the facility ledger.
 * The caller supplies an escaped semantic image identity only when disclosed. */
export function renderFallbackIconSlot(key:EntityFallback,cssClass:string,identity?:{part:string;entity:string}):string{
  return `<span class="${cssClass} next-area-image-slot" data-next-typed-fallback data-next-image-fallback="${key}"${identity?` data-next-image-part="${identity.part}" data-next-image-entity="${identity.entity}"`:''} aria-hidden="true"><span data-next-image-placeholder>${renderFallbackArt(key)}</span></span>`;
}
export function renderFallbackArt(key:EntityFallback,format:'icon'|'banner'='icon'):string{
  if(format==='banner')return `<svg class="next-area-art next-entity-fallback-art" data-next-image-placeholder="" data-fallback-kind="${key}" viewBox="0 0 500 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <path d="M250 200 395 0h105L355 200ZM195 200 340 0h24L220 200Z" fill="${accent}" opacity=".10"/>
    <path d="M258 171 380 6m50 181 67-91M295 193h182" stroke="${ink}" stroke-width="1.5" opacity=".15" fill="none"/>
    <g transform="translate(322 19) scale(2.56)">${glyph(key)}</g>
    <path d="m316 33 4 9 9 4-9 4-4 9-4-9-9-4 9-4ZM476 19l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="${spark}" opacity=".85"/>
  </svg>`;
  return `<svg class="next-entity-fallback-art" data-fallback-kind="${key}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${glyph(key)}</svg>`;
}
import type { PlanWorkout, StretchItem, WarmupItem } from "@/types/fitness";

interface BaseStretch {
  id: string;
  title: string;
  area: string;
  seconds: number;
  sides: number;
  memoryCue: string;
  safetyNote: string;
  cue: string;
  steps: string[];
  avoid: string;
}

const stretches: BaseStretch[] = [
  {
    id: "wallThumb",
    title: "靠墙举大拇指",
    area: "肩前、胸、上背",
    seconds: 30,
    sides: 1,
    memoryCue: "背贴墙，拇指朝上滑",
    safetyNote: "腰背贴稳墙面，肩膀放松。",
    cue: "背贴墙站稳，双臂沿墙从 W 滑到 Y，拇指朝上。",
    steps: [
      "后背、臀部和后脑勺轻贴墙面，双脚往前挪半步站稳。",
      "双臂贴墙摆成 W，大拇指朝上并轻贴墙面。",
      "顺着墙面慢慢往上滑成 Y 停住，保持约 30 秒。",
    ],
    avoid: "别耸肩、别挺腰离墙。",
  },
  {
    id: "chestFront",
    title: "靠墙单臂开胸",
    area: "胸部、肩前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "前臂贴墙，转身开胸",
    safetyNote: "手肘不高于肩。",
    cue: "前臂轻贴墙边，身体慢慢向外转一点。",
    steps: [
      "侧身站在墙边或门框旁，屈肘约直角，前臂贴稳墙面。",
      "双脚踩稳，胸口慢慢向远离墙面的一侧转开。",
      "胸前有轻微拉扯感就停住，保持约 30 秒后换边。",
    ],
    avoid: "别猛转身、别挺腰。",
  },
  {
    id: "wallLat",
    title: "扶凳沉背",
    area: "背阔肌、腋下",
    seconds: 30,
    sides: 1,
    memoryCue: "双手扶稳，臀往后坐",
    safetyNote: "膝盖微弯，背放平。",
    cue: "双手扶稳凳背或栏杆，臀部往后坐，腋下与背部轻轻下沉。",
    steps: [
      "双手扶住稳固的凳背或栏杆，双脚往后退两步站稳。",
      "膝盖微松，臀部慢慢往后坐，让手臂与背部连成一条线。",
      "腋下与背阔肌有明显拉扯感就停，保持约 30 秒。",
    ],
    avoid: "别塌腰、别耸肩。",
  },
  {
    id: "back",
    title: "十指相扣推背",
    area: "上背部",
    seconds: 30,
    sides: 1,
    memoryCue: "十指相扣，向前推远",
    safetyNote: "肩膀放低，不耸肩。",
    cue: "双手十指相扣向前推远，让上背轻轻拉开。",
    steps: [
      "双脚站稳、膝盖微弯，双手在胸前十指相扣。",
      "双手慢慢往前推远，上背自然弓开。",
      "肩胛之间有拉扯感就停，保持约 30 秒。",
    ],
    avoid: "别耸肩、别低头硬扯。",
  },
  {
    id: "wallBiceps",
    title: "靠墙反手拉二头",
    area: "二头肌、前臂",
    seconds: 30,
    sides: 2,
    memoryCue: "掌心贴墙，转身拉直",
    safetyNote: "手肘微松不锁死。",
    cue: "侧身站墙边，伸直手臂掌心贴墙，拇指朝上轻转身。",
    steps: [
      "侧身站在墙边，靠墙一侧手臂向后伸直，高度略低于肩。",
      "手掌贴墙、拇指朝上，肘部保持自然微松。",
      "胸口慢慢往远离墙面方向轻转，稳约 30 秒后换边。",
    ],
    avoid: "别猛扭肩，手腕别硬掰。",
  },
  {
    id: "shoulder",
    title: "横臂抱肩",
    area: "肩后侧",
    seconds: 30,
    sides: 2,
    memoryCue: "手臂过胸，肩放低",
    safetyNote: "扶上臂，不压手肘。",
    cue: "一只手横过胸前，另一只手扶住上臂轻拉近。",
    steps: [
      "站稳或坐稳，肩膀放低，一只手臂横过胸前。",
      "另一只手扶住上臂往里轻拉，避开肘关节。",
      "肩后侧有拉扯感即可，保持约 30 秒后换边。",
    ],
    avoid: "别耸肩、别扭身。",
  },
  {
    id: "triceps",
    title: "举肘摸后背",
    area: "大臂后侧、三头肌",
    seconds: 30,
    sides: 2,
    memoryCue: "手放脑后，轻扶手肘",
    safetyNote: "不压脖子、不挺腰。",
    cue: "一手放到脑后，另一手轻扶手肘。",
    steps: [
      "站稳或坐稳，抬起一只手屈肘摸向后背上方。",
      "另一只手轻扶手肘，让大臂后侧轻轻拉开。",
      "正常呼吸保持约 30 秒，松开换边。",
    ],
    avoid: "别低头顶脖子、别反弓腰。",
  },
  {
    id: "quads",
    title: "扶墙提脚",
    area: "大腿前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "两膝靠拢，脚跟靠臀",
    safetyNote: "站直不挺腰。",
    cue: "扶稳站直，提住同侧脚踝，脚跟轻靠臀部。",
    steps: [
      "一手扶墙或柱子站稳，支撑腿踩实，膝盖微松。",
      "另一腿向后屈膝，同侧手握脚踝，两膝靠拢朝下。",
      "大腿前侧有轻微拉扯感即可，保持约 30 秒后换边。",
    ],
    avoid: "别硬拽脚、别挺腰。",
  },
  {
    id: "hamstrings",
    title: "勾脚拉腿后",
    area: "大腿后侧",
    seconds: 30,
    sides: 2,
    memoryCue: "前脚勾起，臀往后坐",
    safetyNote: "背放直，膝微弯。",
    cue: "前脚跟着地勾起脚尖，背挺直微微前倾。",
    steps: [
      "站稳后一脚向前迈半步，脚跟着地、脚尖勾起，后腿微弯。",
      "双手轻放后腿上，背挺直从胯部微微前倾。",
      "前腿后侧有拉扯感就停，稳约 30 秒后换边。",
    ],
    avoid: "膝盖别绷死、别弓背硬摸脚。",
  },
  {
    id: "glutes",
    title: "坐姿翘四字",
    area: "臀部",
    seconds: 30,
    sides: 2,
    memoryCue: "脚踝搭腿，挺背前倾",
    safetyNote: "不压膝盖。",
    cue: "坐稳把脚踝搭在另一条大腿上，上身微微前倾。",
    steps: [
      "坐稳在凳子上，一脚踩地，另一脚踝搭在对侧大腿上。",
      "双手轻扶腿，背打直微微前倾，感受臀部拉开。",
      "正常呼吸稳约 30 秒，慢慢坐直换边。",
    ],
    avoid: "别按压膝盖；髋部术后或不适时跳过。",
  },
  {
    id: "calves",
    title: "推墙踩脚跟",
    area: "小腿后侧",
    seconds: 30,
    sides: 2,
    memoryCue: "后腿伸直，脚跟踩实",
    safetyNote: "脚尖朝前，后跟不离地。",
    cue: "双手扶墙，后脚跟踩死地面，身体慢慢往前靠。",
    steps: [
      "双手扶墙，双脚前后迈开，脚尖朝前，后脚跟踩实。",
      "前膝慢慢弯一点，后腿伸直，身体轻轻前移。",
      "小腿后侧有拉扯感即可，保持约 30 秒后换边。",
    ],
    avoid: "别弹动、后脚跟别抬起。",
  },
  {
    id: "standingHip",
    title: "站姿弓步拉髋",
    area: "髋前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "收腹夹臀，重心前移",
    safetyNote: "身子直立不塌腰，无需跪地。",
    cue: "平地大步站姿弓步，上身直立，夹紧后侧臀部微微前移。",
    steps: [
      "平地前后大步站开，前膝微弯，后腿向后伸直、脚跟自然抬起。",
      "双手叉腰或一手轻扶立柱，上身直立、腹部轻收。",
      "后侧臀部轻夹，骨盆微微前送，感受后腿髋前拉开，稳约 30 秒换边。",
    ],
    avoid: "不用跪地，别塌腰后仰。",
  },
];

const mediaAssets: Record<string, { src: string; poster: string; original?: { source: string; reference: string } }> = {
  wallThumb: {
    src: "/exercise-media/wall-thumb-up.gif",
    poster: "/exercise-media/wall-thumb-up.jpg",
    original: {
      source: "/exercise-media/wall-thumb-up.gif",
      reference: "https://hr.umich.edu/sites/default/files/back-care-booklet-neck-torso.pdf",
    },
  },
  chestFront: {
    src: "/exercise-media/standing-chest-motion-v1.gif",
    poster: "/exercise-media/standing-chest-motion-v1.jpg",
    original: {
      source: "/exercise-media/standing-stretches-animations.md#chest",
      reference: "https://chopib.staywellsolutionsonline.com/Bedside/22%2C36718",
    },
  },
  wallLat: {
    src: "/exercise-media/1405-chfnQnM.gif",
    poster: "/exercise-media/1405-chfnQnM.jpg",
  },
  back: {
    src: "/exercise-media/1365-GSDioYu.gif",
    poster: "/exercise-media/1365-GSDioYu.jpg",
  },
  wallBiceps: {
    src: "/exercise-media/wall-biceps-stretch.gif",
    poster: "/exercise-media/wall-biceps-stretch.jpg",
    original: {
      source: "/exercise-media/wall-biceps-stretch.gif",
      reference: "https://hr.umich.edu/sites/default/files/back-care-booklet-neck-torso.pdf#page=8",
    },
  },
  shoulder: {
    src: "/exercise-media/0669-xifhB5W.gif",
    poster: "/exercise-media/0669-xifhB5W.jpg",
  },
  triceps: {
    src: "/exercise-media/0643-Z5YStHW.gif",
    poster: "/exercise-media/0643-Z5YStHW.jpg",
  },
  quads: {
    src: "/exercise-media/standing-quads-motion-v2.gif",
    poster: "/exercise-media/standing-quads-motion-v2.jpg",
    original: {
      source: "/exercise-media/standing-quads-animation.md",
      reference: "https://hw.qld.gov.au/physical-activity/standing-quadriceps-stretch/",
    },
  },
  hamstrings: {
    src: "/exercise-media/standing-hamstrings-motion-v1.gif",
    poster: "/exercise-media/standing-hamstrings-motion-v1.jpg",
    original: {
      source: "/exercise-media/standing-stretches-animations.md#hamstrings",
      reference: "https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/stretching-exercises",
    },
  },
  glutes: {
    src: "/exercise-media/2567-QY39eBr.gif",
    poster: "/exercise-media/2567-QY39eBr.jpg",
  },
  calves: {
    src: "/exercise-media/1377-m0tCHqc.gif",
    poster: "/exercise-media/1377-m0tCHqc.jpg",
  },
  standingHip: {
    src: "/exercise-media/standing-hip-flexor-motion-v1.gif",
    poster: "/exercise-media/standing-hip-flexor-motion-v1.jpg",
    original: {
      source: "/exercise-media/standing-stretches-animations.md#hip-flexor",
      reference: "https://www.wwl.nhs.uk/media/.leaflets/65782f3d32ba36.26336801.pdf",
    },
  },
};

function copyStretch(item: BaseStretch, options: { mediaEnabled?: boolean }): StretchItem {
  const asset = mediaAssets[item.id];
  const fileName = asset.src.split("/").pop() || "";
  const media = {
    src: asset.src,
    poster: asset.poster,
    alt: `${item.title}动作示范`,
    attribution: asset.original ? "原创动作示意" : "© Gym visual · ExerciseDB",
    attributionUrl: asset.original ? asset.original.reference : "https://gymvisual.com/",
    sourceUrl: asset.original
      ? asset.original.source
      : `https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/${fileName}`,
  };
  return {
    ...item,
    steps: [...item.steps],
    media: options.mediaEnabled ? media : null,
  };
}

export function getAllStretches(options: { mediaEnabled?: boolean } = {}): StretchItem[] {
  return stretches.map((item) => copyStretch(item, options));
}

const warmups: WarmupItem[] = [
  {
    id: "chest-opening",
    title: "动态扩胸",
    area: "胸部、肩部",
    suitableFor: ["练胸前", "练肩前"],
    repetitions: "10–15 次",
    tempo: "开合各约 2 秒",
    breathing: "打开吸气，合拢呼气",
    memoryCue: "手臂慢开合，肩放松，腰不顶。",
    safetyNote: "不甩臂；肩痛或卡住就停。",
    cue: "手臂缓慢打开再合拢，不甩动、不憋气。",
    steps: [
      "双脚站稳，膝盖微弯，双臂向前伸到舒服的高度。",
      "手臂向两侧缓慢打开，胸口自然展开，不挺腰硬撑。",
      "双臂再向前合拢，轻松重复 10–15 次，不长时间停住。",
    ],
    avoid: "不追求手臂往身后甩的幅度；肩部疼痛或卡住时停止。",
    media: {
      src: "/exercise-media/1167-3uj0Ozg.gif",
      poster: "/exercise-media/1167-3uj0Ozg.jpg",
      alt: "动态扩胸动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1167-3uj0Ozg.gif",
    },
  },
  {
    id: "shoulder-rotation",
    title: "轻哑铃肩外旋",
    area: "肩袖、肩关节活动",
    suitableFor: ["练胸前", "练背前", "练肩前"],
    repetitions: "每侧 8–10 次",
    tempo: "上转、回落各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "大臂稳，前臂转，重量轻一点。",
    safetyNote: "只用轻哑铃或水瓶，不耸肩、不顶腰；不硬转到最大幅度。",
    cue: "手肘弯曲约 90 度，轻握哑铃，前臂缓慢向上转再回落。",
    steps: [
      "双脚站稳、腹部轻收，一手握轻哑铃或水瓶，上臂向侧面抬到舒服的高度，另一手自然扶髋。",
      "持哑铃一侧手肘弯曲约 90 度并尽量保持位置，前臂缓慢向上旋转，幅度以肩部舒适为准。",
      "再慢慢回落，每侧重复 8–10 次；感觉吃力就减轻重量或停下，不追求发热酸胀。",
    ],
    avoid: "不用大重量，不耸肩、不反弓腰；不要硬转到最大幅度，疼痛或卡住时停止。",
    media: {
      src: "/exercise-media/0864-x306lCW.gif",
      poster: "/exercise-media/0864-x306lCW.jpg",
      alt: "轻哑铃肩外旋动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/0864-x306lCW.gif",
    },
  },
  {
    id: "leg-squat",
    title: "徒手小幅蹲起",
    area: "髋、膝、臀腿活动",
    suitableFor: ["练腿前"],
    repetitions: "6–8 次",
    tempo: "下蹲、站起各约 2 秒",
    breathing: "下蹲吸气，站起呼气",
    memoryCue: "臀后移，浅浅蹲，踩稳再站直。",
    safetyNote: "膝盖跟着脚尖走，疼痛就停。",
    cue: "臀部稍向后，只蹲一点，再踩稳站直。",
    steps: [
      "双脚与肩同宽，脚掌踩实地面，双手向前伸，必要时轻扶稳固支撑。",
      "臀部稍向后送，膝盖与脚尖同向，只做小幅下蹲，不追求动图里的深度。",
      "脚跟踩稳后缓慢站直，轻松做 6–8 次，不加重量、不蹲到腿酸。",
    ],
    avoid: "不要弹震、跳起或膝盖内扣；不适时减小幅度，疼痛时停止。",
    media: {
      src: "/exercise-media/3119-75Bgtjy.gif",
      poster: "/exercise-media/3119-75Bgtjy.jpg",
      alt: "徒手蹲起动作路线示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/3119-75Bgtjy.gif",
      approximate: true,
      note: "动图演示蹲起路线，热身只做小幅，不追求蹲深。",
    },
  },
  {
    id: "calf-raise",
    title: "站姿提踵",
    area: "小腿、踝关节活动",
    suitableFor: ["练腿前", "跑步前"],
    repetitions: "8–10 次",
    tempo: "抬起、落下各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "扶稳一起踮，慢慢落回地。",
    safetyNote: "不加重、不弹跳；踝部或跟腱痛就停。",
    cue: "扶稳、双脚一起踮起，再缓慢落下。",
    steps: [
      "站在平地上，双脚与髋同宽，轻扶墙面或稳固扶手保持平衡。",
      "两侧脚跟缓慢抬起，把重心移到前脚掌，膝盖不锁死。",
      "脚跟再轻轻落回地面，轻松重复 8–10 次，不加重量、不站台阶。",
    ],
    avoid: "不要快速弹跳或只用一条腿硬撑；踝部或跟腱疼痛时停止。",
    media: {
      src: "/exercise-media/1373-bJYHBIN.gif",
      poster: "/exercise-media/1373-bJYHBIN.jpg",
      alt: "站姿提踵动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1373-bJYHBIN.gif",
    },
  },
  {
    id: "ankle-circles",
    title: "扶稳踝绕环",
    area: "踝关节活动",
    suitableFor: ["练腿前", "跑步前"],
    repetitions: "每侧顺逆各 5 圈",
    tempo: "每圈约 2–3 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "扶稳身，转脚踝，小圈慢慢画。",
    safetyNote: "膝盖不跟着扭；站不稳就坐着做。",
    cue: "扶稳身体，只让脚踝缓慢画小圈。",
    steps: [
      "站在稳固支撑旁，双手扶稳，一只脚轻轻抬离地面，上身保持稳定。",
      "只转动脚踝，顺时针、逆时针各慢慢画 5 个小圈，不用力甩脚。",
      "脚放回地面后换另一侧；单脚站不稳时，可以坐在稳固椅子上做。",
    ],
    avoid: "不要让膝盖和身体跟着扭转；踝部疼痛时停止。",
    media: {
      src: "/exercise-media/1368-uL9CsKm.gif",
      poster: "/exercise-media/1368-uL9CsKm.jpg",
      alt: "踝关节绕环动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1368-uL9CsKm.gif",
    },
  },
  {
    id: "standing-archer",
    title: "站姿弓箭转体",
    area: "上背、肩部活动",
    suitableFor: ["练背前", "练肩前", "全身训练前"],
    repetitions: "每侧 6–8 次",
    tempo: "转体、回正各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "手臂前伸，躯干慢转，骨盆朝前。",
    safetyNote: "不甩臂、不扭腰；肩背疼痛或卡住就停。",
    cue: "双臂前伸，躯干缓慢左右转动，像轻轻拉开弓。",
    steps: [
      "双脚与肩同宽站稳，膝盖微弯，双臂向前伸到肩部下方舒服的高度。",
      "保持骨盆尽量朝前，躯干缓慢向一侧转动，双臂像拉弓一样一前一后打开。",
      "缓慢回正后换另一侧，各做 6–8 次，不追求转动幅度。",
    ],
    avoid: "不要甩臂、扭腰或屏住呼吸；肩部、背部疼痛或卡住时停止。",
    media: {
      src: "/exercise-media/3669-JF8AkMX.gif",
      poster: "/exercise-media/3669-JF8AkMX.jpg",
      alt: "站姿弓箭转体动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/3669-JF8AkMX.gif",
    },
  },
  {
    id: "wrist-circles",
    title: "手腕绕环",
    area: "手腕、前臂活动",
    suitableFor: ["练胸前", "练背前"],
    repetitions: "顺逆各 8 圈",
    tempo: "每圈约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "手臂伸稳，手腕慢转，手指轻握。",
    safetyNote: "不甩手腕、不握死拳；手腕痛或麻木就停。",
    cue: "屈肘让前臂伸稳，只让手腕缓慢画圈。",
    steps: [
      "双脚站稳，双肘弯曲，前臂向前伸到舒服的位置，双手放松。",
      "保持前臂稳定，双手手腕同时缓慢顺时针画圈，不甩动。",
      "做 8 圈后换逆时针再做 8 圈，手指不要握得过紧。",
    ],
    avoid: "不要快速甩腕或握死拳；手腕疼痛、麻木或刺痛时停止。",
    media: {
      src: "/exercise-media/1428-2zNKRUB.gif",
      poster: "/exercise-media/1428-2zNKRUB.jpg",
      alt: "手腕绕环动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1428-2zNKRUB.gif",
    },
  },
  {
    id: "leg-curl",
    title: "站姿单腿屈膝",
    area: "大腿后侧、膝关节活动",
    suitableFor: ["练腿前", "跑步前", "全身训练前"],
    repetitions: "每侧 8 次",
    tempo: "屈膝、放下各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "扶稳站直，脚跟轻抬，慢慢放下。",
    safetyNote: "可扶墙保持平衡，不踢高、不甩腿；膝痛就停。",
    cue: "站稳后让一侧脚跟缓慢靠近臀部，再轻轻放回地面。",
    steps: [
      "双脚与髋同宽站稳，可轻扶墙面或稳固支撑，身体保持直立。",
      "一侧脚跟缓慢向臀部方向抬起，膝盖自然朝下，不追求抬得很高。",
      "慢慢放回地面后换边，各做 8 次；站不稳时减小动作幅度。",
    ],
    avoid: "不要甩腿、踢高或支撑腿膝盖锁死；膝部疼痛或站不稳时停止。",
    media: {
      src: "/exercise-media/0795-C5jncD2.gif",
      poster: "/exercise-media/0795-C5jncD2.jpg",
      alt: "站姿单腿屈膝动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/0795-C5jncD2.gif",
    },
  },
  {
    id: "hip-abduction",
    title: "站姿侧抬腿",
    area: "髋部、臀部外侧",
    suitableFor: ["练腿前", "全身训练前"],
    repetitions: "每侧 6–8 次",
    tempo: "抬腿、收回各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "身体站直，脚尖朝前，侧抬一点。",
    safetyNote: "可轻扶墙保持平衡；不甩腿、不侧倒身体。",
    cue: "一只腿缓慢向侧面抬起一点，再慢慢收回。",
    steps: [
      "站在稳固支撑旁，必要时一手轻扶，支撑腿膝盖保留一点弯曲。",
      "另一只脚的脚尖朝前，腿向侧面缓慢抬起一点，骨盆不跟着转、上身不侧倒。",
      "慢慢收回，先做一侧 6–8 次再换边；不加重量，不做成快速踢腿。",
    ],
    avoid: "不要甩腿、踢高或用上身侧倒代偿；髋部疼痛或站不稳时停止。",
    media: {
      src: "/exercise-media/1427-mQ1tBXn.gif",
      poster: "/exercise-media/1427-mQ1tBXn.jpg",
      alt: "站姿侧抬腿动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1427-mQ1tBXn.gif",
    },
  },
  {
    id: "pelvic-tilt",
    title: "站姿骨盆前后倾",
    area: "骨盆、下背部活动",
    suitableFor: ["练腿前", "全身训练前"],
    repetitions: "8–10 次",
    tempo: "前倾、回正各约 2 秒",
    breathing: "自然呼吸，不憋气",
    memoryCue: "膝盖微弯，骨盆轻动，腰部不塌。",
    safetyNote: "动作小幅缓慢，不甩腰、不追求幅度；腰痛就停。",
    cue: "双手扶髋，腹部轻收，骨盆小幅前后转动。",
    steps: [
      "双脚与肩同宽站稳，膝盖微弯，双手轻放髋部。",
      "腹部轻收，让骨盆小幅向前、向后转动，感受下背部自然活动。",
      "缓慢回到中立位置，重复 8–10 次，不甩腰、不做到疲劳。",
    ],
    avoid: "不要快速甩腰、塌腰或追求最大幅度；腰部疼痛或不适时停止。",
    media: {
      src: "/exercise-media/1364-cuKYxhu.gif",
      poster: "/exercise-media/1364-cuKYxhu.jpg",
      alt: "站姿骨盆前后倾动作示范",
      attribution: "© Gym visual · ExerciseDB",
      attributionUrl: "https://gymvisual.com/",
      sourceUrl: "https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/1364-cuKYxhu.gif",
    },
  },
];

export function getWarmups(options: { mediaEnabled?: boolean } = {}): WarmupItem[] {
  return warmups.map((item) => ({
    ...item,
    steps: [...item.steps],
    suitableFor: [...item.suitableFor],
    media: options.mediaEnabled && item.media ? { ...item.media } : null,
  }));
}

const workoutWarmupPlans: Record<string, string[]> = {
  push: ["chest-opening", "shoulder-rotation", "wrist-circles"],
  pull: ["standing-archer", "shoulder-rotation", "wrist-circles"],
  legs: ["leg-squat", "hip-abduction", "calf-raise"],
  shoulder: ["chest-opening", "standing-archer", "shoulder-rotation"],
  fullbody: ["leg-squat", "chest-opening", "standing-archer"],
  matFlow1: ["ankle-circles", "leg-squat", "leg-curl"],
  matFlow2: ["hip-abduction", "standing-archer", "wrist-circles"],
  matFlow3: ["chest-opening", "shoulder-rotation", "ankle-circles"],
  matFlow4: ["ankle-circles", "leg-curl", "calf-raise"],
  matFlow5: ["ankle-circles", "calf-raise"],
};

export function getWorkoutWarmups(
  workout?: Partial<PlanWorkout> | null,
  options: { mediaEnabled?: boolean } = {},
): WarmupItem[] {
  if (!workout || workout.type === "recovery" || !workout.key) return [];
  const ids = workoutWarmupPlans[workout.key];
  if (!Array.isArray(ids)) return [];
  const items = getWarmups(options);
  return ids.map((id) => items.find((item) => item.id === id)).filter((item): item is WarmupItem => Boolean(item));
}

const workoutStretchPlans: Record<string, string[]> = {
  push: ["wallThumb", "chestFront", "triceps"],
  pull: ["wallLat", "back", "wallBiceps"],
  legs: ["quads", "hamstrings", "glutes"],
  shoulder: ["wallThumb", "shoulder", "back"],
  fullbody: ["wallThumb", "wallLat", "quads"],
  matFlow1: ["quads", "hamstrings", "calves"],
  matFlow2: ["triceps", "wallBiceps", "standingHip"],
  matFlow3: ["chestFront", "wallLat", "calves"],
  matFlow4: ["quads", "standingHip", "calves"],
  matFlow5: ["wallLat", "standingHip"],
};

const rules: Array<{ match: RegExp; ids: string[] }> = [
  { match: /俯卧撑|卧推|推胸|哑铃飞鸟|夹胸|绳索飞鸟/, ids: ["wallThumb", "chestFront"] },
  { match: /下拉|划船|直臂下压/, ids: ["wallLat", "back"] },
  { match: /推肩|侧平举|俯身飞鸟|坐姿哑铃反向飞鸟|单臂扶凳反向飞鸟|肩部触碰|平板支撑交替抬手/, ids: ["wallThumb", "shoulder"] },
  { match: /绳索下压|三头/, ids: ["triceps"] },
  { match: /弯举|屈腕|握力/, ids: ["wallBiceps"] },
  { match: /深蹲|箭步蹲|弓步蹲|伸腿|屈膝/, ids: ["quads", "hamstrings", "standingHip"] },
  { match: /硬拉|臀桥|臀腿拉伸/, ids: ["hamstrings"] },
  { match: /跑步|慢跑|快走|慢走|椭圆机|提踵|踝绕环/, ids: ["hamstrings", "calves"] },
  { match: /单车|骑行|骑车|轻松骑/, ids: ["quads", "standingHip"] },
  { match: /^全身拉伸$/, ids: stretches.map((item) => item.id) },
];

export function getWorkoutStretches(
  workout?: Partial<PlanWorkout> | null,
  options: { mediaEnabled?: boolean } = {},
): StretchItem[] {
  if (!workout || workout.type === "recovery") return [];
  const plannedIds = workout.key ? workoutStretchPlans[workout.key] : undefined;
  if (Array.isArray(plannedIds)) {
    return plannedIds
      .map((id) => stretches.find((item) => item.id === id))
      .filter((item): item is BaseStretch => Boolean(item))
      .map((item) => copyStretch(item, options));
  }
  const ids = new Set<string>();
  const names = (workout.exercises || []).map((exercise) => String(exercise.name || ""));
  names.forEach((name) =>
    rules.forEach((rule) => {
      if (rule.match.test(name)) rule.ids.forEach((id) => ids.add(id));
    }),
  );
  return stretches
    .filter((item) => ids.has(item.id))
    .slice(0, 3)
    .map((item) => copyStretch(item, options));
}

export function getHoldSeconds(items: StretchItem[] = []): number {
  return items.reduce((total, item) => total + item.seconds * item.sides, 0);
}

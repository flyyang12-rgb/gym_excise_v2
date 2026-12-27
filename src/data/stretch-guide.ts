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
    id: "chest",
    title: "扶凳开胸拉伸",
    area: "胸部",
    seconds: 30,
    sides: 1,
    memoryCue: "双手扶稳，臀往后，胸轻沉。",
    safetyNote: "扶的凳子要稳；别塌腰、别耸肩，肩前侧疼就停。",
    cue: "双手扶稳，臀部往后坐，胸口有轻轻拉开的感就行。",
    steps: [
      "双手扶住稳固的凳背或栏杆，双脚踩稳，膝盖稍微放松。",
      "臀部慢慢往后坐，手臂往前伸、胸口轻轻下沉，腰背放平。",
      "胸前有轻微拉扯感就停住，稳约 30 秒，再慢慢站直。",
    ],
    avoid: "别扶会滑动或折叠的物件；别塌腰耸肩，肩前侧疼就停。",
  },
  {
    id: "back",
    title: "站姿前伸拉背",
    area: "上背部",
    seconds: 30,
    sides: 1,
    memoryCue: "双手往前推，背展开，肩放低。",
    safetyNote: "别低头硬拽，也别用腰往后顶；肩颈腰疼就停。",
    cue: "双手往前推，让上背轻轻拉开，肩膀放松。",
    steps: [
      "双脚和胯差不多宽站稳，膝盖微弯，双手在胸前扣住。",
      "双手慢慢往前推，上背自然弓开，背上部有轻微拉扯感就停。",
      "脖子放松、正常呼吸，稳约 30 秒后慢慢松手。",
    ],
    avoid: "别耸肩、别低头硬拉、别用腰后顶；肩颈或腰疼就停。",
  },
  {
    id: "shoulder",
    title: "横抱臂拉伸",
    area: "肩后侧",
    seconds: 30,
    sides: 2,
    memoryCue: "手臂横过胸，肩放低，轻拉近。",
    safetyNote: "扶上臂，别压手肘；别耸肩、别扭身。",
    cue: "另一只手扶住上臂，轻轻拉近胸口。",
    steps: [
      "站稳或坐稳，肩膀放松，一只手横过胸前。",
      "另一只手扶住上臂往里轻拉，避开手肘关节。",
      "肩后侧有拉扯感就行，稳约 30 秒后换边。",
    ],
    avoid: "别耸肩、别扭身，也别硬拉到疼。",
  },
  {
    id: "triceps",
    title: "头顶屈肘拉伸",
    area: "大臂后侧、三头肌",
    seconds: 30,
    sides: 2,
    memoryCue: "手放脑后，轻扶肘，腰别顶。",
    safetyNote: "别按脖子，别硬压手肘；肩膀不舒服就跳过。",
    cue: "一手放到脑后，另一手轻扶手肘，不低头、不顶腰。",
    steps: [
      "站稳或坐稳，抬起一只手，屈肘把手放到后背上方。",
      "另一只手轻扶抬起的手肘，大臂后侧有轻微拉扯感就行。",
      "正常呼吸稳约 30 秒，慢慢松开再换边。",
    ],
    avoid: "别拉脖子、别挺腰、别硬压手肘；肩不舒服就跳过。",
  },
  {
    id: "quads",
    title: "扶稳站姿拉腿前侧",
    area: "大腿前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "一手扶稳，一手提脚，两膝靠拢。",
    safetyNote: "身子站直不挺腰；够不到脚或膝盖疼就跳过。",
    cue: "扶稳站直，提住同侧脚踝，脚跟轻轻往臀部靠。",
    steps: [
      "侧身站在墙边或扶手旁，一手扶稳，支撑腿踩实，膝盖微松。",
      "另一条腿向后屈膝，同侧手握脚踝，两膝尽量靠拢朝下。",
      "大腿前侧有轻微拉扯感就行，稳约 30 秒，轻放后换边。",
    ],
    avoid: "别硬拽脚、别把膝盖往后掰、别挺腰；够不到脚、站不稳或膝盖疼就跳过。",
  },
  {
    id: "hamstrings",
    title: "站姿勾脚拉腿后侧",
    area: "大腿后侧",
    seconds: 30,
    sides: 2,
    memoryCue: "脚跟着地，身微前倾，背不弓。",
    safetyNote: "膝盖微弯，不用去摸脚尖；发麻或刺痛就停。",
    cue: "上身直着微微前倾，别弓背硬摸脚。",
    steps: [
      "站稳后一脚向前迈半步，脚跟着地、脚尖勾起，后腿微弯。",
      "双手轻放后腿上，背挺直微微前倾，前腿后侧有拉扯感就停。",
      "不用碰脚尖，正常呼吸稳约 30 秒，慢慢站直换边。",
    ],
    avoid: "膝盖别绷死，别弓背、别来回压；发麻或刺痛就停。",
  },
  {
    id: "glutes",
    title: "坐姿搭腿拉臀",
    area: "臀部",
    seconds: 30,
    sides: 2,
    memoryCue: "脚踝搭腿，身微前倾，不压膝。",
    safetyNote: "膝、髋、腰疼就跳过；髋关节置换术后不做。",
    cue: "脚踝搭在另一条大腿上，上身微微前倾，别压膝盖。",
    steps: [
      "坐稳在椅子上，一脚踩地，另一侧脚踝搭在对侧大腿上，避开膝盖。",
      "双手轻扶腿，腰背放直微微前倾，臀部有轻微拉扯感就停。",
      "正常呼吸稳约 30 秒，慢慢坐直放腿换边。",
    ],
    avoid: "别压膝盖，不用硬往下弯；膝、髋、腰疼就跳过，髋关节置换术后不做。",
  },
  {
    id: "calves",
    title: "扶墙弓步拉伸",
    area: "小腿",
    seconds: 30,
    sides: 2,
    memoryCue: "前膝微弯，后跟踩实，慢前移。",
    safetyNote: "后脚跟别离地，脚尖朝前，别上下弹。",
    cue: "后脚跟踩死地面，身体慢慢往前靠。",
    steps: [
      "双手扶墙，双脚前后迈开，脚尖都朝前，后脚跟踩实。",
      "前膝慢慢弯一点，后腿伸直，身体轻轻往前靠。",
      "小腿后侧有轻微拉扯感就行，稳约 30 秒后换边。",
    ],
    avoid: "别来回弹、别撇脚掌，后脚跟别抬起来。",
  },
  {
    id: "lats",
    title: "站姿侧腰拉伸",
    area: "背阔肌、侧腰",
    seconds: 30,
    sides: 2,
    memoryCue: "一手轻放头侧，慢慢侧弯，别拉脖子。",
    safetyNote: "别甩腰、不求弯太深；肩或腰不舒服就停。",
    cue: "一手轻放头侧，另一手自然下垂，上身往垂手那边慢慢侧弯。",
    steps: [
      "双脚和肩同宽站稳，膝盖微弯，一手轻放头侧，另一手垂在身旁。",
      "胯朝前不动，上身往垂手那边慢慢侧弯，别前趴也别后仰。",
      "侧腰有轻微拉扯感就行，稳约 30 秒，回正后换边。",
    ],
    avoid: "别猛甩腰、别扭胯、别硬压手臂；肩或腰疼就停。",
  },
  {
    id: "chestFront",
    title: "扶墙单臂开胸",
    area: "胸部、肩前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "前臂贴墙，身微外转，肩放低。",
    safetyNote: "手肘别高于肩，别挺腰；肩前侧疼就停。",
    cue: "前臂轻贴墙边，身体慢慢向外转一点，胸前轻拉就行。",
    steps: [
      "侧身站在墙边或门框旁，屈肘约直角，前臂贴稳，肘别高过肩。",
      "双脚踩稳，身体慢慢往反方向转一点，肩膀放松、不挺腰。",
      "胸前有轻微拉扯感就行，稳约 30 秒，转回后换边。",
    ],
    avoid: "别猛转身、别顶肩关节；支撑不稳或肩前侧疼就停。",
  },
  {
    id: "forearm",
    title: "侧向屈腕拉伸",
    area: "前臂、手腕",
    seconds: 30,
    sides: 2,
    memoryCue: "手臂伸稳，手腕轻弯，别猛掰。",
    safetyNote: "拉到轻微牵拉感就行；手腕疼或发麻就停。",
    cue: "一只手伸稳，另一只手轻带手腕，别甩、别硬掰。",
    steps: [
      "站稳后一只手向侧前方伸到舒服的高度，掌心朝下。",
      "另一只手轻握这只手，慢慢把手腕往舒服的方向弯一点。",
      "前臂有轻微拉扯感就行，稳约 30 秒，放松后换边。",
    ],
    avoid: "别硬掰手指或压手肘；手腕疼、发麻或刺痛就停。",
  },
  {
    id: "hipFlexor",
    title: "低台阶弓步拉髋前侧",
    area: "髋前侧、大腿前侧",
    seconds: 30,
    sides: 2,
    memoryCue: "前脚踩稳，身站直，轻轻前移。",
    safetyNote: "只踩稳固的低台阶；没合适台阶就跳过，别塌腰。",
    cue: "前脚踩稳低台阶，身体直着轻轻前移，后腿根部有拉感就行。",
    steps: [
      "一只脚踩上稳固的低台阶，另一只脚踩在后面地上，手轻扶前腿。",
      "收一点肚子，身体直着轻轻往前移，后腿自然拉开，不塌腰。",
      "后侧大腿根前面有轻微拉扯感就行，稳约 30 秒，收回换边。",
    ],
    avoid: "不用跪地，别弓太深、别往前顶腰；膝、髋或腰疼就停。",
  },
];

const mediaFiles: Record<string, string> = {
  chest: "1405-chfnQnM",
  back: "1365-GSDioYu",
  shoulder: "0669-xifhB5W",
  triceps: "0643-Z5YStHW",
  quads: "standing-quads-motion-v2",
  hamstrings: "standing-hamstrings-motion-v1",
  glutes: "2567-QY39eBr",
  calves: "1377-m0tCHqc",
  lats: "0794-1jXLYEw",
  chestFront: "standing-chest-motion-v1",
  forearm: "0721-UtmIqcI",
  hipFlexor: "standing-hip-flexor-motion-v1",
};

const originalAnimations: Record<string, { source: string; reference: string }> = {
  quads: {
    source: "/exercise-media/standing-quads-animation.md",
    reference: "https://hw.qld.gov.au/physical-activity/standing-quadriceps-stretch/",
  },
  hamstrings: {
    source: "/exercise-media/standing-stretches-animations.md#hamstrings",
    reference: "https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/stretching-exercises",
  },
  chestFront: {
    source: "/exercise-media/standing-stretches-animations.md#chest",
    reference: "https://chopib.staywellsolutionsonline.com/Bedside/22%2C36718",
  },
  hipFlexor: {
    source: "/exercise-media/standing-stretches-animations.md#hip-flexor",
    reference: "https://www.wwl.nhs.uk/media/.leaflets/65782f3d32ba36.26336801.pdf",
  },
};

function copyStretch(item: BaseStretch, options: { mediaEnabled?: boolean }): StretchItem {
  const file = mediaFiles[item.id];
  const originalAnimation = originalAnimations[item.id];
  const media = {
    src: `/exercise-media/${file}.gif`,
    poster: `/exercise-media/${file}.jpg`,
    alt: `${item.title}动作示范`,
    attribution: originalAnimation ? "原创动作示意 · 姿势参考" : "© Gym visual · ExerciseDB",
    attributionUrl: originalAnimation ? originalAnimation.reference : "https://gymvisual.com/",
    sourceUrl: originalAnimation
      ? originalAnimation.source
      : `https://github.com/MrZaKaRiA/exercises-dataset/blob/main/videos/${file}.gif`,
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
  push: ["chest", "triceps", "shoulder"],
  pull: ["back", "lats", "forearm"],
  legs: ["quads", "hamstrings", "glutes"],
  shoulder: ["shoulder", "triceps", "back"],
  fullbody: ["chest", "back", "quads"],
  matFlow1: ["quads", "hamstrings", "calves"],
  matFlow2: ["triceps", "forearm", "calves"],
  matFlow3: ["chestFront", "back", "calves"],
  matFlow4: ["quads", "hipFlexor", "calves"],
  matFlow5: ["quads", "calves"],
};

const rules: Array<{ match: RegExp; ids: string[] }> = [
  { match: /俯卧撑|卧推|推胸|哑铃飞鸟|夹胸|绳索飞鸟/, ids: ["chest", "shoulder"] },
  { match: /下拉|划船|直臂下压/, ids: ["back", "lats"] },
  { match: /推肩|侧平举|俯身飞鸟|坐姿哑铃反向飞鸟|单臂扶凳反向飞鸟|肩部触碰|平板支撑交替抬手/, ids: ["shoulder"] },
  { match: /绳索下压|三头/, ids: ["triceps"] },
  { match: /弯举|屈腕|握力/, ids: ["forearm"] },
  { match: /深蹲|箭步蹲|弓步蹲|伸腿|屈膝/, ids: ["quads", "hamstrings", "hipFlexor"] },
  { match: /硬拉|臀桥|臀腿拉伸/, ids: ["hamstrings"] },
  { match: /跑步|慢跑|快走|慢走|椭圆机|提踵|踝绕环/, ids: ["hamstrings", "calves"] },
  { match: /单车|骑行|骑车|轻松骑/, ids: ["quads", "calves"] },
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

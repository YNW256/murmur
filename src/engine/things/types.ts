import type * as T from "three";
import type { Lump } from "../kit/clay";
import type { Habit } from "../life/habit-types";
import type { Wear } from "../kit/wear";
import type { Lot } from "./lot";

/** 远近三级：0 凑近看，1 几米外，2 远处 */
export type Detail = 0 | 1 | 2;
export type Values = Record<string, number | string | boolean>;

/**
 * 一件东西上的部位。参数卡按它分格，点到哪一块就翻到哪一格：
 * 整体、墙、屋顶、门窗、木架和装饰、树冠、枝干、花果、石面、脚边、灯光、水、铺满
 */
export type Zone =
  | "whole"
  | "wall"
  | "roof"
  | "open"
  | "trim"
  | "crown"
  | "trunk"
  | "flower"
  | "surface"
  | "base"
  | "lamp"
  | "water"
  | "lot";
/** 一个能调的数。界面、测试和试验台都从这里读。lot 是画成一圈、铺满以后才用得着的，面板里另外归一组 */
/** 要另一个选项选了这几样之一。or：这一条不满足，满足那一条也行（塔顶铺瓦，或者墙头盖了木廊，瓦的几个数就用得着） */
export type Need = {
  key: string;
  is: string[];
  /** 看的是一个数：比它大才算（藤爬出来了，才有花的颜色）。写了它就不看 is */ over?: number;
  or?: Need;
};
export type Knob = {
  lot?: boolean;
  /** 归哪个部位。不写就按名字猜，见 app/zones.ts */ zone?: Zone;
  /** 不常用，收在“更多”里 */ more?: boolean;
  /** 只有 key 选了这几样时才用得着（砖多大，选了砖才有用）。别的时候界面把它藏起来。写几条就是都要满足 */ needs?:
    Need | Need[];
  /** 和别的旋钮一起换：名字一样的用同一个骰子（叶子的深浅三色、桶身和桶箍），见 vary.ts */ tie?: string;
  /** 后来才加的旋钮：自己掷骰子，不占别人的号。不然插进来一个，后面的颜色、大小全跟着换，存过的场景就变样了 */ late?: boolean;
  /** 它前头去掉过几个旋钮：骰子照样空过去，道理和 late 一样 */ gone?: number;
} & (
  | {
      t: "num";
      key: string;
      name: string;
      min: number;
      max: number;
      step: number;
      at: number;
      u?: string;
      k?: number;
      d?: number;
      /** 每件各不相同：从几到几。写一个数就是上下各差这么多。见 vary.ts */ roam?:
        number | [lo: number, hi: number];
    }
  | {
      t: "col";
      key: string;
      name: string;
      at: string;
      /** 还会是哪几种颜色，重复写就是多抽几回 */ roam?: string[];
    }
  | { t: "tog"; key: string; name: string; at: boolean; /** 有几成是开着的 */ roam?: number }
  | {
      t: "sel";
      key: string;
      name: string;
      at: string;
      options: [string, string][];
      /** 每件各不相同：从哪几样里抽，重复写就是多抽几回 */ roam?: string[];
      /** 有图的预设（墙的料、屋顶的料）：每个选项的图在 assets/looks.json 的“looks:选项”，没有的（门、窗）用 ui/art 里画的 */ looks?: string;
      /** “混着”是跟着种子换的：第几号种子其实是哪一样。用得着哪些数，照它说的算 */ meant?(
        seed: number,
      ): string;
    }
);

/** 一种零件的样子。同一种零件在场上可以有很多个，只存一份网格 */
export type Piece = {
  /** 只要它不变，网格就不用重做 */ key: string;
  make(detail: Detail): Lump;
  /** 和 make 一样，做一段歇一下。整座房子要十几毫秒，一口气做完拖滑块会卡 */
  craft?(detail: Detail): Generator<void, Lump>;
  /** 是哪个部位。不写就看点到的那一块是什么料 */ zone?: Zone;
  /** 一道墙里几十块石头中的一块：石面省着磨，见 kit/wear.ts */ crowd?: boolean;
  /** 会转的（风车）：绕自己的 z 轴，风每走一米转多少弧度 */ spin?: number;
  /** 长在草里的：受光、投影、随风摆都和草、花一样，不照别的摆件那一套。见 material/things.ts 的 lawn */ lawn?: boolean;
  /** 嵌在地里的：只有一两厘米厚，投不出看得见的影子，投影那几遍就都不画它 */ flat?: boolean;
  /** 画在路面上的颜料：没有厚度，只把底下的地调深调浅，见 material/road-paint.ts。颜色写的是乘上几 */ paint?: boolean;
  /** 嵌在地里的、画在路面上的，而且只此一块（每块石板形状都不一样）：和别的拼成一张一起画，见 quilt.ts */ alone?: boolean;
  /** 从地里长出来的（缝里的小花）：脚下得有地。摆在地块边上时，伸到外面去的那几丛就不长 */ rooted?: boolean;
};
/** 藏在每一块矩阵里的两个数，着色器拆开来用 */
export type Skin = readonly [number, number];
/** 把第几号零件摆在哪。位置是相对地面的，y 是离地多高；lie 是要不要顺着坡躺下（石板要，树不要） */
export type Put = {
  piece: number;
  m: T.Matrix4;
  lie?: boolean;
  /** 深浅，1 是不变 */ tint?: number | [number, number, number];
  /** 石面的两个数：自己的运气（同一种零件摆好几块，花纹各不相同）和五个滑块，见 kit/wear.ts 的 wearOn。由 assets/rocky.ts 统一写上 */
  skin?: Skin;
  /**
   * 是第一件上的零件（屋顶上的瓦）：地面高低、远近换级都跟着第一件，不会各走各的。
   * 一长条的东西写 last：跟着排在它前面、离它最近的那件整的走，一间屋子的瓦只跟这一间
   */
  part?: boolean | "last";
  /** 本来和别的是一整块，为了单独会动才拆出来的：明暗照旧按离地多高算，拆不拆看着一样 */ split?: boolean;
  /** 比别的晚多少毫秒长出来：先立墙，再从檐口往上铺瓦 */ late?: number;
  /**
   * 它在这件东西里叫什么（第几间、哪一排、第几片）。形状、位置变了，名字没变，就还是那一块：
   * 从原处挪过去，不拆了重长
   */
  as?: string;
  /** 接着往前画、新盖出来的一间：刚冒头时的样子（贴在前一间的尾巴上，薄薄一片），从这里往前抽出来。不写就从一个点长大 */
  bud?: T.Matrix4;
  /** 碰到水怎么办。不写就沉到河床上；float 浮在水面；span 不理水，照岸上的高低算（桥、踏脚石） */
  wet?: "float" | "span";
  /** 已经照着门洞（Site.doors）切好了：碰到门洞的那一截，摆的时候就没有 */ fitted?: boolean;
  /** 是石头：坡陡的时候往下埋，低的那一侧也不露底。叠在上面的跟着底下那块一起沉 */ sinks?: boolean;
  /** 会让位：这里要是摆了桥、踏脚石、别的石头，它就不出来 */ shy?: boolean;
  /**
   * 单独会动的零件，见 engine/life：hang 挂着，原点在钩子上，碰到、刮风都会荡；
   * swing 也是挂着，但只能前后荡（秋千），前后是自己的 z；
   * door 是门扇，原点在门轴的脚下，球来了自己推开。
   * 下面几种都是硬的，只会整块转、整块挪：
   * vane 绕竖轴随便转，有风就跟着风（风向标）；disc 也是竖轴，不理风（唱片）；
   * wheel 绕自己的 z 轴转（车轮、辘轳）；tip 也绕自己的 z 轴，只在一个范围里翘（跷跷板），room 写半块板多长；
   * cap 长在杆子顶上的软盖子（蘑菇），原点在杆子顶，room 写盖子的半径；stalk 是托着它的杆子；
   * float 拴在地上、飘在空中的（气球）；strand 是拴它的绳：自己的 y 轴从地上的桩指到它身上，room 写绳有多长；
   * flame 是火苗，原点在火根，room 写火有多高；
   * rod 是一根细秆顶着一个沉的头（香蒲的蒲棒）：从根上弯，摆得慢、荡得开。原点在根上
   */
  joint?:
    | "hang"
    | "swing"
    | "door"
    | "vane"
    | "disc"
    | "wheel"
    | "tip"
    | "cap"
    | "stalk"
    | "float"
    | "strand"
    | "flame"
    | "rod";
  /** 挂着的有多沉：同样推一把，只荡开几分之一。吊桥的桥面写 3，手划过去轻轻一晃，不会像灯笼那样甩起来 */
  heavy?: number;
  /** 浮着的叶子占多大一圈，米：水里会让位的石头不从它身上穿出来。有脚的（船）不用写。会动的零件另有用处，见 joint */
  room?: number;
};

/** 脚下：草怎么让、怎么长，地面露多少土，球撞上去会怎样 */
export type Foot = {
  x: number;
  z: number;
  /** 占地的椭圆，两个半径，米；yaw 是椭圆的朝向 */ rx: number;
  rz: number;
  yaw?: number;
  /** 里面完全不长草，1 是一根都没有 */ clear?: number;
  /** 地方照样占着，草还是一直长到跟前 */ turfed?: boolean;
  /** 紧挨着的一圈草长高几成，0.4 就是高四成；负的是矮几成 */ lush?: number;
  /** 踩得多的地方草矮：里面和边上的草剪短几成，0.6 就是剩四成。和 clear: 0 一起用，就是一块矮草 */ trim?: number;
  /** 水边的草矮几成，草太高会把水挡住 */ low?: number;
  /** 边上露出一圈土，多宽，米 */ bare?: number;
  /** 脚下的暗，0 到 1 */ dark?: number;
  /** 圈里头连零星的草也不许有。水用的：草不能长到水面上 */ firm?: boolean;
  /** 属于会让位的那种小石头，见 Put.shy */ shy?: boolean;
  /** 一直铺到地块外面去的（路、水）：到了边上，垂下去的草帘也断开。别的东西只是站在边上，草帘不理它 */
  through?: boolean;
  /** 从上面架过去的，比如桥面：水里没有东西，不起水圈 */ over?: boolean;
  /** 是屋子的墙身，方的还是圆的：墙、篱笆、溪水照着它让，见 things/beside.ts */ hull?: "box" | "round";
  /** 是门口踩出来的那一块，自己的 +z 朝外 */ door?: boolean;
  /** 长在草里的灌木：枝叶铺开多大，米。草像让花那样让它，根部的暗也和花一样 */ leafy?: number;
};
/** 小草长哪种：混着、立着的宽叶、贴地的圆叶、带小花的；none 是不长 */
export type HerbLook = "mix" | "broad" | "round" | "bloom" | "none";
/** 一个椭圆：中心、两个半径、朝向 */
export type Oval = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  yaw?: number;
  /** 其实是方的：墙的一节。几节椭圆接起来，接头那里会凹进墙里，小草就从墙面上穿出来 */ boxy?: boolean;
};
/** 小草绕着什么长。椭圆，或者一串点连成的线；close 是首尾相接，里头不长。r 是线自己有多粗的一半 */
export type Hem = Oval | { line: [x: number, z: number][]; close?: boolean; r?: number };
/**
 * 一件东西对草场说的话：我脚边想长什么。到底长在哪、哪几丛高哪几丛矮，由草场去定（grass/herbs/sow.ts），
 * 所以挨着的几件会连成一片，水里、路上、别的东西底下都不会长
 */
export type Fringe = {
  /** 多密，1 是平常 */ many: number;
  /** 立着的长多高，1 是十三厘米 */ tall: number;
  /** 这一圈多宽，米 */ wide: number;
  look: HerbLook;
  /** 颜色。不写就用全局的 */ ink?: string;
  /** 绕着什么长。不写就是占地的那几只脚；boxy 是把脚当成方的一节一节 */ around?: Hem[];
  boxy?: boolean;
  /** 这里头不长：门口、台阶、门洞底下的路。旁边倒爱长一丛 */ gaps?: Oval[];
  /** 柱子、墙的两头：爱长一丛高的 */ posts?: { x: number; z: number }[];
  /** 点名要长一小丛的地方：石板缝里。k 是多大，up 是离地多高，shy 是碰到别的东西就不长 */ spots?: {
    x: number;
    z: number;
    k: number;
    up?: number;
    shy?: boolean;
  }[];
};
/** 一样东西的脚边默认长什么。写了它，就多出“小草密度、种类、高度、颜色”四个数，见 assets/fringe.ts */
export type Sown = {
  /** 默认多密、多高、长哪种 */ many?: number;
  tall?: number;
  look?: HerbLook;
  /** 一圈多宽，米，跟着东西的大小走 */ wide?: number;
  /** 绕着什么长。不写就是占地的那几只脚；摆的时候才知道的，写在 Laid.skirt 里 */
  around?(site: Site, v: Values, laid: Laid): Hem[] | undefined;
  /** 脚是一节一节的墙，见 Oval.boxy */ boxy?: boolean;
  /** 物件自己也要读那四个数（柱顶上冒出来的一丛） */ inner?: boolean;
};
/**
 * 一片水。形状是一串圆连起来的：溪水的圆顺着笔迹排，水塘是短短几个。
 * 几片水碰到一起会自己连成一片，见 engine/water。
 */
export type Pool = {
  beads: { x: number; z: number; r: number }[];
  /** 水流多快，米每秒，从第一个圆流向最后一个。0 是静水 */ flow: number;
  /** 最深处有多深、水面比岸低多少，米 */ deep: number;
  low: number;
  /** 岸线有多不齐，米 */ ragged: number;
  look: PoolLook;
  seed: number;
  /** 最后一个圆在地块外面：水顺着外沿弯下去，一直铺到边上。配着 Spill 用 */ spill?: boolean;
  /** 溪水在草坡上接出去的那一段，单独画在一张图上，拖着画近处的水时不用重算它 */ past?: boolean;
  /** past 的那段：每个圆那里水面多高，已经算好了 */ high?: number[];
  /** 画成一圈的湖：岸线围成的一圈（中间有岛就不止一圈）。有它就照它算，beads 只是把里面填满的圆，点选、量大小用 */
  shore?: [x: number, z: number][][];
  /** 湖让橡皮擦掉的地方：一道道粗线 */ wiped?: { r: number; points: [x: number, z: number][] }[];
  /** past 的那段：水是从那头流过来的。漫开时还是从地块边上往外漫 */ back?: boolean;
  /** 地块上的和接出去的在哪碰头 */ seams?: Seam[];
};
/** 两张水面的接缝：过了 (x, z)、往 (nx, nz) 那边归接出去的那张。r 是管多大一圈 */
export type Seam = { x: number; z: number; nx: number; nz: number; r: number };
export type PoolLook = {
  /** 浅处、深处、水纹 */ shallow: string;
  deep: string;
  line: string;
  /** 多清，看得见几成河床 */ clear: number;
  /** 水纹多少 */ ripple: number;
  /** 岸边和石头脚下的浅边多宽 */ foam: number;
  /** 倒影多清楚，多糊 */ mirror: number;
  blur: number;
  /** 从岸边往里，几层深浅分得多清楚 */ layer: number;
  /** 天冷的时候多容易结冰，0 是不结 */ ice: number;
  /** 冰上几道大裂纹，0 到 1 */ crack: number;
};
/** 地块边上挂下去的一道水帘。rim 是沿着边沿走的一串点，nx、nz 朝外 */
export type Spill = {
  x: number;
  z: number;
  rim: { x: number; y: number; z: number; nx: number; nz: number }[];
  /** 半宽、挂多长，米 */ half: number;
  long: number;
  /** 边沿那里的地面多陡，往外一米降多少米 */ steep: number;
  look: PoolLook;
  seed: number;
};
/** 一道落下来的水：从 (x, top, z) 朝 yaw 的方向落到 foot */
export type Fall = {
  x: number;
  z: number;
  yaw: number;
  /** 脚下的地多高（草坡上不是 0） */ ground: number;
  /** 半宽，上沿离地多高，米 */ half: number;
  top: number;
  /** 落到多高。底下有水就落到水面，不看它 */ foot: number;
  /** 往前冲出多远 */ reach: number;
  /** 上沿往后还连着多长的水，往旁边弯多少（-1 到 1） */ back: number;
  bend: number;
  /** 主的一股旁边，还有几股细的 */ strands: number;
  /** 底下几团水花、多大 */ puffs: number;
  puff: number;
  look: PoolLook;
  seed: number;
};
/** 球会撞到的：竖着的圆柱或者圆球 */
export type Block =
  | {
      t: "post";
      x: number;
      z: number;
      r: number;
      top: number;
      /** 是门扇：会自己推开，球过得去 */ door?: boolean;
    }
  | { t: "ball"; x: number; y: number; z: number; r: number }
  /** 能滚上去的平台 */
  | {
      t: "slab";
      x: number;
      z: number;
      rx: number;
      rz: number;
      yaw: number;
      top: number;
      /** 桥面是斜的：顺着自己的 x 走一米升高多少。几块接起来就是一道弧 */ lean?: number;
    };
/** 会发光的点：灯笼、窗户。y 是离地多高；r 是照多远（亮度掉到一半的地方，米）；power 是多亮，1 是普通灯笼 */
export type Lamp = {
  x: number;
  y: number;
  z: number;
  r: number;
  colour: string;
  power: number;
  /** 灯罩的半径，米。大灯笼要写：光晕得画在它的肚子前面，不然会被顶穿。有伞盖的写到檐角那么远 */ body?: number;
  /** 窗户朝哪，弧度，和 Site.yaw 一样量。转到背面就不画光晕，不然会从屋子的轮廓后面漏出来 */ face?: number;
  /** 是火：火苗自己就够亮，光晕只留外面一圈，不往火芯上加白 */ flame?: boolean;
};

/** 冒烟的地方：烟囱口的中心，y 是离地多高；r 是口的半径，米 */
export type Vent = { x: number; y: number; z: number; r: number };

/** 墙底下过水的地方：正中在哪、墙往哪走、水的半宽，米 */
export type Hole = { x: number; z: number; tx: number; tz: number; half: number };
/** 要摆东西的地方 */
export type Site = {
  /** 一笔上的点，米。点一下就只有一个 */ points: [x: number, z: number][];
  /** 笔的半径，米：决定多大、多宽 */ r: number;
  /** 这一笔的种子 */ seed: number;
  /** 朝哪，弧度。点着放的东西用 */ yaw: number;
  /** 路快到地块边上，提前收了尾的那几头，见 fray.ts */
  fray?: { x: number; z: number; dx: number; dz: number }[];
  /** 正拖着它：溪水先不往地块外面接，松了手再接 */ held?: boolean;
  /** 这一笔还在画：首尾碰上了也先不铺满，松了手再铺 */ open?: boolean;
  /** 画成一圈的，整块转了多少度，见 things/lot.ts */ turn?: number;
  /** 正一笔一笔画着的就是它，还没松手 */ draft?: boolean;
  /** 画出来的房子，起笔那一头朝哪，度。画的时候就定下来，后面怎么画都不再转，见 Asset.aim */ way?: number;
  /** 离别人占着的地方还有多远，米：路铺到广场边上就停，广场让开溪水。没有就是没人占 */
  keep?(x: number, z: number): number;
  /** 草坡上摆着的别的大件，接出去的溪水要绕开 */ busy?: { x: number; z: number; r: number }[];
  /** 溪水：顺好的一串点再从房子边上绕过去。点数不变，后面的石头就都还在原处 */
  around?: { key: string; bend(l: [number, number][]): [number, number][] };
  /** 墙：这一处不砌（糊着门脸、堵着门）。(tx, tz) 是墙往哪走 */
  gone?(x: number, z: number, tx: number, tz: number): boolean;
  /** 墙：底下要留的水洞 */ holes?: Hole[];
  /** 墙：从 a 到 b 开了门。bare 是只空着，没有立门柱 */
  doors?: { a: { x: number; z: number }; b: { x: number; z: number }; bare?: boolean }[];
  /** 栅栏：这一小段架在水上，水里不立柱子 */ over?: boolean;
  /** 长屋：路通到了第几间、哪一侧（1 是左手边，-1 是右手边），那里开门 */ gates?: [
    bay: number,
    side: number,
  ][];
};
export type World = {
  /** 地面多高 */ height(x: number, z: number): number;
  /** 是不是在地块里 */ inside(x: number, z: number): boolean;
  /** 离地块外沿多远，米，往里为正 */ edge?(x: number, z: number): number;
  /** 边沿外面有没有侧面能挂水，能挂多长，米。草坡没有边，就没有 */ hang?: number;
  /** 铺成草坡时，中间那块地收成小块是什么样。碰到它边沿的溪水要接着往外流 */ plot?: World;
};
/** 碰到以后怎么动。give 幅度几倍，linger 晃多久几倍，firm 秆子、枝干有多硬：0 软 1 硬，0.5 是原样 */
export type Feel = { give: number; linger: number; firm: number };
export type Laid = {
  puts: Put[];
  feet: Foot[];
  /** 这一件调过的软硬、晃多久，1 是原样，见 assets/feel.ts */ feel?: Feel;
  blocks?: Block[];
  lamps?: Lamp[];
  /** 炊烟从哪冒出来 */ vents?: Vent[];
  /** 水面和落水。它们不是零件，由 engine/water 统一来画 */ pools?: Pool[];
  falls?: Fall[];
  spills?: Spill[];
  /** 只有这一笔才用的零件，比如跟着笔迹弯的绿篱、河道。编号接在 pieces() 后面 */ own?: Piece[];
  /** 首尾相接、里面铺满了的：围出来的那块地 */ lot?: Lot;
  /** 用的什么料、什么门窗。它变了、大小没变，就一块块地换过去，见 recoat.ts */ coat?: string;
  /** 脚边的小草绕着哪里长、哪里不长：摆的时候才知道的那几样 */ skirt?: Pick<
    Fringe,
    "around" | "gaps" | "posts" | "spots"
  >;
  /** 脚边想长什么小草。照着 Asset.sown 和 skirt 写好的，见 assets/fringe.ts */ fringe?: Fringe[];
};

export type Group =
  | "stone"
  | "path"
  | "tree"
  | "shrub"
  | "plant"
  | "vine"
  | "fence"
  | "prop"
  | "yard"
  | "lamp"
  | "water"
  | "build";
/** 一样能摆的东西 */
export type Asset = {
  id: string;
  name: string;
  group: Group;
  /** point 点一下放一个；line 沿着笔迹排过去 */ place: "point" | "line";
  /** 笔的半径是这么多时，就是默认的大小，米 */ span: number;
  /** 大小总表（assets/scale.ts）乘过的：乘之前的 span。各样自己的 lay 是照它算放大几倍的。没写就和 span 一样 */ full?: number;
  /** 长在水里的，光标在水上才放得下 */ wet?: boolean;
  /** 新放下时先侧过来多少度：圆木、柴堆横着只看见一排棍子，侧一点才露出锯开的断面 */ turn?: number;
  /** 整套的样子，参数卡最上面一排图，点一下就换。values 只写和默认不一样的数；第一套总是默认，不用写 */
  styles?: {
    name: string;
    values: Values;
    /** 种子也会抽到这一套，几成的份量（默认那套算 plain 份） */ wild?: number;
  }[];
  /** 抽样式时，默认那套占几份，平常 1 */ plain?: number;
  /**
   * 发牌抽签：几副样子像发牌一样，每个选项轮着来，不会碰巧三副都是同一样。写第几种发法，换个数就换一副牌。
   * 不写就是各抽各的，见 vary.ts
   */
  deal?: number;
  /** 备几副不同的样子，平常 8。面数大的（大树、房子）少备几副，见 vary.ts */ looks?: number;
  /** 换样子像发牌：每个旋钮的几档轮着分给这几副，不靠运气，见 vary.ts。备得少的（房子）用 */ dealt?: boolean;
  /**
   * 一副一副写好的样子：第几副是双干、哪一副有树洞。只写要紧的几个数，没写到的照各自的 roam 换。
   * 副数少的时候用它：靠抽的话，六副里常有三副撞成一样
   */
  cast?: Values[];
  /** 碰到会晃的，添上“晃动幅度、回弹时长”。不写就看 assets/feel.ts 的名单 */ sways?: boolean;
  /** 看得见石头的，添上“石面”那一组。不写就看 assets/rocky.ts 的名单；false 是不磨 */ rock?:
    Partial<Wear> | false;
  /** 碰到以后怎么动、掉什么。不写就看 engine/life/habits.ts 的名单 */ habit?: Habit;
  /** 布置场景时怎么用它，见 scenes/ */ staging?: Staging;
  /** 首尾一碰，圈里就铺满。数是离地块的边至少留多宽，米 */ fills?: number;
  /** 直直架在两头之间的（桥、码头）：尽头一挪，每一块都跟着挪一点。不写的话会当成拆了重搭 */ rigid?: boolean;
  /** 画出来的房子：照现在画到的这一截，起笔那头该朝哪（度）；sure 是画得够长，可以定下来了。只点了一下的没有 */
  aim?(site: Site, v: Values, world: World): { way: number; sure: boolean } | undefined;
  knobs: Knob[];
  /** 脚边长小草 */ sown?: Sown;
  pieces(v: Values): Piece[];
  lay(site: Site, v: Values, world: World): Laid;
};
const listOf = (n: Knob["needs"]) => (Array.isArray(n) ? n : n ? [n] : []);
/** 一条前提：选项的键、选了哪几样才算；or 是另一条，满足一条就行 */
export type Wish = Omit<Need, "or"> & { fits(now: string): boolean; or?: Wish };
/** 这个数要看哪几个选项的脸色，“混着”其实是哪一样也算好了 */
export const needsOf = (a: Asset, k: Knob, seed?: number): Wish[] => {
  const wish = ({ key, is, over, or }: Need): Wish => {
    const by = a.knobs.find((q) => q.key === key),
      mix = seed !== undefined && by?.t === "sel" ? by.meant?.(seed) : undefined;
    return {
      key,
      is,
      over,
      /* 开关存的是真假，写成 "true"、"false" */
      fits: (now) =>
        over === undefined ? is.includes(String(now === "mix" ? (mix ?? now) : now)) : +now > over,
      ...(or && { or: wish(or) }),
    };
  };
  return listOf(k.needs).map(wish);
};
/**
 * 给一个旋钮写上前提：when("extra", ["flowers"], 花的颜色)，选了这几样才用得着；
 * when("blooms", 0, 花的颜色)，那个数比 0 大才用得着。or 是另一条也行的
 */
export const when = (key: string, is: string[] | number, k: Knob, or?: Need): Knob => ({
  ...k,
  needs: { key, ...(typeof is === "number" ? { is: [], over: is } : { is }), ...(or && { or }) },
});
/** 照现在选的，这一条满足了没有 */
export const met = (n: Wish, now: (key: string) => string): boolean =>
  n.fits(now(n.key)) || (!!n.or && met(n.or, now));
/** 每个数的默认值 */
export const defaults = (a: Asset): Values => Object.fromEntries(a.knobs.map((k) => [k.key, k.at]));
/** 读一个数、一个字，省得到处写类型 */
export const num = (v: Values, k: string) => v[k] as number;
export const str = (v: Values, k: string) => v[k] as string;
export const on = (v: Values, k: string) => v[k] as boolean;

/**
 * 布置场景时，它能当什么、占多大地方。场景的规矩（src/scenes）只认这里写的，不认名字，
 * 所以加一样新的，写好这几个数，随机场景里自己就会出现；删掉一样，场景里自己就不出现
 */
export type Staging = {
  /**
   * 能当什么：hero 主角；near 主角身边用得着的；far 远处点缀；flower 花；tree 树；path 路；fence 围一段的；
   * lamp 灯；pair 分站路两边的一对；mid 小广场正中；water 水里、水边的；bridge 桥
   */
  as: (
    | "hero"
    | "near"
    | "far"
    | "flower"
    | "tree"
    | "path"
    | "fence"
    | "lamp"
    | "pair"
    | "mid"
    | "water"
    | "bridge"
  )[];
  /** 合哪些气氛：village 村舍、farm 农家、garden 花园、valley 溪谷、ruin 老石迹、camp 营地、town 小镇、winter 冬日、coast 海边、east 东方庭院、festival 节日、wild 野外 */
  mood: string[];
  /**
   * 只长在热的地方（椰子树、仙人掌），还是只长在凉快的地方（杉树、樱花）。不写就哪里都行。
   * 一处场景只有一种气候，椰子树不会和杉树站在一起
   */
  clime?: "hot" | "cool";
  /** 原大时占地的半径，米。别的东西要离它这么远 */ wide: number;
  /** 当主角时放大到几倍好看，平常 1 */ k?: number;
  /** 一处最多几个，平常 1；花草石头可以多 */ most?: number;
};

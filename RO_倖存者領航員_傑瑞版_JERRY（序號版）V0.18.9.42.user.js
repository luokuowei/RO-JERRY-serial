// ==UserScript==
// @name         RO 倖存者領航員 傑瑞版 JERRY（序號版）
// @namespace    urn:rojerry:serial
// @version      0.18.9.42
// @description  RO 倖存者領航員 傑瑞版 JERRY（序號版）· https://ycwin168.com 站方快照，需序號（ROJERRY. 開頭；ECDSA P-256/SHA-256 離線驗簽，通用／綁裝置碼／綁玩家帳號，到期與系統時間回撥會停止自動功能）：自動走位避怪、職業技能領航、自動劇情跟隨、戰後 GS／攻擊換裝、保留頭目裝備（站方 🔒 保護鎖）、自動販賣（品質＋階級上限）與自動存倉、〔裝備〕分頁背包鎖定檢查與裝備全解鎖、牌面次數操作、吸寶箱（距離可選全圖）、自動拉遠鏡頭、多帳號自動登入（只列登入過的帳號）、站方精簡掉落開關、站方「快速」選牌（RO_FP）、升級翻牌上限（走站方「保存升級選卡」）、出征攻擊倍率與出征傷害減傷、出征傷害減傷（開著才攔一次站方結算）、二轉職業自訂選擇（[職業] 分頁，只點站方牌面上那張卡）、面板釘左、第三章四關接得上（自動切章節分頁）、六周目打不動會自己回最後打的章節×最後打的周目（能打就不搬分頁、不空轉）、自動卡片回收（走站方回收員，預設關）；面板另有〔序號〕分頁與〔卡片〕分頁集中拆插卡、卡片回收與背包插卡提示，「傷害數字常關」依使用者指示移除、站方三種「要你按」的窗（連線人數已滿／新版本請重新整理／背景自動重連提示）自動辨識，只在空檔按站方自己的鈕。停止或忙的時候一顆鈕都不按（含「稍後」）；啟動／停止快捷鍵只有 F2／F4 兩顆可選（站方與內掛在用的 F8／F9、瀏覽器功能選單的 F10、瀏覽器會搶的 F1／F3／F5／F6／F7 都不給選）。登入頁會自己切到站方「進入」那一頁（按完當場覆核，不假稱成功），帳密來源只有兩顆：「不用帳密：沿用站方已登入狀態」或「擷取登入頁的帳號密碼」存本機。全部功能在本機直接生效，序號驗證不連外。
// @match        https://ycwin168.com/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/luokuowei/RO-JERRY-serial/main/RO-JERRY-serial.user.js
// @downloadURL  https://raw.githubusercontent.com/luokuowei/RO-JERRY-serial/main/RO-JERRY-serial.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window) return;

  // 這份只做傑瑞版（ycwin168.com）。站方跑的是 HANS 客戶端 V0.17.0 的再打包（jerry-splash／jerry_mods 那套，
  // 外觀與設定鍵前綴換成 jerry）：同一支 bundle base、同一套 sentinel／存檔格式，但比 V0.14.1 快照那版
  // 多了一個小版：站方多出 RO_FP（快速選牌）、jerryPlazaLite（主城精簡）、RO_CI（寶卡名表）
  // 與較新的指紋掃描器 RO_FMS。同一引擎的其他再打包與這條傑瑞版不同源、儲存鍵不共用，不互相抄。
  const SERVER_LABEL = '傑瑞版 伺服器';
  // 序號版沿用同一組儲存鍵（ro_jerrys_cfg_v1／ro_jerrys_plans_v1），序號另存自己的 ro_jerrys_lic_v1；授權驗證不連外。
  const STORAGE_KEY = 'ro_jerrys_cfg_v1';
  const PLANS_KEY = 'ro_jerrys_plans_v1';

  // 2026-12-05 實抓的站方基準：入口 main-BNOcv2PN.hzjm20.js、jerry-assistant 1.5.0t17、splash 自報 JERRY V0.18.9。
  //   檔名後綴（hz…）只是內容指紋，重打包就換一顆；面板只顯示、不判紅，判紅比的是站方自報的遊戲版本。
  const SITE_BASELINE = { main: 'hzjm20', assistant: '1.5.0t17', gameVer: '0.18.9' };
  const EXPECTED_GAME_VER = SITE_BASELINE.gameVer;

  // 站方 RO_FP「快速」的偏好鍵（真相只在這裡；舊線起本腳本只讀不寫，讀取見 siteFastPref）。
  // SITE_FAST_KEY 必須放在最頂層：siteFastPref 在檔案前半就會被呼叫，函式雖然提升（hoisting）可用，
  // 但 const 有 TDZ，晚 declarations 會直接 ReferenceError。舊線起這個鍵只讀不寫（腳本不再鏡像站方開關）。
  const SITE_FAST_KEY = 'ro-jerry.fastPick';

  // 逐條 grep 過 hzd79845bb 的 main + soul_linker（傑瑞版第一版重測，每條都附位置；
  //   2026-11-28 站方改成 hz3513b907 後再覆核一次：那 81 條站方字面全數還在，build 只是從平鋪換成 build/<章節代號>/）：
  //   快速選牌 RO_FP = 有。main@1985226 定義、@1999117 的 config 帶 LS='ro-jerry.fastPick'／FAST_LOCK=150、
  //     站方鎖原式在 @235029、退場 ms(820) 在 @236533；控件 #fp-bar/#fp-fast（@1993859）與 #fp-pause/#fp-check（@1994583）。
  //     它是 main 模組內的 `var`、不在 globalThis ⇒ 腳本只認那個 localStorage 鍵。
  //   主城精簡 = 有站方版（設定鍵 jerryPlazaLite，main@591022 原文「主城人多時只完整顯示最近 20 位玩家和隊友，
  //     其他人用簡化外觀、攤位只顯示招牌」），但它是「簡化外觀」而不是「遮蔽」，而且要開站方設定視窗才改得到、
  //     人物分類結果還被快取 ⇒ 本腳本那列（同幀全遮但保留可點）效果更強，所以保留自制版，見 applyLobbyHide。
  //   特效等級：站方 RO_PERF 有，三顆按鈕 data-level="jerryPerf"；欄位名全站是 jerry 前綴
  //     （graphics 清單 main@587295：jerryFxCap／jerryIconCap／jerryNumCrit／jerryFxLv）。面板這列是站方自己的開關。
  //   寶卡名表 RO_CI = 有，而且掛在 globalThis（soul_linker 裡 `globalThis.RO_CI=...`），
  //     站方自己就會把名字與條目渲染進牌面與倉庫；腳本讀的是那份 DOM 文字，所以不需要另外接線。
  //   另外站方還留有 RO_SAVEUP（保存升級選卡／保存寶箱）、RO_BGRUN、RO_PKTAP、RO_VD（攤位隱藏，ro-jerry:hideStalls）、
  //     指紋掃描 RO_FMS；能力點單項上限站方從 V0.15.2 起 99 → 150（main@1681031 公告、@1862988 站方說明：
  //     超過 99 的 STR／INT／DEX 只算一半，AGI／VIT／LUK 照常；RO_SCAP 常數 old:99／cap:150／half:0.5），
  //     職業標籤本站寫「叛亂者」（hz3513b907 的 main 內 17 處，hzd79845bb 是 14 處），
  //     站方自報版號＝main 裡 sa("sp-version").textContent="JERRY V0.17.0"（hzd79845bb 那版是 V0.15.1）。
  //   舊線線上覆核（2026-11-29，唯讀四個檔）：自報仍是 JERRY V0.17.0，但章節已從 ch3-nolock-r5 換成 r6、
  //     bundle 內容 2,598,801 → 2,603,517 B，檔名後綴照樣是 hz3513b907 ⇒ 版號／章節／大小改由面板現讀（siteVerNoteText），
  //     本版起腳本文案不再寫死站方版號；判紅改用站方自報版本（EXPECTED_GAME_VER），檔名後綴只顯示。
  const CAPS = {
    rebellionLabel: '叛亂者',
  };


  const DEFAULT_CFG = {
    enabled: true,          // 傑瑞版開頁＝執行中（同 boot.enabledRunning）：停止只擋這一頁的代按，不跨重新整理存活
    // 面板停靠邊 舊線起依使用者要求釘死瀏覽器左側 ⇒ 不再有 panelSide 這個設定鍵，
    //   頁首也沒有那顆換邊鈕；位置仍由 clampHost 夾在視窗內，拖曳與吸附照舊（見 panelSideKey）。
    activeTab: 'adv', // 'adv' | 'skill' | 'chest' | 'exp'
    hotkey: 'F4',           // 啟動／停止的快捷鍵（面板頁首那顆下拉可改；0.18.9.40 起清單只有 F2／F4，預設 F4＝站方／瀏覽器／內掛都沒佔的鍵）
    uiScale: 90,            // 預設 90%：面板不再擋住半個畫面，玩家要改一樣能用滑桿與＋－
    uiOpacity: 50,           // 預設 50%：同上，只改預設不鎖死（35～100 都能調）
    minimized: true,          // 載入一律收合（使用者指定）：展開只算本次 session 的動作，不記憶

    // Tab 1: 自動冒險
    autoQuest: true,          // 自動出征 (與隊長交談，依策略選擇關卡)
    autoStory: true,          // 自動劇情 / 跟隨指引 (推進劇情對話，沿指引走向目標)
    autoPick: true,           // 自動選技能 (依配置選新技能，持續升級)
    autoChestAndDrops: true,  // 自動選物品 / 取得掉落 (寶箱選擇 + 掉落畫面直接取得)
    autoMove: true,           // 自動走位 / 拾取寶箱 (平時站定/風箏，近身避險，安全時優先寶箱)
    autoEquipAfterRun: true,  // 戰後自動裝備 (只換 GS ▲ 或攻擊上升；兩項都沒有就不換；關掉就完全不做，含跑到一半才關)
    autoTransferCards: false,
    autoCardAfterRun: false,
    autoCleanCards: false,
    autoRecycle: false,       // 0.18.9.38 自動卡片回收：回大廳順路走一趟站方「卡片回收員」，只代按站方自己的鈕（回收不可逆⇒預設關）
    recycleKeep: 1,           // 卡片回收：每種保留幾張（餵站方「每種保留 __ 張」那格，站方預設 1；上鎖的卡與沒勾的小王／MVP 站方自己跳過）
    equipmentTradeHold: false,
    weaponPrefs: {},
    autoRestart: true,        // 結束後再出征 (死亡或通關後自動回城並再出征)
    smartJobPick: true,       // 依職業最有利屬性選卡
    wander: true,             // 無怪時自動遊走

    chestPrioritizeDropRate: false, // false = 優先 DPS/職業最佳, true = 優先掉寶率(Discovery)
    questTarget: 'walk',      // 'walk'=從目前最低的『可打新關』一路往上；下一關還沒達標就回上一關持續打（新角色預設）| 'highest' | 'last' | 'festival' | stage index or stageId
    festivalGachaBall: 'any', // 'any' | '0' | '1' | '2' | 'none'
    lastPlayedStage: 'prontera',
    diffStrategy: 'current',  // 'max'（全項拉滿）、'current'（預設／目前）或 'min'（最低難度）
    lobbyMode: 'server',      // 'server' (上伺服器) | 'solo' (單機模式)
    auto2xSpeed: false,       // 舊線起是 spdBoost 的鏡子：true＝站方那顆 2x 要按開（倍率本身看下面那欄）
    spdBoost: 1,            // 遊戲倍速 1..4：1/2＝站方自己那兩檔，3/4＝沿站方同一條 RO_SPD 通道放大（無限塔／組隊／PVP 站方自己就擋）
    autoLogin: false,         // 自動登入：儲存的帳號直接進入 / 自動填入帳密 / 角色選擇自動開始
    lapTarget: 'max',         // 遠征周目：'max'（逐輪推進：當前打乾淨才進下一周目）| '1' ~ '6'
    autoBanish: false,        // 技能放逐：牌面沒有優先技能時，自動放逐不需要的新技能
    banishTopN: 4,            // 優先技能範圍：技能順位前 N 名
    perkOrder: ['focus', 'banish', 'reroll', 'reroll_card'], // 牌面動作排列：越前面越先做（專注／放逐／整組重抽／單張重抽）
    focusBudget: 0,           // 本局「專注」自限次數（0＝不另限，只受站方一局 2 次約束）
    banishBudget: 0,          // 本局「放逐」自限次數
    rerollDeckBudget: 0,      // 本局「整組重抽」自限次數
    rerollBudget: 0,          // 本局「單卡重抽」自限次數
    banishWhenFull: false,    // 技能槽（4／5／6 格）滿了也放逐「已學會技能的升級卡」：不可逆，預設關
    pickLimit: 0,             // 舊線升級翻牌上限（0＝不設限）：本局腳本按過這麼多張升級牌後就停止翻牌，改請站方把牌存著
    chestPerkOps: false,      // 寶箱牌面也走同一套次數操作（預設關，要自己勾）
    deityPriority: [],
    chestWishList: '',        // 寶箱自選關鍵字（逗號／換行分隔），留空＝寶箱牌面不動
    chestWishFirst: true,     // 寶箱偏好＝自訂優先：自選清單命中就直接選它；關掉就只照 DPS／掉寶分數選（清單仍給牌面次數當目標）
    autoSell: false,          // 回大廳後自動向礦石商人販賣裝備
    sellQualities: [true, true, false, false, false], // 要販賣的品質 (普通 / 優良 / 稀有 / 史詩 / 傳說)
    sellTierMax: 0,             // 販售階級上限（0＝關閉；1..10＝只賣 T<n> 以下且未插卡，走站方點選賣出）
    lockBossGear: false,      // 本場 Mini／MVP 掉落的傳說裝備，回大廳先用站方 🔒「保護」上鎖

    // 走位與避險參數 (經實戰驗證的最佳參數)
    pickDelay: 250,           // 選卡額外等待 ms
    scanRadius: 750,          // 掃描怪物半徑
    lookahead: 65,            // 評估方向前瞻距離
    falloff: 28,              // 危險衰減距離 (近戰也能貼近輸出又不撞怪)
    contactPad: 16,           // 怪物接觸判定半徑補正
    bossWeight: 3,            // Boss 危險權重
    hazardPenalty: 60,        // 預警圈懲罰基準分（實際會再乘「還有幾秒會炸」與「陷多深」）
    hazardPad: 34,            // 預警圈額外安全距離（站方命中只留 10px 容差；舊線起圈外貼邊也算漸層斥力）
    hazardSens: 'std',        // 預警圈靈敏度：calm/std/keen/max，把懲罰與安全距離一起縮放（紅色攻擊圈＋綠色毒池共用）
    goalWeight: 4.5,          // 目標吸引力
    kiteDist: 62,             // 風箏距離
    inertia: 1.2,             // 慣性權重 (防抖動)
    lootMaxDanger: 4.5,       // 撿物最大允許危險值
    meatHpRatio: 0.75,        // 血量低於此比例才撿肉
    lowHpRatio: 0.35,         // 低血量警戒線
    targetTimeout: 7000,      // 單一目標追蹤逾時 ms

    // Tab 2: 技能配置
    useSkillPriority: true,   // 依技能順位選卡
    extraCdrEnabled: false,   // 額外冷卻減免
    extraCdrPct: 50,          // 0 - 95 (%)
    extraCdrBasic: false,     // 同一個減免比例要不要也套在普攻（basicAttack／atk_ 那顆）；只壓冷卻計時，不寫站方 stats
    customSkillNames: '',     // 逗號分隔優先技能名稱

    // Tab 3: 進階功能
    expVacuum: false,         // 吸物 (擴大一般掉落物拾取範圍)
    expGod: false,            // 無敵 (阻擋接觸與技能傷害；請注意使用風險)
    dmgMultEnabled: false,    // 舊線出征攻擊倍率：攔站方 damageEnemy，把送進去的傷害數字乘上倍率（與無敵同屬高風險，預設關）
    dmgMult: 1,               // 出征攻擊倍率 1x ~ 50x（站方 stats 沒有這個欄位，純粹是腳本端乘在結算數字上）
    dmgRedEnabled: false,   // 出征傷害減傷：舊線起「開著才攔一次站方 hurtPlayer」，關掉或換場景就還原（預設關，跟舊線同一個開關與欄位）
    dmgRed: 0,              // 出征傷害減傷 0%~75%（站方自身減傷的天花板實測＝RO_SCAP pve 0.85／pvp 0.70，本欄是在那之外另乘一次）
    expMobPull: false,        // 一般吸怪 (沿可通行方向拉近一般怪物)
    expMobCluster: false,     // 強制吸怪 / 保持間距 (集中至玩家旁同一點，優先於一般吸怪)

    vacuumMode: 'custom',     // 'custom' (自訂距離) | 'all' (全圖)
    vacuumDist: 3000,         // 100 - 3000
    mobRange: '850',          // '850' (附近 850) | 'all' (全圖)
    mobClusterDist: 30,       // 10 - 200

    // === 舊線新增那組（基底來自另一條線，逐條依站方現行 bundle 查證後重寫，不動上面既有預設值）===
    // 1. 冒險 — 戰後收尾鏈：穿裝 → 賣裝 → 存倉
    autoStore: false,         // 戰後自動存入卡普拉倉庫（只存沒穿、非綁定、非初始、未設保護的；站方「復原」可取消）
    autoMail: true,           // 信箱窗開著時代按站方那顆「全部領取（N）」（不自動開窗、不繞過站方 API）
    autoMailDel: false,       // 會真的刪信（站方只刪附件已領完的）⇒ 預設關，開之前先想清楚
    // 2. 技能 — 牌面次數操作（一律點站方自己的 .pk-act 按鈕，次數由站方扣，不造假）
    autoFocus: false,         // 牌面專注：把牌面上順位最好的技能標成「優先出現」
    autoRerollDeck: false,    // 整組重抽：牌面沒有優先技能時重抽整組（站方 rerollDeck 本身保留已專注的卡）
    autoRerollCard: false,    // 單卡重抽：整組不可重抽時，重抽順位最差的那張
    // 3. 進階
    autoChestMagnet: false,   // 吸寶箱：用站方磁吸 (hzPull/HZMAG) 讓寶箱飛過來，開箱扣金幣仍由站方計算
    chestMagnetDist: 2000,    // 吸寶箱搜尋距離 300 - 3000（站方自己的磁鐵是全圖吸，預設給到畫面外一圈）
    chestMagnetMode: 'custom', // 吸寶箱範圍：'custom'＝用上面那個距離；'all'＝全圖（不設上限，站方 HZMAG 照樣一路追著吸）
    hidePick: false,          // 隱藏選卡：升級／寶箱不彈卡直接依評分選（關閉時完全不干涉亮牌抽卡）
    siteFast: true,           // 舊線隱藏選卡時自動打開站方自己的「快速」選牌（RO_FP）：站方開卡鎖 → 150ms、收牌動畫 820ms → 0（站方原生功能）
    directPick: true,         // 直選不開牌面：隱藏選卡時，升級／寶箱不開站方牌面，直接把評分最高的那張交給站方 choose()／chooseChest()（站方「我很強，自動選」就是這樣選的），遊戲完全不暫停
    fastLock: true,           // 舊線跳過開卡鎖：點卡那一瞬間讓站方的時間比較看到較晚的時間，點完立刻還原；站方不吃會自動退回等鎖
    timingHud: true,          // 舊線選卡耗時浮窗：每次選完在畫面左下角顯示 10 秒
    jobPref: {},              // [職業] 二轉自訂選擇：{ 一轉 id: 二轉 id }；沒記的那個一轉＝不代按，牌面整個留給玩家（對不上號的 id 使用時一律被忽略，見 jobPrefForFirst）
    lobbyHide: 'off',         // 大廳人物：off=官方顯示；all=本腳本把其他人的模型與寵物同幀遮蔽（本站沒有 RO_PLITE，做法見 applyLobbyHide）
    camZoom: 'far',           // 鏡頭：'far'＝進場就把站方 targetZoom 推到 clamp 地板 t=0（實測視野最寬）；'off'＝不干涉。被站方抬回來就重推
    alAcct: '',               // 自動登入來源：''＝不用帳密、沿用站方已登入狀態；'local'＝本機帳密（含密碼）；'legacy'＝1.5.1 以前舊線存的本機帳密（有才列）
    roleMemory: true,         // 依角色記憶設定：每個角色名各記一份腳本狀態（多開不同角色不會互相蓋設定）
    gfxHiPerf: true,          // WebGL 一律要求高效能顯卡（站方 three／Pixi 都用 powerPreference 'default'，雙顯卡筆電常被分到內顯）
    riskGuard: true,          // 有伺服器重演／同步的局（無限塔、組隊、重演、PVP）自動停用無敵與攻擊倍率
  };

  // 啟動／停止的快捷鍵：站方這側是 bundle 實據（hzjm15／hzjm16 量過；2026-12-05 hzjm20 重掃，F1～F12／KeyF* 都 0 筆）——
  //   F1～F12 字面 0 筆、KeyF* 0 筆、keyCode／.which 0 筆，站方綁的是 w a s d q e ＋方向鍵＋Enter／空白／Esc／Tab／k c x m v。
  //   ⇒ 搶鍵的有兩層，分開處理：
  //     ① 瀏覽器慣例（F1／F3／F5／F6／F7）＝HK_RISK：2026-12-05 玩家裁示「按鍵開關留下F2與F4」⇒ 這五顆**已從選項移除**，字典留著是為了舊存檔停在上面時講得出原因
  //     ② 不能選＝HK_BLOCK：F8（站方／內掛啟動停止）、F9（站方關卡內自動移動）、F10（瀏覽器功能選單＋內掛可選它）
  //   站方這側現量：入口 main（hzjm16）與 assistant／automove 的 F 鍵字面 — F7＝0、F10＝0，F8 在 assistant、F9 在 automove ⇒ F10 的「不能用」是瀏覽器＋內掛那側的理由，不是站方綁走。
  //   選項只剩 F2／F4，預設 F4：站方 bundle 0 筆、瀏覽器沒有單獨按 F4 的預設行為（Alt+F4 是另一組鍵）、內掛也沒綁。
  // 0.18.9.40（使用者裁示「按鍵開關留下F2與F4」）：可選清單只有這兩顆。
  //   其餘不給選的理由分兩層，都留在下面兩本字典裡，是為了「舊存檔停在那幾顆」時講得出原因，不是還讓人選。
  const HOTKEYS = ['F2', 'F4'];
  const HK_RISK = { F1: '瀏覽器開說明頁', F3: '網頁尋找', F5: '重新整理頁面（會斷線）', F6: '焦點循環', F7: '插入模式（游標會蓋畫面）' };
  // 不能用的鍵（使用者裁示「F9站方拿去使用了所以不能用」＋「F10 也要拿掉, 預設保持 F4」）：不是「小心用」，是從下拉就選不到
  //   F8／F9＝站方模組真的綁走（assistant.js 的 F8、jerry-automove.js 的 F9）；F10＝瀏覽器功能選單＋內掛那側也能把快捷鍵設成 F10（站方 bundle 現量 0 筆，不吹成站方綁走）
  const HK_BLOCK = { F8: '站方畫面與內掛版用它啟動／停止掛機', F9: '站方拿去用了：關卡內自動移動開關', F10: '瀏覽器按 F10 開功能選單，內掛那側也能把快捷鍵設成 F10' };
  let hkKnock = '';   // 舊存檔停在不能用的那幾顆 ⇒ 改回 F4；原因併進快捷鍵下拉的 title
  const hkWhy = () => hkKnock || HK_BLOCK[cfg.hotkey] || hkRisk();
  const hkLabel = () => (HOTKEYS.indexOf(cfg.hotkey) >= 0 && !HK_BLOCK[cfg.hotkey] ? cfg.hotkey : 'F4');   // 0.18.9.40：回退鍵＝沒人綁的 F4（F8／F9 站方與內掛在用、F10 瀏覽器功能選單）
  const hkRisk = () => HK_RISK[hkLabel()] || '';
  const hkTitle = () => '啟動／停止的快捷鍵（目前 ' + hkLabel() + '）。可選只有 ' + HOTKEYS.join('／') + '（2026-12-05 使用者裁示「按鍵開關留下F2與F4」）；不給選的是 ' + Object.keys(HK_RISK).join('／') + '（瀏覽器要用）與 ' + Object.keys(HK_BLOCK).join('／') + '（F8／F9 站方與內掛在用、F10 瀏覽器功能選單）。';
  // 下拉只列 HOTKEYS 那兩顆（F2／F4）：⛔＝站方／瀏覽器真的佔用、⚠＝瀏覽器會搶、✓＝沒人綁。三個標記留著，是給「清單以後加回東西」用的，不會讓 F2／F4 多掛記號
  const hkOptionsHtml = () => HOTKEYS.map((k) => '<option value="' + k + '"' + (HK_BLOCK[k] ? ' disabled' : '') + (cfg.hotkey === k ? ' selected' : '') + '>' + k + (HK_BLOCK[k] ? ' ⛔' : (HK_RISK[k] ? ' ⚠' : ' ✓')) + '</option>').join('');
  let cfg = { ...DEFAULT_CFG };
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) cfg = { ...DEFAULT_CFG, ...JSON.parse(saved) };
  } catch (_) {}
  cfg.minimized = true;   // 舊存檔若記著「展開」，載入時也一律收起來
  // boot.stagePolicy：舊線那條「重新整理＝停止、選角停止、進大廳停止」已廢除，boot 回到基底的寫法：
  // 開頁一律執行中、停止只擋這一頁的代按。站方偶爾會自己重整頁面，舊政策會把人卡在帳號頁不動，那是要修掉的症狀。
  cfg.enabled = true;     // 舊存檔若記著「F8 停止」，開頁也一律從執行中開始：停止只擋這一頁的代按，不該跨重新整理存活（要停就按 F8／停止鈕）
  // 第一次載入本版把縮放／透明度換成新預設（只做一次，之後玩家自己調的數值保留）。
  try {
    if (!localStorage.getItem('ro_jerrys_pref_v1')) {
      cfg.uiScale = 90; cfg.uiOpacity = 50;   // 基底的面板位置本來就釘左，沒有 panelSide 這個欄位
      localStorage.setItem('ro_jerrys_pref_v1', '1.4.1');   // 寫死版號字面值：VERSION 宣告在 boot 之後（@947），在這裡引用會踩 TDZ
    }
  } catch (_) {}
  // ───── 畫面優化（V0.17.0.19 起；0.18.9.40 依使用者指示只剩「高效能顯卡」＋FPS 實測）─────
  // 站方實據（留檔備註，本版不再動像素比）：three 世界層 renderer.setPixelRatio(L4(resolution))、Pixi 介面層 resolution:ty(resolution)，
  //   L4/ty＝ 高：min(2, devicePixelRatio)／中：min(1, dpr)／低：0.75 ⇒ Windows 125～150% 縮放時「高」最吃顯卡。
  //   0.18.9.40（使用者指著 🖥 那一列說「順便移除這個／以上版本不變」）：不蓋 window.devicePixelRatio、
  //   不借站方設定窗的 change 事件重設像素比、不跑 FPS 自動降階 ⇒ 解析度完全交給站方設定。
  //   保留的兩件事都不碰解析度：b) WebGL powerPreference 要高效能顯卡（雙顯卡筆電常被分到內顯）、d) FPS 只測量給狀態行看。
  const GFX = { ctxHi: 0, fps: 0, frames: 0, t0: 0 };   // 0.18.9.40：只剩高效能顯卡計數＋FPS 實測；解析度上限那套（native／cur／idx／low／high／pokeOk…）整組移除
  (function gfxEarly() {
    // a) 0.18.9.40：解析度上限整條移除 ⇒ 這裡不再 redefine window.devicePixelRatio，站方讀到的就是螢幕原值。
    //    （redefine 一個瀏覽器原生 property 本來就是全站共用的改動，影響的不只畫布；移除後這條副作用一併消失）
    // b) WebGL 要高效能顯卡
    try {
      const gc = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, attrs) {
        if (cfg.gfxHiPerf && typeof type === 'string' && /^(webgl2?|experimental-webgl)$/.test(type)) {
          const a = Object.assign({}, attrs || {});
          if (!a.powerPreference || a.powerPreference === 'default') { a.powerPreference = 'high-performance'; GFX.ctxHi++; }
          return gc.call(this, type, a);
        }
        return gc.apply(this, arguments);
      };
    } catch (_) {}
    // c) 0.18.9.40 依使用者指示移除「傷害數字常關」：不改站方設定存檔、不包 Storage.prototype.setItem、不跟站方特效鈕的 click。
    // d) FPS 實測（2 秒一窗）：只測量給狀態行看。自動降階跟著解析度上限一起移除 ⇒ 幀率低也不改站方畫面設定。
    try {
      const tick = (t) => {
        GFX.frames++;
        if (!GFX.t0) GFX.t0 = t;
        const dt = t - GFX.t0;
        if (dt >= 2000) {
          GFX.fps = Math.round(GFX.frames * 1000 / dt);
          GFX.frames = 0; GFX.t0 = t;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (_) {}
  })();
  function gfxStatus() {
    const bits = [`畫面幀率：${GFX.fps || '—'}`, '解析度：站方原樣（腳本不設上限）'];
    if (cfg.gfxHiPerf) bits.push(GFX.ctxHi ? '高效能顯卡 ✓' : '高效能顯卡（重整後生效）');
    return bits.join('｜');
  }

  // 舊線起這條線沿用：開頁一律執行中、停止只擋這一頁，沒有階段閘會去搶開關。
  // 舊線曾移除傷害增幅；「販賣層級 (門檻)」轉換為逐品質勾選（後續版本恢復無敵開關）
  // 收斂成合法值（localStorage 可能被手改壞、或角色快照缺新欄位），角色切換後會再跑一次
  function sanitizeCfg() {
    sanitizeEquipmentCfg();
    cfg.autoTransferCards = cfg.autoTransferCards === true;
    cfg.autoCardAfterRun = cfg.autoCardAfterRun === true;
    cfg.autoRecycle = cfg.autoRecycle === true;   // 0.18.9.38：回收不可逆 ⇒ 只認 true，髒值一律當關
    cfg.recycleKeep = Number(cfg.recycleKeep);     // 0.18.9.38：缺鍵／被手改壞都回站方預設的 1，面板下拉只有 0–10
    if (!Number.isFinite(cfg.recycleKeep)) cfg.recycleKeep = 1;
    cfg.recycleKeep = Math.min(10, Math.max(0, Math.floor(cfg.recycleKeep)));
    if (cfg.diffStrategy !== 'max' && cfg.diffStrategy !== 'min') cfg.diffStrategy = 'current';
    delete cfg.expDmgBoost;
    // dmgMult（出征攻擊倍率）現在恢復使用，不能再沿用基底那行 `delete cfg.dmgMult`
    cfg.dmgMult = Math.max(1, Math.min(50, Math.round(Number(cfg.dmgMult) || 1)));
    cfg.dmgMultEnabled = !!cfg.dmgMultEnabled;
    cfg.dmgRed = Math.max(0, Math.min(75, Math.round(Number(cfg.dmgRed) || 0)));
    cfg.dmgRedEnabled = !!cfg.dmgRedEnabled;
    cfg.timingHud = false;   // 左下角耗時浮窗已移除（擋住站方 fxstat 那行）；耗時照樣寫在面板監控
    delete cfg.gfxScale;   // 0.18.9.40：解析度上限退役 ⇒ 載入時從記憶體清掉，下次存檔就不殘留（其他欄一個不動）
    cfg.gfxHiPerf = cfg.gfxHiPerf !== false;
    delete cfg.gfxNoDmgNum;   // 0.18.9.40：退役欄位 ⇒ 載入時從記憶體清掉，下次存檔就不殘留（其他欄一個不動）
    cfg.pickLimit = 0;   // 不儲存、一律開啟 ⇒ 升級翻牌上限停用（達上限會改用站方「保存升級選卡」）
    // V0.17.0.8：隱藏選卡＝0 延遲。0 延遲靠「跳過開卡鎖」那條路（lockFreeClick 把 performance.now 陰影 +5s，
    //   站方自己的開卡鎖算式當場就過）；這裡讓藏牌一開就強制帶上，存檔被手動關掉也會在下次讀入時補回。
    if (cfg.hidePick) cfg.fastLock = true;
    if (cfg.camZoom !== 'off') cfg.camZoom = 'far';   // 舊存檔的 near／mid 檔整併成 far（舊線後半只剩開／關）
    if (!Array.isArray(cfg.sellQualities) || cfg.sellQualities.length !== 5) {
      const maxQ = Math.max(0, Math.min(4, Number(cfg.sellMaxQuality ?? 1) || 0));
      cfg.sellQualities = [0, 1, 2, 3, 4].map((q) => q <= maxQ);
    }
    delete cfg.sellMaxQuality;
    const tierRaw = Math.round(Number(cfg.sellTierMax));
    cfg.sellTierMax = Number.isFinite(tierRaw) ? Math.max(0, Math.min(10, tierRaw)) : 0;
    if (['lic', 'stat', 'adv', 'risk', 'skill', 'deity', 'job', 'equip', 'chest', 'exp'].indexOf(cfg.activeTab) < 0) cfg.activeTab = 'adv';
    // 本版移除 scene.stats 數值改寫功能：舊存檔／舊角色快照還留著這四個鍵就當場丟掉（不報錯，下次存檔不再寫回）
    delete cfg.nativeOn; delete cfg.nativeVals; delete cfg.nativeCdr; delete cfg.nativeCdrPct;
    cfg.chestMagnetDist = Math.min(3000, Math.max(300, Number(cfg.chestMagnetDist) || 2000));
    // 早期本線靠 chestRange（all／custom）判全圖，後來改吃基底的 chestMagnetMode ⇒ 舊值先搬過去，
    //   升級上來的買家不會悄悄回到「自訂距離」。panelSide 這版起沒有換邊鈕、panelSideKey() 恆回 left，殘留值一併清掉。
    if (cfg.chestRange === 'all') cfg.chestMagnetMode = 'all';
    delete cfg.chestRange;
    delete cfg.panelSide;
    if (cfg.chestMagnetMode !== 'all') cfg.chestMagnetMode = 'custom';   // 缺鍵或被手改壞都回「自訂距離」
    if (typeof cfg.alAcct !== 'string') cfg.alAcct = '';
    if (cfg.lobbyHide !== 'all') cfg.lobbyHide = 'off';
    if (cfg.camZoom !== 'near' && cfg.camZoom !== 'mid' && cfg.camZoom !== 'far') cfg.camZoom = 'off';
    if (cfg.hazardSens !== 'calm' && cfg.hazardSens !== 'std' && cfg.hazardSens !== 'keen' && cfg.hazardSens !== 'max') cfg.hazardSens = 'std';
    // 「快速選牌／跳過掉落動畫／翻牌動畫關閉」三顆與站方重複，面板與 cfg 都不要再留一份鏡子。
    //   站方鍵 'ro-jerry.fastPick' 改為唯讀（siteFlipLock 照站方自己的開卡鎖算節流），本腳本不再代寫。
    delete cfg.flipAnimOff; delete cfg.fastPick; delete cfg.skipDropFx;   // 舊存檔殘留的鏡子欄一起清掉，之後不會再寫回存檔
    // 大廳人物（lobbyHide）從舊線起開放，由本腳本攔 _x.loadLook／setPet；場景特效那列 舊線起依使用者要求移除。
    //   ⇒ fxLevel 這個鍵不再存在，舊存檔殘留值也不會被讀（沒有任何地方再點站方「設定→畫面→效能模式」那三顆按鈕）。
    // 舊線牌面次數與寶箱自選清單：快照可能缺欄位或被手改壞，一律收斂成合法值。
    // perkOrder 缺項補回、重複項丟掉；數量 0..20 取整；自選清單把 < > & " ' 換成空格（要塞回 textarea）。
    const PERK_KEYS = ['focus', 'banish', 'reroll', 'reroll_card'];
    if (!Array.isArray(cfg.perkOrder)) cfg.perkOrder = PERK_KEYS.slice();
    cfg.perkOrder = cfg.perkOrder.filter((k, i, a) => PERK_KEYS.indexOf(k) >= 0 && a.indexOf(k) === i);
    PERK_KEYS.forEach((k) => { if (cfg.perkOrder.indexOf(k) < 0) cfg.perkOrder.push(k); });
    ['focusBudget', 'banishBudget', 'rerollDeckBudget', 'rerollBudget'].forEach((k) => {
      const n = Math.round(Number(cfg[k] || 0));
      cfg[k] = isFinite(n) ? Math.max(0, Math.min(20, n)) : 0;
    });
    cfg.banishWhenFull = !!cfg.banishWhenFull;
    cfg.deityPriority = Array.isArray(cfg.deityPriority) ? [...new Set(cfg.deityPriority.filter((id) => typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id)))] : [];
    cfg.chestPerkOps = !!cfg.chestPerkOps;
    cfg.chestWishFirst = !!cfg.chestWishFirst;   // 舊存檔沒這個鍵＝走 DEFAULT 的 true，跟舊線前半「清單命中就選」一樣
    cfg.chestWishList = String(cfg.chestWishList || '').replace(/[<>&"']/g, ' ').slice(0, 400);
    // 下面五個數字會直接進 innerHTML 的 value="" 與文字節點（面板滑桿與監控列），
    // 之前的 clamp 只蓋到 chestMagnetDist，這幾個是漏網的。
    cfg.extraCdrPct = clampNum(cfg.extraCdrPct, 50, 0, 95);
    cfg.extraCdrBasic = !!cfg.extraCdrBasic;
    cfg.vacuumDist = clampNum(cfg.vacuumDist, 3000, 100, 3000);
    cfg.mobClusterDist = clampNum(cfg.mobClusterDist, 30, 10, 200);
    cfg.uiScale = clampNum(cfg.uiScale, 90, 60, 150);      // 範圍 60～150 不變，只有「沒數值時」改回 90
    cfg.uiOpacity = clampNum(cfg.uiOpacity, 50, 35, 100);  // 範圍 35～100 不變
    if (HOTKEYS.indexOf(cfg.hotkey) < 0 || HK_BLOCK[cfg.hotkey]) {   // 沒這欄／被手改壞／停在不能選的鍵 ⇒ 一律回 F4，並在頁首講原因
      if (HK_BLOCK[cfg.hotkey]) { hkKnock = cfg.hotkey + ' 這顆不能選：' + HK_BLOCK[cfg.hotkey] + ' ⇒ 已改用 F4'; }
      else if (String(cfg.hotkey).charAt(0) === 'F') hkKnock = cfg.hotkey + ' 已不在可選清單（只有 ' + HOTKEYS.join('／') + '）⇒ 已改用 F4' + (HK_RISK[cfg.hotkey] ? '（瀏覽器會用它：' + HK_RISK[cfg.hotkey] + '）' : '');
      cfg.hotkey = 'F4';
    }
    if (Number(cfg.spdBoost) <= 1 && cfg.auto2xSpeed) cfg.spdBoost = 2;   // 舊存檔的 2x 開關遷移成 spdBoost=2
    cfg.spdBoost = clampSpdBoost(cfg.spdBoost);
    cfg.auto2xSpeed = cfg.spdBoost >= 2;   // 收完再把鏡子鍵覆蓋成一致值（含被手改壞的 99x／負數）
  }
  sanitizeCfg();

  let skillPlans = {};
  try {
    const savedPlans = localStorage.getItem(PLANS_KEY);
    if (savedPlans) skillPlans = JSON.parse(savedPlans) || {};
  } catch (_) {}

  function saveCfg() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) {}
    queueRoleSnapshot();   // 改一項就記住這一隻，不用等換角色
  }
  function savePlans() {
    try { localStorage.setItem(PLANS_KEY, JSON.stringify(skillPlans)); } catch (_) {}
  }

  // =========================================================================
  // 主幹那 6 行由 updateMonitorUI() 直接寫 #monitor；這裡只負責 #monitor-detail 與展開鈕，
  // 文字比對過才動 DOM，跟著監控 400ms 一條跑，不另開計時器。
  function paintMonitorDetail() {
    const d = uiRefs.monDetail, b = uiRefs.monToggle, hint = uiRefs.monHint;
    if (!d || !b) return;
    const rows = ROBot.monitorDetail || [];
    const txt = rows.join('\n');
    if (d.textContent !== txt) d.textContent = txt;
    const open = !!cfg.monitorDetail && rows.length > 0;
    d.classList.toggle('hidden', !open);
    b.classList.toggle('hidden', rows.length === 0);
    // 沒有細節可看時整條工具列一起收：大廳態底下只留 6 行主幹，不會多出一條空白帶
    if (b.parentNode) b.parentNode.classList.toggle('hidden', rows.length === 0);
    const label = (open ? '▴ 收合詳細資訊' : '▾ 展開詳細資訊') + '（' + rows.length + ' 條）';
    if (b.textContent !== label) b.textContent = label;
    if (hint) {
      const h = open ? '局內即時資料：牌面次數／吸寶箱／鏡頭／預警圈等，這區自己捲，不會把面板撐出視窗'
        : (rows.length ? '另有 ' + rows.length + ' 條局內細節，要看就展開' : '');
      if (hint.textContent !== h) hint.textContent = h;
    }
  }

  // 無敵旗標的收回（舊線）：站方的 god 掛在 scene 上，原本只在 runExperimentalFeatures 的 else 分支清，
  // 而「F8 停止／角色死亡」兩條路都在那行之前就 return 了 ⇒ 關掉無敵人物仍死不了（玩家回報的那條）。
  // 只清我們自己開過的那個 scene；傳入 cur 時，站方換了 scene 物件而 god 還掛在當前這個上，也一起收回。
  function godRelease(cur) {
    const old = ROBot.godOnScene;
    if (old) { try { old.god = false; } catch (_) {} }
    if (cur && cur !== old && cur.god) { try { cur.god = false; } catch (_) {} }
    ROBot.godOnScene = null;
  }


  // =========================================================================
  // 4.9 序號授權（離線驗簽 · ECDSA P-256／SHA-256）
  // =========================================================================
  // 「管理端序號機」用私鑰簽序號，這裡只內嵌公鑰；買家貼序號→本機驗簽。
  // 1.0.4 起綁定方式只剩三種：通用／綁裝置碼／綁玩家帳號，全部在本機算完，一個外部請求都不發
  // （舊版那套「連外查 IP」整套移除：兩顆查詢站、localStorage 快取、12 小時寬限與自助改綁記錄都不要了）。
  // 判定順序固定：
  //   格式 → 內容 → 簽章 → 到期 → 綁定（裝置碼或玩家帳號）→ 系統時間水印（防調早時鐘續命）。
  // 序號格式： ROJERRY.<payload b64url>.<signature b64url>
  //   payload = G1|e=jerry|k=<核發 ID>|m=<T 試用|P 正式>|d=<綁定碼|0 不綁>|x=<到期 unix 秒>[|b=<綁定方式>][|a=<玩家帳號>]
  //   b 省略＝綁裝置碼（d=0 時是通用序號）；b=acct＝綁玩家帳號，a 欄帶帳號名稱給面板顯示。
  //   ip24／ip／ipr 是 1.0.3 以前的形狀：仍然「認得」，只為了顯示「IP 綁定已停用」而不是「序號內容不認識」，
  //   比對一律不放行（買家要換發帳號綁定序號）。
  const LIC_PUB_SPKI = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE5OfFGVepzmwB2kH-c6ybYNlJcomao3fIf85Y6azEnh5YOr_dSCW5EtoUnK3pshftCCk0WWB-ktPOr58ct-nH4Q';   // 產生器從 管理端序號機\keys\ 讀進來的「現況鑰」
  const LIC_PUB_SPKI_1130 = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE5OfFGVepzmwB2kH-c6ybYNlJcomao3fIf85Y6azEnh5YOr_dSCW5EtoUnK3pshftCCk0WWB-ktPOr58ct-nH4Q';   // 2026-11-30 那把：11-30 出貨檔內嵌的就是它，12-01 10:15 後又成為現況
  const LIC_PUB_SPKI_1201 = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEco-Txn5d0EZhes6wWRo6hudwZBy-t84Xadz660b3MRr-49LlWdgBoXwRRaYaUbKWyMUNduTILFiCggc8PfIufg';   // 2026-12-01 09:30～10:15 短暫那把：只有這段期間核發的序號需要它
  // 1.4.5 起腳本同時內嵌「現況鑰＋兩把歷史鑰」，驗簽時輪流試、任一通過即算本序號機核發。
  //   為什麼不只留一把：金鑰在 12-01 換過又換回，兩段期間核發的序號都還在效期內，而玩家手上的腳本沒辦法自己更新公鑰。
  //   這是公開金鑰、不是憑證，進 ZIP 也不會倒灌出核發能力；Set 去重是避免現況鑰重複 importKey。
  const licPubKeys = Array.from(new Set([LIC_PUB_SPKI, LIC_PUB_SPKI_1130, LIC_PUB_SPKI_1201]));
  const LIC_EDITION = 'jerry';
  const LIC_STORE_KEY = 'ro_jerrys_lic_v1';    // 驗通過的序號本體（換頁不用重貼）
  const LIC_DEV_KEY = 'ro_jerrys_dev_v1';       // 本機隨機 salt → 換算成裝置碼給賣家
  const LIC_WM_KEY = 'ro_jerrys_wm_v1';         // 見過的最大時間戳（水印）
  const LIC_IP_KEY = 'ro_jerrys_ip_v1';         // 1.0.3 以前留下的公網 IP 記錄（本輪開頁清掉，不再讀寫）
  const LIC_RB_KEY = 'ro_jerrys_rb_v1';         // 舊 ipr 序號的自助改綁記錄（同上，只清不讀）
  const LIC_ROLLBACK_MS = 10 * 60 * 1000;     // 時間可以漂，但不能往回漂超過 10 分鐘
  const LIC_REVERIFY_MS = 10 * 60 * 1000;     // 每 10 分鐘重驗一次簽章
  const LIC_ACCT_PREFIX = 'jerry|acct|';       // 與序號機 signcore.mjs 的 ACCT_PREFIX 同一字串，改一邊就驗不過
  const LIC_ACCT_MAX = 40;                     // 帳號名稱正規化後的長度上限（序號機 ACCT_MAX 同值）
  const LIC_ACCT_SCAN_MS = 1000;               // 帳號切換掃描節流：主迴圈每 tick 都掃太浪費
  const LIC_BIND_TEXT = { none: '通用', dev: '綁本機', acct: '綁玩家帳號' };
  // 已停用的綁定方式：只留在「認得」的清單裡，讓面板說得出原因，不參與任何比對。
  const LIC_IP_BIND_TEXT = { ip24: '綁 IP 網段', ip: '綁單一 IP', ipr: '綁單一 IP（可自助改綁）' };
  const LIC_IP_RETIRED_MSG = 'IP 綁定已在 1.0.4 停用，請向管理員換發帳號綁定序號';
  const SERIAL_RE = /^ROJERRY\.([A-Za-z0-9_-]{10,220})\.([A-Za-z0-9_-]{80,120})$/;

  const lic = {
    ok: false, checking: false, serial: '', reason: '尚未啟用序號（自動功能全停）', hold: '', err: '',
    mode: '', keyId: '', expMs: 0, bound: false, dev: '', reverifyAt: 0,
    bind: '', lockCode: '',
    acctName: '', acctId: '', acctKey: '', acctGuest: false, acctPending: false, acctScanAt: 0, acctCode: '', lastCode: '',
    verifiedAcctKey: '', verifiedAcctName: '',
  };
  let licRevision = 0;
  let licDevCache = '';
  let licWm = 0;
  let licWmSavedAt = 0;

  const licGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
  const licSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const licTextBytes = (s) => new TextEncoder().encode(s);

  function licB64url(txt) {
    const b64 = txt.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // 與序號機 signcore.mjs 的 base32 完全同一張表（32 碼、拿掉 I 與 O）
  const LIC_B32 = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function licB32(bytes, n) {
    let out = '';
    let acc = 0;
    let bits = 0;
    for (let i = 0; i < bytes.length; i++) {
      acc = (acc << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) { bits -= 5; out += LIC_B32.charAt((acc >>> bits) & 31); }
    }
    return out.slice(0, n);
  }

  const licNormCode = (s) => String(s || '').toUpperCase().replace(/[^2-9A-Z]/g, '');
  const licGroupCode = (s) => { const c = licNormCode(s); return c.length === 10 ? c.slice(0, 5) + '-' + c.slice(5) : c; };

  // 裝置碼＝本機 salt 的 sha256 前 10 碼。salt 存在 localStorage，清站方資料會換一台「新裝置」，
  // 這點買家要知情（所以綁機序號遺失得重新核發，通用序號不受影響）。
  async function licDeviceCode() {
    if (licDevCache) return licDevCache;
    if (!window.crypto || !crypto.subtle) return '';   // 非安全內容（http）跑不了 sha256／驗簽，別在這裡拋例外
    let salt = licGet(LIC_DEV_KEY, '');
    if (!/^[0-9a-f]{32,64}$/.test(salt)) {
      const buf = new Uint8Array(16);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
      else for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 256);
      salt = Array.prototype.map.call(buf, (b) => b.toString(16).padStart(2, '0')).join('');
      licSet(LIC_DEV_KEY, salt);
    }
    const digest = await crypto.subtle.digest('SHA-256', licTextBytes('jerry|dev|' + salt));
    licDevCache = licB32(new Uint8Array(digest), 10);
    return licDevCache;
  }

  // ── 綁定方式與玩家帳號（取代 1.0.3 以前的公網 IP 綁定） ──────────────────
  // 與序號機 bindOf() 同一規則：沒有 b 欄時，d=0 是通用、d 有值是綁裝置碼
  const licBindOf = (p) => (p && p.b) || (p && p.d === '0' ? 'none' : 'dev');
  const licIsIpBind = (b) => !!LIC_IP_BIND_TEXT[b];
  const licBindText = (b) => LIC_BIND_TEXT[b] || LIC_IP_BIND_TEXT[b] || LIC_BIND_TEXT.dev;

  // 帳號正規化：'|' 丟掉（payload 以 | 分欄）、控制字元壓成空格、trim、轉小寫、連續空格壓一格。
  // 必須與序號機 normAcct() 逐字相同，否則買家面板顯示的帳號與賣家核發的會算出兩組綁定碼。
  function licNormAcct(name) {
    return String(name === null || name === undefined ? '' : name).replace(/\|/g, '').replace(/[\x00-\x1f]/g, ' ').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  // 綁定碼＝sha256(前綴＋正規化名稱) 的 base32 前 10 碼，與序號機 acctLockCode() 同一算法。
  async function licAcctLockCode(name) {
    const n = licNormAcct(name);
    if (!n || n.length > LIC_ACCT_MAX || !window.crypto || !crypto.subtle) return '';
    const digest = await crypto.subtle.digest('SHA-256', licTextBytes(LIC_ACCT_PREFIX + n));
    return licB32(new Uint8Array(digest), 10);
  }

  // 帳號身分直接讀站方自己那份 session（currentAccount() 在同一模組範圍內，只取 id／name，不碰 token）。
  //   avail=false 站方函式不見了（站方改版）；logged=false 還沒登入；guest=true 訪客模式（name 是空的）。
  function licAcctView() {
    const v = { avail: false, logged: false, guest: false, name: '', id: '', key: '' };
    if (typeof currentAccount !== 'function') return v;
    v.avail = true;
    const a = currentAccount();
    if (!a) return v;
    v.logged = true;
    v.guest = !!a.guest;
    v.name = String(a.name || '').trim();
    v.id = String(a.id || '');
    v.key = (a.guest ? 'g' : 'a') + v.id;
    return v;
  }

  // 1.0.3 以前會把查到的公網 IP 留在本機；綁定改版後那兩顆鍵沒有任何讀取者，開頁時清一清。
  // 只清自己的鍵，站方與其他腳本的資料一概不動。
  function licDropIpTrace() {
    for (const k of [LIC_IP_KEY, LIC_RB_KEY]) {
      try { if (localStorage.getItem(k) !== null) localStorage.removeItem(k); } catch (_) {}
    }
  }

  function licParsePayload(txt) {
    const parts = String(txt || '').split('|');
    // 6 欄＝通用／綁裝置、7 欄＝舊版綁 IP（已停用）、8 欄＝綁玩家帳號
    if (parts.length !== 6 && parts.length !== 7 && parts.length !== 8) return null;
    if (parts[0] !== 'G1' || parts[1] !== 'e=' + LIC_EDITION) return null;
    const out = {};
    for (let i = 2; i < parts.length; i++) {
      const p = parts[i];
      const eq = p.indexOf('=');
      if (eq < 1) return null;
      out[p.slice(0, eq)] = p.slice(eq + 1);
    }
    if (!out.k || (out.m !== 'T' && out.m !== 'P') || !out.d) return null;
    if (!/^\d{1,12}$/.test(String(out.x))) return null;
    if (out.b && !LIC_BIND_TEXT[out.b] && !LIC_IP_BIND_TEXT[out.b]) return null;   // 不認識的綁定方式＝別的版本的序號
    if (out.d !== '0' && !/^[2-9A-Z]{10}$/.test(out.d)) return null;
    // a 欄只有綁帳號序號有；名稱不做大小寫折衷（簽進去之前已正規化），這裡只擋控制字元與分隔符
    if (out.a !== undefined) {
      if (out.b !== 'acct') return null;
      if (!/^[^\x00-\x1f|]{1,60}$/.test(String(out.a))) return null;
    }
    if (out.b === 'acct' && !out.a) return null;
    return out;
  }

  const licDateText = (ms) => {
    try {
      return new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short' }).format(new Date(ms));
    } catch (_) { return new Date(ms).toLocaleString(); }
  };

  async function licVerify(serialRaw) {
    const serial = String(serialRaw || '').trim();
    const m = SERIAL_RE.exec(serial);
    if (!m) return { ok: false, code: 'format', msg: '序號格式不對：請整段複製（ROJERRY. 開頭、中間有個小數點）' };
    if (!window.crypto || !crypto.subtle) return { ok: false, code: 'context', msg: '這頁不是 https，瀏覽器不給驗簽（請從 https 的站方頁面開啟）' };
    let payloadTxt = '';
    let sig = null;
    try {
      payloadTxt = new TextDecoder().decode(licB64url(m[1]));
      sig = licB64url(m[2]);
    } catch (_) { return { ok: false, code: 'format', msg: '序號讀不出來，可能被截斷，請重新整段貼' }; }
    const p = licParsePayload(payloadTxt);
    if (!p) return { ok: false, code: 'payload', msg: '這是一枚別的伺服器／舊版腳本的序號，本版不認' };
    let good = false;
    // 多公鑰輪流驗：順序是刻意的——先現況鑰（新核發的號走這條，一次就中），再依時間序補上歷史鑰。
    //   importKey 拋出代表內嵌公鑰本身壞了（檔被改過／截斷），直接回 key 錯、不退到下一把，
    //   否則「檔被截掉一段」會被當成正常通過，玩家看到的是功能全開、其實是驗證器掛了。
    for (const spki of licPubKeys) {
      let key = null;
      try {
        key = await crypto.subtle.importKey('spki', licB64url(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      } catch (_) { return { ok: false, code: 'key', msg: '腳本內嵌公鑰壞了，請向賣家要新版腳本' }; }
      try {
        good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, licTextBytes(payloadTxt));
      } catch (_) { good = false; }
      if (good) break;
    }
    if (!good) return { ok: false, code: 'sig', msg: '序號驗證失敗：簽名不符（不是本序號機核發的，或中間被改過字）' };
    const expMs = Number(p.x) * 1000;
    if (!expMs || expMs <= Date.now()) return { ok: false, code: 'expired', msg: '序號已到期（到期 ' + licDateText(expMs) + '），請續購' };
    const bind = licBindOf(p);
    // 舊的綁 IP 序號放在到期之後判：過期就先講過期，否則買家會以為是綁定問題去糾結 IP。
    if (licIsIpBind(bind)) return { ok: false, code: 'retired', msg: LIC_IP_RETIRED_MSG + '（這枚原本是' + LIC_IP_BIND_TEXT[bind] + '）' };
    if (bind === 'dev') {
      const dev = await licDeviceCode();
      if (p.d !== '0' && licNormCode(p.d) !== licNormCode(dev)) {
        return { ok: false, code: 'device', msg: '這枚序號綁的是別台裝置 · 本機裝置碼 ' + licGroupCode(dev) };
      }
      return { ok: true, payload: p, expMs, bound: p.d !== '0', dev, bind: 'dev' };
    }
    if (bind !== 'acct') return { ok: true, payload: p, expMs, bound: false, bind: 'none', lockCode: '0' };

    // 綁玩家帳號：讀站方 session 的登入名稱算綁定碼。讀不到名稱（未登入／訪客）時先擋並等下一次掃描，
    // 不比對、也不清掉序號本體，買家登入後會自己綠回來。
    const v = licAcctView();
    if (!v.avail) return { ok: false, code: 'context', msg: '讀不到站方帳號資料（站方頁面結構變動），請向管理員反應並附上面板截圖' };
    if (!v.logged) return { ok: false, code: 'acctwait', wait: true, msg: '尚未偵測到遊戲帳號：請先登入站方帳號，序號會自動重新比對' };
    if (!v.name) return { ok: false, code: 'guest', wait: true, msg: '目前是訪客模式，請用正式帳號登入（綁帳號的序號要比較帳號名稱）' };
    const live = await licAcctLockCode(v.name);
    if (live && live === licNormCode(p.d)) {
      return { ok: true, payload: p, expMs, bound: true, bind: 'acct', lockCode: p.d, acctName: v.name, acctId: v.id, acctKey: v.key, acctGuest: v.guest };
    }
    return {
      ok: false, code: 'acct', msg: '這枚序號綁的是「' + (p.a || '未知帳號') + '」，目前是「' + v.name + '」· 本機綁定碼 '
        + (live ? licGroupCode(live) : '算不出來') + '（名稱大小寫與多餘空格不影響，換帳號就要換發序號）',
    };
  }

  function licSuspendEffects() {
    if (ROBot.redScene) releaseRedHook();
    if (ROBot.godOnScene) godRelease();
  }

  function licLock(msg, code) {
    lic.ok = false;
    licSealDrop();
    licSuspendEffects();      // 失效當場收回，不留舊參數
    lic.reason = msg;
    lic.hold = '';
    lic.err = '';
    lic.reverifyAt = 0;
    // 只有「還沒讀到帳號／訪客模式」這種暫態才重試；帳號不符、序號過期都是確定結論，不要無限重驗。
    lic.acctPending = code === 'acctwait' || code === 'guest';
    lic.lastCode = code || '';   // 帳號不符也是一種「等帳號換回來就好」的暫態，掃描時要認得出來
  }

  function licApply(serial, res) {
    lic.ok = true;
    licSealApply();   // 驗簽成功才發：功能要的參數從這裡才存在（改布爾值生不出來）
    lic.serial = String(serial || '').trim();
    lic.mode = res.payload.m;
    lic.keyId = res.payload.k;
    lic.expMs = res.expMs;
    lic.bound = res.bound;
    lic.dev = res.dev || '';
    lic.bind = res.bind || 'dev';
    lic.lockCode = res.lockCode || res.payload.d;
    lic.verifiedAcctKey = res.bind === 'acct' ? res.acctKey : '';
    lic.verifiedAcctName = res.bind === 'acct' ? res.acctName : '';
    if (res.acctName) lic.acctName = res.acctName;
    if (res.acctId) lic.acctId = res.acctId;
    if (res.acctKey) lic.acctKey = res.acctKey;
    if (res.acctName) lic.acctGuest = !!res.acctGuest;
    lic.acctPending = false;
    lic.lastCode = '';
    lic.reason = '';
    lic.hold = '';
    lic.err = '';
    lic.reverifyAt = Date.now() + LIC_REVERIFY_MS;
    // 水印只往前推、不往回退：否則清掉 localStorage 重貼序號就能把時鐘防調早一起歸零。
    licWm = Math.max(licWm, Date.now());
    licSet(LIC_STORE_KEY, lic.serial);
    licSet(LIC_WM_KEY, String(licWm));
  }

  function licClear(keepSerial) {
    ++licRevision;
    lic.checking = false;
    licLock(keepSerial ? '序號已被清除，請重新貼序號' : '尚未啟用序號（自動功能全停）');
    lic.serial = '';
    lic.mode = '';
    lic.keyId = '';
    lic.expMs = 0;
    lic.bound = false;
    lic.bind = '';
    lic.lockCode = '';
    lic.acctPending = false;
    lic.lastCode = '';
    try { localStorage.removeItem(LIC_STORE_KEY); } catch (_) {}
  }

  // 帳號綁定的序號要跟著帳號走：換帳號（或登出、改訪客）時這一枚就不算數了，
  // 反過來「先貼序號、後登入」也要自動補驗，否則買家會卡在「尚未偵測到遊戲帳號」那一句。
  function licAcctScan() {
    const t = Date.now();
    if (t - lic.acctScanAt < LIC_ACCT_SCAN_MS) return;
    lic.acctScanAt = t;
    if (lic.checking) return;
    const v = licAcctView();
    const changed = v.key !== lic.acctKey || v.name !== lic.acctName;
    lic.acctKey = v.key;
    lic.acctId = v.id;
    lic.acctGuest = v.guest;
    if (v.name) lic.acctName = v.name;
    if (lic.ok && lic.bind === 'acct' && (changed || v.key !== lic.verifiedAcctKey || v.name !== lic.verifiedAcctName)) { licAcctReverify(); return; }
    if (!changed) return;
    // 沒讀到帳號（acctwait／訪客）與「綁的是別的帳號」都算暫態：買家登錯帳號再登回來，
    // 不該逼他重新貼序號或重新整理。只在帳號真的換過時重驗一次，不會每 tick 驗簽。
    if (!lic.ok && lic.serial && (lic.acctPending || lic.lastCode === 'acct') && v.logged && v.name) licAcctReverify();
  }

  function licAcctReverify() {
    const revision = ++licRevision;
    const serial = lic.serial;
    lic.checking = true;
    licRefreshUi();
    licVerify(serial).then((res) => {
      if (revision !== licRevision) return;
      lic.checking = false;
      if (res.ok) licApply(serial, res);
      else licLock(res.msg, res.code);
      licRefreshUi();
    }, () => { if (revision !== licRevision) return; lic.checking = false; licRefreshUi(); });
  }

  // 主迴圈每 tick 呼叫：只吃快取與到期判斷，不做非同步工作（帳號掃描有節流，同一次載入最多 1 秒一趟）
  function licAllowed() {
    licAcctScan();
    if (!lic.ok) { licSuspendEffects(); return false; }
    if (lic.bind === 'acct') {
      const v = licAcctView();
      if (lic.checking || !v.logged || v.guest || v.key !== lic.verifiedAcctKey || v.name !== lic.verifiedAcctName) {
        lic.hold = '帳號已變動，等待重新驗證';
        licSuspendEffects();
        return false;
      }
    }
    const t = Date.now();
    if (licWm - t > LIC_ROLLBACK_MS) {
      // 只「暫停」不清序號：把時鐘調回正確時間就自動恢復，不用重貼（誤調時鐘的人不必聯絡賣家）
      lic.hold = '偵測到系統時間被調早約 ' + Math.round((licWm - t) / 60000) + ' 分鐘，調回正確時間才能繼續';
      licSuspendEffects();
      return false;
    }
    lic.hold = '';
    if (t >= lic.expMs) { licLock('序號已到期（' + licDateText(lic.expMs) + '），請續購'); return false; }
    if (t > licWm) {
      licWm = t;
      if (t - licWmSavedAt > 60000) { licWmSavedAt = t; licSet(LIC_WM_KEY, String(t)); }
    }
    if (lic.reverifyAt && t > lic.reverifyAt) {
      lic.reverifyAt = t + LIC_REVERIFY_MS;
      // 綁定全部在本機算，重驗不需要連外；綁帳號的帳號變動由 licAcctScan 照顧
      const revision = licRevision;
      const serial = lic.serial;
      licVerify(serial).then((res) => {
        if (revision !== licRevision || serial !== lic.serial) return;
        if (res.ok) lic.lockCode = res.lockCode || lic.lockCode;
        else licLock(res.msg, res.code);
        licRefreshUi();
      }, () => { /* 驗簽本身出錯就等下一輪，不要因為一次例外把買家鎖住 */ });
    }
    return true;
  }

  function licStatusText() {
    if (!lic.ok) return (lic.checking ? '⏳ 序號驗證中… ' : '🔒 ') + lic.reason;
    // hold（暫停）比 err（上次貼錯）優先：前者代表現在真的不給跑，使用者要看到的是這件事
    if (lic.hold) return '⏸ ' + lic.hold;
    if (lic.err) return '⚠ ' + lic.err + '（既有序號繼續用）';
    const left = lic.expMs - Date.now();
    const label = lic.mode === 'T' ? '試用序號' : '正式序號';
    const leftTxt = left > 86400000 ? '剩 ' + Math.ceil(left / 86400000) + ' 天'
      : left > 3600000 ? '剩 ' + Math.ceil(left / 3600000) + ' 小時'
        : '剩 ' + Math.max(1, Math.round(left / 60000)) + ' 分鐘';
    const bindTxt = lic.bind === 'none' ? ' · 通用'
      : (lic.bind === 'acct' ? ' · 綁帳號 ' + (lic.acctName || '？') : ' · 綁本機');
    return '✅ ' + label + ' · 到期 ' + licDateText(lic.expMs) + '（' + leftTxt + '）' + bindTxt + ' · 核發 ' + lic.keyId;
  }

  // 〔序號〕頁的「本機帳號」列：綁帳號序號要傳這組名稱，所以不管序號有沒有生效都要顯示。
  // 名稱來自站方 session（本機可改），會進 innerHTML，一律先過 htmlSafe。
  function acctViewText() {
    const v = licAcctView();
    if (!v.logged) return '尚未登入（站方沒有帳號 session）';
    const shown = v.name || (v.guest ? '訪客模式（沒有帳號名稱）' : '讀取中…');
    return v.id ? shown + ' · id ' + v.key : shown;
  }

  function acctViewMeta() {
    const v = licAcctView();
    const code = lic.acctCode ? ' · 綁定碼 ' + licGroupCode(lic.acctCode) : '';
    if (lic.ok && lic.bind === 'acct') return '這組帳號就是序號綁定的帳號' + code;
    if (!v.logged) return '登入站方帳號後面板會自動重驗綁帳號的序號';
    if (v.guest) return '訪客模式用不了綁帳號的序號，請改登入正式帳號';
    if (!v.name) return '站方 session 裡沒有名稱，重新整理或重新登入一次';
    return '綁帳號的序號傳這組名稱給管理員即可' + code;
  }

  // 綁定碼要 sha256（非同步）：名稱沒換過就吃快取，面板每 tick 重繪也不會一直算。
  let licAcctCodeName = '';
  function licAcctCodeRefresh(name) {
    const n = licNormAcct(name);
    if (!n) { lic.acctCode = ''; licAcctCodeName = ''; return; }
    if (n === licAcctCodeName) return;
    licAcctCodeName = n;
    licAcctLockCode(n).then((code) => {
      if (licAcctCodeName !== n) return;   // 算完之前帳號又換了，這組已過期
      lic.acctCode = code;
      licRefreshUi();
    }, () => { if (licAcctCodeName === n) licAcctCodeName = ''; });
  }

  function licBoot() {
    const revision = ++licRevision;
    licWm = Number(licGet(LIC_WM_KEY, '0')) || 0;
    licDropIpTrace();
    // 帳號快照要延後：licBoot 是在腳本頂層跑的，站方的 SITE_SESSION_KEY 那時還在「暫時初始化前」
    // （TDZ），在這裡直接讀會整座面板都建不起來。非同步續體一定在整份腳本求值完之後才執行，才安全。
    const snapAcct = () => {
      const view = licAcctView();
      lic.acctKey = view.key;
      lic.acctId = view.id;
      lic.acctName = view.name;
      lic.acctGuest = view.guest;
      licAcctCodeRefresh(view.name);
    };
    const saved = licGet(LIC_STORE_KEY, '');
    if (!saved) {
      licDeviceCode().then((d) => { if (revision !== licRevision) return; lic.dev = d; snapAcct(); licRefreshUi(); });
      return;
    }
    lic.serial = saved;
    lic.checking = true;
    licDeviceCode().then((d) => { if (revision !== licRevision) return null; lic.dev = d; snapAcct(); return licVerify(saved); }).then((res) => {
      if (revision !== licRevision) return;
      lic.checking = false;
      if (res.ok) licApply(saved, res);
      else licLock(res.msg, res.code);
      licRefreshUi();
    }).catch(() => { if (revision !== licRevision) return; lic.checking = false; licLock('序號驗證出錯，請重新貼一次'); licRefreshUi(); });
  }

  // 面板上的「啟用」鈕：一律回傳 promise，讓事件處理自己決定要不要清輸入框
  function licSubmit(raw) {
    const revision = ++licRevision;
    const serial = String(raw || '').trim();
    if (!serial) { lic.checking = false; licLock('序號欄位是空的'); licRefreshUi(); return Promise.resolve({ ok: false, msg: '序號欄位是空的' }); }
    lic.checking = true;
    lic.reason = '';
    licRefreshUi();
    // 綁定碼全部本機算，不需要任何連外；名稱還沒讀到時 licVerify 會回 acctwait，等掃描自動補驗
    return licDeviceCode().then((d) => { if (revision !== licRevision) return null; lic.dev = d; return licVerify(serial); }).then((res) => {
      if (revision !== licRevision) return { ok: false, stale: true };
      lic.checking = false;
      if (res.ok) licApply(serial, res);
      // 已經有有效序號時，貼到打錯字的序號只標錯誤，不要把正在用的人踢下線（重新整理才能救回來那種）
      else if (lic.ok) lic.err = res.msg;
      else licLock(res.msg, res.code);
      // 「先貼序號、後登入」是綁帳號序號的常態：簽章那關已經過了，只是暫時讀不到帳號。
      // 把這一枚留在 lic.serial（不寫進 localStorage），licAcctScan 偵測到帳號出現就自己補驗，買家不必重貼。
      if (res.wait && !lic.ok) lic.serial = serial;
      licAcctCodeRefresh(licAcctView().name);
      licRefreshUi();
      return res;
    }, (err) => {
      if (revision !== licRevision) return { ok: false, stale: true };
      lic.checking = false;
      const msg = '驗證失敗：' + (err && err.message ? err.message : String(err));
      if (lic.ok) lic.err = msg; else licLock(msg);
      licRefreshUi();
      return { ok: false, msg: lic.ok ? msg : lic.reason };
    });
  }

  // 面板控件由 buildUI 填進來（不碰 uiRefs：它在檔案後面才宣告，這裡先給空殼避免踩 TDZ）
  let licUi = {};
  function licRefreshUi() {
    const status = licStatusText();
    const on = lic.ok && !lic.hold;
    if (licUi.state && licUi.state.textContent !== status) licUi.state.textContent = status;
    if (licUi.card) licUi.card.className = 'lic-card ' + (on ? 'lic-ok' : 'lic-bad');
    if (licUi.chip) {
      const t = on ? (lic.mode === 'T' ? '🔑 試用中' : '🔑 已授權') : (lic.ok ? '⏸ 時間異常' : '🔒 未授權');
      if (licUi.chip.textContent !== t) licUi.chip.textContent = t;
      licUi.chip.className = 'lic-chip ' + (on ? 'ok' : 'bad');
    }
    if (licUi.dev && lic.dev) {
      const g = licGroupCode(lic.dev);
      if (licUi.dev.textContent !== g) licUi.dev.textContent = g;
    }
    // 本機帳號列：內容只來自站方自己的 session，綁哪個帳號、算出什麼綁定碼都看得見（買家截圖就能對帳）
    if (licUi.acct || licUi.acctMeta) {
      // 這裡只畫「本機帳號」列。不能順手把 lic.acctKey／lic.acctName 一起同步過去：
      // 那兩欄是「上一次驗證比對的是哪組帳號」的基準，被 UI 先改掉之後 licAcctScan 就永遠看不到帳號換過，
      // 換帳號（或登出）之後這一枚會留著 ✅ 不收回。
      const v = licAcctView();
      lic.acctId = v.id;
      lic.acctGuest = v.guest;
      licAcctCodeRefresh(v.name);
      const shown = acctViewText();
      if (licUi.acct && licUi.acct.textContent !== shown) licUi.acct.textContent = shown;
      const meta = acctViewMeta();
      if (licUi.acctMeta && licUi.acctMeta.textContent !== meta) licUi.acctMeta.textContent = meta;
    }
    if (licUi.hint) {
      licUi.hint.textContent = on
        ? (cfg.enabled ? '自動功能執行中；到期前面板都會顯示剩餘時間' : '序號已生效：按 ' + hkLabel() + ' 或「啟動」開始')
        : (lic.ok ? '序號還在，只是電腦時間比之前記錄的還早：調回正確時間就自動恢復'
          : '貼上賣家給的序號（ROJERRY. 開頭）再按「啟用」；綁帳號的序號要給上面那組「本機帳號」，綁裝置碼的才要給裝置碼');
    }
    licTabNudge();   // 未授權時把面板停在〔序號〕頁，買家不用自己找
  }

  // 序號搬進〔序號〕分頁後，第一次用的買家可能不知道要點它：未授權時進場自動停在那一頁。
  // 只做一次（licTabDone），他之後自己切頁就不再搶回來；已授權的人完全不動他的分頁記憶。
  let licTabDone = false;
  const LIC_TAB_KEYS = ['lic', 'stat', 'adv', 'skill', 'deity', 'job', 'chest', 'exp', 'equip', 'risk'];
  function licSetTab(t) {
    const root = licUi.root;
    if (!root || !root.querySelectorAll) return false;
    const btns = root.querySelectorAll('.tab-btn[data-tab]');
    if (!btns.length) return false;
    cfg.activeTab = t; saveCfg();
    btns.forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    LIC_TAB_KEYS.forEach((k) => { const el = root.getElementById('tab-' + k); if (el) el.classList.toggle('hidden', k !== t); });
    if (typeof fitPanel === 'function') fitPanel();
    return true;
  }
  function licTabNudge() {
    if (licTabDone) return;
    if (lic.checking) return;   // 序號還在非同步驗簽：此刻 lic.ok=false 只是暫態，搶分頁會把已授權的人從原本的頁面踢走
    if ((lic.ok && !lic.hold) || cfg.activeTab === 'lic') { licTabDone = true; return; }
    if (licSetTab('lic')) licTabDone = true;
  }

  // 本線維持「載入一律收合」（boot 已把 cfg.minimized 釘成 true）：序號層回歸不改變這條政策。
  //   未授權的人看得到收合的標題列與 🔒 徽章，點開面板就停在〔序號〕分頁（licTabNudge）。


  // ── 1.3.0 序號結構綁定（本輪接回）：功能要用的是「驗簽成功才發的參數物件」，不是一個布林值 ──
  //   licAllowed() 保留，繼續負責到期／時間回撥判斷與面板措辭；代按閘改走 licSealed()。
  //   未解開 ⇒ 節流欄位回 Infinity ⇒「還在節流」恆真 ⇒ 一次都不按（fail-closed，不會亂按、不會狂點）。
  const SEAL_PARAMS = { retryGap: 330, confirmGap: 110, bankGap: 450 };
  // 驗簽成功才發：把參數綁進 ROBot.seal。附一次範圍檢查，避免日後有人把 SEAL_PARAMS 改成 0 造成狂點。
  function licSealApply() {
    const p = { ...SEAL_PARAMS };
    if (!(p.retryGap >= 1 && p.retryGap <= 60000) || !(p.confirmGap >= 1 && p.confirmGap <= 60000)
      || !(p.bankGap >= 1 && p.bankGap <= 60000)) { ROBot.seal = null; return null; }
    ROBot.seal = p;
    return ROBot.seal;
  }
  function licSealDrop() { ROBot.seal = null; }
  // 動作路徑真正的閘：要有「發出來的參數物件」才準代按（licAllowed 的布爾判定照樣要過）。
  function licSealed() { return !!(ROBot.seal && lic.ok && licAllowed()); }
  // 節流參數來源：沒發到 seal 就是 Infinity ⇒ 判斷恆真 ⇒ 不動作。
  const licThrottle = () => ROBot.seal || { retryGap: Infinity, confirmGap: Infinity, bankGap: Infinity };

  const LIC_TASK_CANCEL = Symbol('license task cancelled');
  // 長流程（賣物／存倉／信箱／換裝／換卡）中途失效時用：seal 換掉或驗簽失效就當場停手。
  function licTaskOk(seal) { return !!(seal && ROBot.seal === seal && licSealed()); }

  licBoot();

  // ── 舊線依「帳號＋角色」記憶設定 ──────────────────────────────────
  // 同一臺電腦同時開好幾個頁籤、不同角色時，整份 cfg（含 F8 停止態、各開關與滑桿）會互相蓋掉。
  // 快照以「帳號 id＋角色名」為索引（同名角色在不同帳號下是兩份設定），角色名一變就存舊的、載入新的。
  // 只寫腳本自己的 localStorage key，不碰站方存檔、不上傳。
  const ROLES_KEY = 'ro_jerrys_roles_v1';
  let roleCfgs = {};
  try {
    const savedRoles = localStorage.getItem(ROLES_KEY);
    if (savedRoles) roleCfgs = JSON.parse(savedRoles) || {};
  } catch (_) {}
  if (!roleCfgs || typeof roleCfgs !== 'object' || Array.isArray(roleCfgs)) roleCfgs = {};

  // 「這個帳號最近玩哪個角色」：站方沒有這個記憶（選角預設落在最小有人的 slot），自動登入要靠它。
  // 不再另開第 4 把 key，也不再有「記憶目前角色」按鈕 —— 直接記在角色快照同一份儲存裡，
  // 保留欄位名 #seen：真正的角色索引一定是 a<id>·名 / g<id>·名，永遠不會以 # 開頭，不會撞鍵。
  const ROLE_SEEN_FIELD = '#seen';
  // V0.17.0.10：「新角色一律從預設值開始」的升級標記。真正的角色索引一定以 a／g 開頭，不會撞鍵。
  //   升級後第一次換角仍沿用目前設定（避免一升版就把玩家正在用的那隻清空），標記落盤後新角色才真的回預設。
  const ROLE_DEFAULTS_FIELD = '#perRole';
  function seenMap() {
    const m = roleCfgs[ROLE_SEEN_FIELD];
    if (m && typeof m === 'object' && !Array.isArray(m)) return m;
    roleCfgs[ROLE_SEEN_FIELD] = {};
    return roleCfgs[ROLE_SEEN_FIELD];
  }
  function markRoleSeen() {
    const ak = accountKey();
    if (!ak || !ROBot.roleName) return false;
    const map = seenMap();
    const cur = map[ak];
    const t = Date.now();
    if (cur && cur.role === ROBot.roleName && t - Number(cur.at || 0) < 60000) return false;
    map[ak] = { role: ROBot.roleName, at: t };
    saveRoles();
    return true;
  }
  function lastRoleForAccount(ak) {
    if (!ak) return '';
    const e = roleCfgs[ROLE_SEEN_FIELD];
    const v = e && typeof e === 'object' ? e[ak] : null;
    return v && typeof v.role === 'string' ? v.role : '';
  }

  function saveRoles() {
    try { localStorage.setItem(ROLES_KEY, JSON.stringify(roleCfgs)); } catch (_) {}
  }


  // 角色快照原本只在「換成一隻不同的角色」當下才把舊角色那份存下來 —— 改完設定直接關網頁、
  // 或整局都只玩同一隻角色時，per-role 快照永遠是舊的（只有全域 cfg 有存）。
  // 改成「改一項就記這一隻」：debounce 1.2 秒合併連點（滑桿拖動很頻繁），關頁／切到背景再補存一次。
  // 只寫腳本自己的 ROLES_KEY，不碰站方存檔。
  let roleSnapTimer = 0;
  function snapshotCurrentRole() {
    roleSnapTimer = 0;
    if (!cfg.roleMemory || !ROBot.roleKey) return false;
    try {
      roleCfgs[ROBot.roleKey] = JSON.parse(JSON.stringify(cfg));
      saveRoles();
      return true;
    } catch (_) { return false; }
  }
  function queueRoleSnapshot() {
    if (!cfg.roleMemory || !ROBot.roleKey) return;
    if (roleSnapTimer) clearTimeout(roleSnapTimer);
    roleSnapTimer = setTimeout(snapshotCurrentRole, 1200);
  }
  function flushRoleSnapshot() {
    if (roleSnapTimer) { clearTimeout(roleSnapTimer); roleSnapTimer = 0; }
    snapshotCurrentRole();
  }
  addEventListener('pagehide', flushRoleSnapshot);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushRoleSnapshot(); });

  // 上一代的手動綁定（第 4 把 key ro_jerry_bot_bind_v10）就地搬家成「最近玩過」的初始值，之後只留三把 key。
  // 已經有記錄的帳號不被舊綁定蓋掉。
  try {
    const LEGACY_BIND_KEY = 'ro_jerry_bot_bind_v10';
    const legacyRaw = localStorage.getItem(LEGACY_BIND_KEY);
    if (legacyRaw) {
      const old = JSON.parse(legacyRaw) || {};
      const map = seenMap();
      let moved = false;
      for (const [ak, nm] of Object.entries(old)) {
        if (!ak || ak === ROLE_SEEN_FIELD || typeof nm !== 'string' || !nm || map[ak]) continue;
        map[ak] = { role: nm, at: 0 };
        moved = true;
      }
      if (moved || Object.keys(map).length) saveRoles();
      localStorage.removeItem(LEGACY_BIND_KEY);
    }
  } catch (_) {}

  function roleKeyOf(name) {
    const ak = accountKey();
    return ak ? ak + '·' + name : name;
  }

  function currentRoleName() {
    // 站方角色名有三個地方：局內 HUD（#hud-name 的第一個 span）、大廳頭頂標籤（.lobby-name.self）、
    // 選角畫面目前選中的槽位。依「看得見的那個」優先，避免拿到上一個角色留下的殘值。
    const read = (el) => {
      if (!el) return '';
      try { if (!isVis(el)) return ''; } catch (_) { return ''; }
      const t = String(el.textContent || '').trim();
      return t.length >= 2 && t.length <= 24 ? t : '';
    };
    try {
      const hud = document.querySelector('#hud-name span');
      const inHud = read(hud);
      if (inHud) return inHud;
      const inLobby = read(document.querySelector('#lobby-labels .lobby-name.self'));
      if (inLobby) return inLobby;
      const inChar = read(document.querySelector('#charselect .slot.selected .slot-name'));
      if (inChar) return inChar;
      const p = (ROBot.scene && ROBot.scene.player) || (ROBot.lobby && ROBot.lobby.player);
      const nm = p && p.name;
      if (nm && String(nm).trim().length >= 2) return String(nm).trim();
    } catch (_) {}
    return '';
  }

  function tickRoleMemory() {
    const name = currentRoleName();
    if (!name) return;
    if (name === ROBot.roleName) { markRoleSeen(); return; }   // 同一隻角色：只更新「最近玩過」
    const first = !ROBot.roleName;
    if (ROBot.roleName && cfg.roleMemory) {
      try { roleCfgs[ROBot.roleKey || ROBot.roleName] = JSON.parse(JSON.stringify(cfg)); } catch (_) {}
    }
    ROBot.roleName = name;
    ROBot.autoCardDoneForRun = false;
    ROBot.cardStatus = '';
    state.stageChapterEmptyUntil = {};
    resetWalkCheck();
    ROBot.roleKey = roleKeyOf(name);
    markRoleSeen();          // 「這個帳號最近玩誰」跟 roleMemory 開不開無關（自動登入要用）
    if (!cfg.roleMemory) return;
    // 早期版本只以角色名當索引，第一次遇到時把舊快照搬過來，不要讓使用者以為設定掉了。
    let saved = roleCfgs[ROBot.roleKey];
    if (!saved && name !== ROBot.roleKey && roleCfgs[name]) {
      saved = roleCfgs[name];
      roleCfgs[ROBot.roleKey] = saved;
      delete roleCfgs[name];
    }
    saveRoles();
    let changed = false, resetNew = false;
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      // 換角色只換「這一隻的偏好」：執行／停止與自動登入是這一頁、這個帳號的狀態，角色快照不得覆蓋回去。
      const keepRun = !!cfg.enabled, keepAl = !!cfg.autoLogin, keepAcct = String(cfg.alAcct || '');
      cfg = { ...DEFAULT_CFG, ...saved, equipmentTradeHold: cfg.equipmentTradeHold === true };
      cfg.minimized = true;                // 載入角色記憶也一律收合（同 boot 規則）
      cfg.enabled = keepRun;
      cfg.autoLogin = keepAl;
      cfg.alAcct = keepAcct;
      ROBot.cfg = cfg;                     // cfg 是重新指派的，別讓 ROBot.cfg 還指向舊物件
      sanitizeCfg();
      saveCfg();
      changed = true;
    } else {
      // V0.17.0.10：第二隻以後的角色沒有快照 ⇒ 一律從預設值開始。
      //   舊版沒有快照就直接借用上一隻 ⇒ 使用者看到換了新角色、內容卻跟第一隻完全相同。
      //   升級後第一次換角先沿用（roleCfgs 還沒有 #perRole 標記），標記落盤後才真的回預設，避免升版把現用設定洗掉。
      if (roleCfgs[ROLE_DEFAULTS_FIELD]) {
        const keepRun2 = !!cfg.enabled, keepAl2 = !!cfg.autoLogin, keepAcct2 = String(cfg.alAcct || '');
        cfg = { ...DEFAULT_CFG, minimized: true, enabled: keepRun2, autoLogin: keepAl2, alAcct: keepAcct2, equipmentTradeHold: cfg.equipmentTradeHold === true };
        ROBot.cfg = cfg;
        sanitizeCfg();
        saveCfg();
        resetNew = true;
      }
      changed = true;   // 面板要照（新的）cfg 重畫
    }
    if (roleCfgs[ROLE_DEFAULTS_FIELD] !== 1) { roleCfgs[ROLE_DEFAULTS_FIELD] = 1; saveRoles(); }
    if (changed) {
      rebuildPanel();
      // V0.17.0.10：換角色／重畫時一併清掉上一隻的二轉代按註記，[職業] 分頁才不會帶著前一隻的說明。
      ROBot.jobNote = '';
      ROBot.jobPaintAt = 0;
      ROBot.equipStatus = saved ? `角色設定：已還原「${name}」記憶的狀態`
        : (resetNew ? `角色設定：新角色「${name}」從預設值開始，改過就記住` : `角色設定：「${name}」沿用目前的設定（升級後第一次換角），改過就記住`);
      updateMonitorUI();
    }
  }

  // 站方帳號身分：只讀 session 裡的 {id, name, guest} 三個欄位，**絕不讀 token、也絕不寫回**。
  // 站方沒有「上次玩的角色」這種記憶（選角預設落在最小有人的 slot），所以最近玩過的那隻要我們自己記（寫進角色快照的 #seen）。
  const SITE_SESSION_KEY = 'ro-survivors-session';
  const SITE_GUEST_KEY = 'ro-survivors-guest-session';
  function readSiteSession(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const o = JSON.parse(raw);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (_) { return null; }
  }
  // 身分只取 id／name 兩個欄位；token 僅用來判別「這份 session 站方自己承認嗎」（同 main@319962 的檢查），
  // 不讀內容、不寫回、不落盤。
  function currentAccount() {
    const s = readSiteSession(SITE_SESSION_KEY);
    if (s && !s.guest && s.token && Number.isInteger(s.id) && s.name) {
      return { id: String(s.id), name: String(s.name).trim(), guest: false };
    }
    const g = readSiteSession(SITE_GUEST_KEY);
    if (g && g.token && Number.isInteger(g.id)) {
      return { id: String(g.id), name: '', guest: true };   // 訪客也有站方發的整數 id
    }
    return null;
  }

  function accountKey() {
    const a = currentAccount();
    if (!a) return '';
    return (a.guest ? 'g' : 'a') + a.id;                    // id 比顯示名穩定，優先當索引
  }

  // 舊線基底留下來的外殼：舊實作讀的是本站不存在的 localStorage key，現在改成走上面的正解。
  function detectGameAccount() {
    const a = currentAccount();
    if (!a) return '';
    return a.guest ? `訪客#${a.id}` : (a.name || a.id);
  }

  const VERSION = '0.18.9.42'; // 面板標題與安裝旗標的唯一版號來源，避免兩處版本不一致
  const UID = 'roexp_' + Math.random().toString(36).slice(2, 7);
  const now = () => performance.now();
  const hyp = Math.hypot;
  const alive = (e) => e && !e.dead && !e.removed && (e.hp === undefined || e.hp > 0);
  const isVis = (el) => {
    if (!el || el.classList.contains('hidden') || el.closest('.hidden')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };

  // =========================================================================
  // 0.9 0.18.9.39 站方那三顆「要你按」的窗：連線人數已滿／新版本／背景重連提示
  //   站方契約（TMP/bundle/main-hzjm15.js 現讀的字元偏移；2026-12-05 抓的 hzjm16 副本逐條相同，只有 #ro-rc-tip 那段位移 +75）：
  //     RO_IPFULL() @1047482：站方 WebSocket -close 時建 #ro-ipfull（position:fixed;inset:0;z-index:2147483600，會蓋住整頁），
  //       開頭就寫 if (document.getElementById("ro-ipfull")) return; ⇒ 同時最多一顆、不會疊；
  //       鈕寫死在站方原文（沒有走翻譯）：button.ro-btn[data-a="x"]＝「關閉」（d.remove()）、
  //       button.ro-btn.primary[data-a="r"]＝「重新連線」（d.remove(); L.closed=!1; L.retryMs=1e3; L.connect()）
  //       ⇒ 重連是站方自己做的，腳本只按它那顆，不碰 L、不打站方任何 API。
  //     ym() @455005：Service Worker 裝好新版後用通用對話器 Ae()（@407905）建 #npc-dialog：
  //       #npc-name＝c("Versión nueva")、#npc-text＝c("Hay una versión nueva del juego. Recarga la página…")、
  //       #npc-options＝<span class="spacer">＋依序兩顆 button.ro-btn：[0]「稍後」（站方自己 setTimeout(ym, 10 分鐘)）、
  //       [1] .primary「重新整理」＝站方自己的 location.reload()；Ae() 最後 s.lastElementChild?.focus() ⇒ 預設焦點就在第二顆。
  //       站方 ym() 自己會避開「正在打（lh.playing()）」與「已有別的 NPC 對話框開著」，兩者都還沒成立時每 5 秒重試。
  //       站方還有另一條不打擾玩家的線：controllerchange ⇒ location.reload()（站方自己重整，腳本不參與）。
  //     #ro-rc-tip（站方 @2980770 一帶）：role="status"、站方 CSS 是 pointer-events:none，
  //       原文「連線較不穩，正在背景自動重新連線…遊戲進度不會遺失，請不要重新整理」⇒ 這一顆沒有鈕、也不該理它，腳本只讀不按也不重整。
  //   政策（依使用者裁示）：
  //     A. 一律只按站方自己建出來的鈕，腳本自己零呼叫 location.reload；
  //     B. 新版本只在「空檔」重整＝在大廳或標題畫面、且站方沒有別的 .overlay 開著；忙的時候先按站方「稍後」，不打斷這一場；
  //     C. 人數已滿用退避重試（30 秒→60 秒→5 分鐘，同一分頁最多 6 次），超過就只提示；
  //     D. 跨重整的計數記在 sessionStorage（分頁關掉就消失、不放任何帳密），localStorage 一顆不加、既有鍵一個不動；
  //     E. 面板不加開關（屬於介面清理／站方狀態）；按了〔停止〕就只提示、一律不代按。
  // =========================================================================
  const SITE_GATE = {
    ssKey: 'ro_jerrys_sitegate_v1',            // 只有這一顆 sessionStorage 鍵（本腳本第一次用 sessionStorage）
    gap: 1000,                                 // 主迴圈 50ms 一趟，站方的窗用 1 秒掃一次就夠
    ipSteps: [30000, 60000, 300000],           // 「重新連線」退避：第 1 次後 30 秒、第 2 次後 60 秒、之後每 5 分鐘
    ipMax: 6,                                  // 同一分頁最多自動重試 6 次，之後只提示
    ipGoneScans: 8,                            // 窗連續消失約 8 秒才當「這一輪結束」，避免站方一關一開就把計數歸零
    reloadMax: 3,                              // 自動重整最多 3 次（防止 Service Worker 卡住時一直重整）
    noteMs: 180000,                            // 重整之後那行提示留 3 分鐘
    // 譯表是站方執行期載入的（bundle 裡只有西班牙文原文），所以中／西文有實據、英文屬寬容比對：
    //   繁中＝玩家截圖原文「新版本／遊戲已推出新版本。請重新整理頁面／稍後／重新整理」；西文＝bundle 原文 c("Versión nueva") 等。
    verText: /新版本|遊戲已推出新版|請重新整理頁面|Versión nueva|Hay una versión nueva|Recarga la página|New version|Reload the page/i,
    reloadLbl: /(重新整理|重新載入|立即更新|Recargar|Recarregar|Reload|Refresh)/i,
    laterLbl: /(稍後|以後再|再說|Más tarde|Depois|Later|Not now)/i,
  };
  let gateMem = null;   // sessionStorage 那筆狀態的記憶體快取（每開頁讀一次）
  let gateLastScan = 0;
  const gateView = { text: '', kind: '' };   // 只在記憶體：不落地，才不會把上一開頁的暫態字樣帶進新頁
  function gateState() {
    if (gateMem) return gateMem;
    let o = null;
    try { o = JSON.parse(sessionStorage.getItem(SITE_GATE.ssKey) || 'null'); } catch (_) { o = null; }
    gateMem = (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    for (const k of ['ipTries', 'ipNextAt', 'reloads', 'lastReloadAt', 'goneScans', 'tipOn']) if (typeof gateMem[k] !== 'number') gateMem[k] = 0;
    return gateMem;
  }
  function gateFlush() {
    try { sessionStorage.setItem(SITE_GATE.ssKey, JSON.stringify(gateState())); } catch (_) {}   // 無痕模式／站方剝奪權限就只留記憶體
  }
  function gateSet(o, k, v) { if (o[k] === v) return false; o[k] = v; return true; }   // 值真的變了才算髒：每 1 秒掃一次，不該每秒都寫 sessionStorage
  const gateFlat = (el) => String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  // 能按站方鈕的最低條件：輔助開著、而且沒有一條交易鏈正在逐鈕點（站方會整區重繪，中途按會踩空）。
  //   注意這裡不用 equipmentTradeBlocked()：它會順帶寫 ROBot.equipStatus，不該被旁觀型的 tick 呼叫。
  function gateHold() {
    if (!cfg.enabled) return '已按〔停止〕，只提示不代按';
    if (interruptedTradeDialogPending || interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) return '賣物或存倉的對話待手動處理';
    if (gearBusy()) return '裝備作業或預覽中';
    if (cfg.equipmentTradeHold) return '拆插卡後交易已暫停';
    if (ROBot.autoCardRunning) return '自動換卡中';
    if (ROBot.autoEquipRunning) return '戰後自動換裝中';
    if (ROBot.autoLockRunning) return '頭目裝備上鎖中';
    if (ROBot.autoSellRunning) return '自動賣物中';
    if (ROBot.autoStoreRunning) return '自動存倉中';
    if (ROBot.autoRecycleRunning) return '自動卡片回收中';
    if (ROBot.mailRunning) return '信箱代按中';
    return '';
  }
  // 「空檔」才自動重整：人在大廳或標題畫面，且站方沒有別的視窗開著（倉庫、商店、信箱…）。
  function gateIdlePlace() {
    const b = document.body;
    if (!b) return false;
    // 入口 HTML 實據：<div id="npc-dialog" class="overlay hidden"> ⇒ 更新窗亮著時它自己就是那顆「未收合的 .overlay」。
    //   原本這行把更新窗自己算進去，idle 愆假，腳本就只按「稍後」、永遠不會自動重整（人滿窗 #ro-ipfull 沒有 class，不受影響）。
    if (Array.from(document.querySelectorAll('.overlay:not(.hidden)')).some((el) => el.id !== 'npc-dialog')) return false;
    return b.classList.contains('in-lobby') || b.classList.contains('sp-on');
  }
  function gateLeft(ms) {
    if (ms >= 60000) return Math.ceil(ms / 60000) + ' 分鐘';
    return Math.max(1, Math.ceil(ms / 1000)) + ' 秒';
  }
  function findIpfull() {
    const d = document.getElementById('ro-ipfull');
    if (!isVis(d)) return null;
    const retry = d.querySelector('.ro-btn.primary[data-a="r"]');
    return retry ? { retry } : null;
  }
  // 只認「站方那顆新版本對話」：三個條件同時成立才按（標題或內文有新版字樣＋第二顆是 primary 且寫著重整＋第一顆是稍後）。
  //   湊不完就當作不是這顆窗，最多只提示，絕不會去按別的 NPC 對話（賣物／存倉／回收／劇情確認都是同一個 #npc-dialog）。
  function findVersionDialog() {
    const d = document.getElementById('npc-dialog');
    if (!isVis(d)) return null;
    const name = gateFlat(d.querySelector('#npc-name'));
    const text = gateFlat(d.querySelector('#npc-text'));
    if (!SITE_GATE.verText.test(name + ' ' + text)) return null;
    const btns = Array.from(d.querySelectorAll('#npc-options button'));
    if (btns.length !== 2) return { partial: true };   // 站方這顆窗固定兩顆（稍後＋重新整理）；多一顆或少一顆都不是它
    const later = btns[0], primary = btns[1];
    if (!primary.classList.contains('primary')) return { partial: true };
    const sure = SITE_GATE.reloadLbl.test(gateFlat(primary)) && SITE_GATE.laterLbl.test(gateFlat(later));
    return sure ? { later, primary } : { partial: true };
  }
  function tickSiteGate() {
    const g = gateState();
    const t = Date.now();
    gateView.text = ''; gateView.kind = '';
    if (t - gateLastScan < SITE_GATE.gap) return gateView.text;
    gateLastScan = t;
    let dirty = gateSet(g, 'tipOn', isVis(document.getElementById('ro-rc-tip')) ? 1 : 0);   // 站方那顆只是提示：腳本不按、也不會因為它就重整
    const ip = findIpfull();
    const ver = ip ? null : findVersionDialog();
    if (ip) {
      if (gateSet(g, 'goneScans', 0)) dirty = true;
      const hold = gateHold();
      if (hold) { gateView.text = `連線人數已滿：${hold}，腳本沒有代按`; gateView.kind = 'warn'; }
      else if (g.ipTries >= SITE_GATE.ipMax) { gateView.text = `連線人數已滿：本分頁已自動重試 ${g.ipTries} 次仍未連上 ⇒ 不再代按，請自己按「重新連線」`; gateView.kind = 'bad'; }
      else if (t < g.ipNextAt) { gateView.text = `連線人數已滿：${gateLeft(g.ipNextAt - t)}後自動按站方「重新連線」（第 ${g.ipTries + 1}/${SITE_GATE.ipMax} 次）`; gateView.kind = 'warn'; }
      else {
        g.ipTries++;
        g.ipNextAt = t + SITE_GATE.ipSteps[Math.min(g.ipTries - 1, SITE_GATE.ipSteps.length - 1)];
        gateFlush();
        try { ip.retry.click(); } catch (_) {}
        gateView.text = `連線人數已滿：已按站方「重新連線」（本分頁第 ${g.ipTries} 次，站方自己重連）`; gateView.kind = 'warn';
      }
    } else if (ver) {
      if (ver.partial) { gateView.text = '新版本對話：湊不成「稍後＋重新整理」那兩顆鈕的字樣 ⇒ 腳本沒有按，請自己處理'; gateView.kind = 'bad'; }
      else {
        const hold = gateHold();
        if (hold) { gateView.text = `新版本：${hold} ⇒ 腳本一顆鈕都沒按（含「稍後」），等空檔再自動重整`; gateView.kind = 'warn'; }
        else if (!gateIdlePlace()) {
          try { ver.later.click(); } catch (_) {}
          gateView.text = '新版本：現在不在大廳／標題畫面 ⇒ 先按站方「稍後」，等空檔再自動重整'; gateView.kind = 'warn';
        } else if (g.reloads >= SITE_GATE.reloadMax) {
          try { ver.later.click(); } catch (_) {}
          gateView.text = `新版本：本分頁已自動重整 ${g.reloads} 次 ⇒ 不再自動重整，請自己按「重新整理」`; gateView.kind = 'bad';
        } else {
          g.reloads++;
          g.lastReloadAt = t;
          gateFlush();
          try { ver.primary.click(); } catch (_) {}
          gateView.text = '新版本：空檔 ⇒ 已按站方「重新整理」（重整由站方自己做）'; gateView.kind = 'warn';
        }
      }
    } else {
      if (gateSet(g, 'goneScans', Math.min(g.goneScans + 1, SITE_GATE.ipGoneScans))) dirty = true;   // 到檔就靜音：值沒變不必寫，避免每秒寫一次 sessionStorage
      if (g.goneScans >= SITE_GATE.ipGoneScans && g.ipTries) { g.ipTries = 0; g.ipNextAt = 0; }
    }
    if (dirty) gateFlush();
    return gateView.text;
  }
  // 監控主幹那一列（收合態也看得到）；沒有事的時候固定一句「正常」，不新增第二行。
  function siteGateRow() {
    const g = gateState();
    const t = Date.now();
    if (gateView.text) return { text: gateView.text, kind: gateView.kind || 'warn' };
    if (g.lastReloadAt && t - g.lastReloadAt < SITE_GATE.noteMs)
      return { text: `剛才站方出新版本：約 ${Math.max(1, Math.round((t - g.lastReloadAt) / 60000))} 分鐘前腳本按過「重新整理」（本分頁第 ${g.reloads} 次）`, kind: '' };
    if (g.tipOn) return { text: '連線不穩：站方正背景自動重連（它那顆只是提示，腳本不會重整）', kind: 'warn' };
    return { text: '正常（沒等到要你按的窗）', kind: '' };
  }

  // =========================================================================
  // 1. 取得戰鬥場景與廣場場景 (必須在遊戲模組載入前攔截 Object.defineProperty)
  // =========================================================================
  const state = {
    stageChapterEmptyUntil: {},
    walkChapterChecked: {},
    walkLapChecked: {},
    walkCheckActive: false,
    target: null,
    targetSince: 0,
    blacklist: new Map(),
    pending: null,
    lastDir: [0, 0],
    stuckRef: null,
    stuckUntil: 0,
    stuckDir: null,
    wanderPt: null,
    wanderUntil: 0,
    info: '待命',
    pickerSeen: 0,
    pickedAt: 0,
    runPickCount: 0,          // 本局由腳本選掉的「升級牌」張數（升級翻牌上限用，換場歸零）
    pickLimitArmed: false,    // 站方「保存升級選卡」是我們代按的才還原；玩家自己開著的一律不碰、也不關
    pickLimitNote: '',        // 達上限後的實際狀況（監控列顯示：牌是被站方存著、還是這一局站方根本不保存）
    lastNavAt: 0,
    bossLoot: [],             // 本場 Mini／MVP 掉落的傳說裝備，回大廳上鎖後清空
    lockNote: '',             // 上一次上鎖的結果（「保留頭目裝備」那列顯示用，不另開監控行）
  };

  const ROBot = {
    cfg,
    skillPlans,
    state,
    scene: null,
    godOnScene: null,     // 無敵只寫站方 god 欄位；「替哪個 scene 開過」記在這裡（不掛在站方物件上）
    redScene: null,       // 這一層攔截掛在哪個 scene（換場景就重掛，舊的那個由站方自己丟棄）
    redOrigin: null,      // 掛之前站方自己那個 hurtPlayer，還原與重掛都靠它
    redRatio: 0,          // 掛進去時用的比例（滑桿移動才重掛，不會沿用舊數字）
    lobby: null,
    scenes: 0,
    hooked: false,
    saveCfg,
    status: '初始化中...',
    moveStatus: '待命',
    lastPick: '尚未選擇',
    equipStatus: '',
    manualPauseUntil: 0,
    autoEquipDoneForRun: false,
    autoEquipRunning: false,
    autoCardDoneForRun: false,
    autoCardRunning: false,
    cardStatus: '',
    autoLockDoneForRun: false, // 本場的「保留頭目裝備」是否已處理過（與換裝／賣物／存倉同一組 run 旗標）
    autoLockRunning: false,
    autoRecycleDoneForRun: false, // 0.18.9.38：本場是否已走過卡片回收員（與換裝／賣物／存倉同一組 run 旗標）
    autoRecycleRunning: false,
    roleName: '',             // 依角色記憶設定：目前認到的角色名（舊線認到之後每次 saveCfg 就順帶存這一份，不用等換角色）
    roleKey: '',              // 該角色在本機快照裡的索引（帳號 id＋角色名）
    loginStatus: '',          // 自動登入／角色綁定的最新回報
    lobbyHideOn: false,       // 大廳人物目前是隱藏態
    lobbyHooked: false,       // 大廳遮蔽的 hook（包 _x.loadLook／setPet ＋ Lobby.render）有沒有裝上；沒裝上時只剩 400ms 輪詢那一層
    cam: { zone: '', phase: 'off', level: '', p0: 0, pPrev: 0, pBest: 0, tBest: 0, tTry: 0, pushAt: 0, nextAt: 0, pushes: 0, snaps: 0, way: '', farWheelAt: 0, nearWheelAt: 0, holdsUntil: 0, driftAt: 0, held: -1, fights: 0 },
    camState: null,         // 站方相機單例（soul 的 Ht={yaw,zoom,targetYaw,targetZoom,rig}）：寫它才叫瞬間到位；認不到就退回站方 public zoomBy
    slMod: null,            // 站方 soul_linker 模組命名空間（import 過就留著，之後任何時刻都能掃欄位形狀，不必再 import）
    camWatch: false,        // 滾輪／雙指監聽只裝一次
    camNote: '',              // 鏡頭閉迴路的最新回報（監控列顯示，讓使用者看得見「真的變遠了」或「卡在哪一關」）
    detectGameAccount,
    gameData: {
      skills: null,
      jobSkills: null,
      icons: null,
      mobs: null,             // 站方怪物表（id → def，def.boss === 'mvp'／'mini' 就是頭目的權威來源）
      items: null,            // 站方道具表（id → def，只有名稱是本地化的，品質圖示檔名走 manifest）
      asset: null,            // 站方資產管理器（.manifest.items[id].icon，處理 1409→items/1408.png 這種別名）
      loaded: false,
    },
  };
  window.ROBot = ROBot;
  window.__RO_HANS_NAV_INSTALLED__ = VERSION;

  let zones = new Set();
  let safeBells = new Set();
  function onNewScene(s) {
    zones = new Set();
    safeBells = new Set();
    state.target = null;
    state.blacklist = new Map();
    state.pending = null;
    state.lastDir = [0, 0];
    state.bossLoot = [];      // 新場＝新的一輪頭目掉裝紀錄，上一場的不延續
    state.runPickCount = 0;   // 舊線升級翻牌上限：計數跟著這一局，換場重算
    state.pickLimitNote = '';
    ROBot.autoEquipDoneForRun = false;
    ROBot.autoCardDoneForRun = false;
    ROBot.autoLockDoneForRun = false;
    ROBot.autoSellDoneForRun = false;
    ROBot.autoStoreDoneForRun = false;
    ROBot.autoRecycleDoneForRun = false;   // 0.18.9.38：換場就重新算一次
    setTimeout(() => {
      if (ROBot.scene === s) {
        wrapScene(s);
        renderSkillConfigList();
      }
    }, 50);
  }

  const HOOK_KEY = 'pickDeadline';
  const LOBBY_KEY = 'partyHooks';
  const nativeDefine = Object.defineProperty;

  const isSceneActive = (sc) => {
    if (!sc || !sc.classDef) return false;
    try {
      if (sc.sys && typeof sc.sys.isActive === 'function' && !sc.sys.isActive()) return false;
      if (sc.scene && typeof sc.scene.isActive === 'function' && !sc.scene.isActive()) return false;
    } catch (_) {}
    return true;
  };

  const captureScene = (obj) => {
    if (obj && obj !== Object.prototype && ROBot.scene !== obj) {
      ROBot.scene = obj;
      ROBot.activeMode = 'scene';
      lastJobKeyRendered = '';
      ROBot.scenes++;
      onNewScene(obj);
    }
  };
  const captureLobby = (obj) => {
    if (obj && obj !== Object.prototype && ROBot.lobby !== obj) {
      ROBot.lobby = obj;
      ROBot.activeMode = 'lobby';
      if (ROBot.scene && !isSceneActive(ROBot.scene)) {
        ROBot.scene = null;
      }
      lastJobKeyRendered = '';
      setTimeout(() => renderSkillConfigList(), 80);
      // 大廳隱藏人物：站方這個大廳物件一建好就裝 hook（微任務＝同一個 tick、早於任何一幀），不等 400ms 輪詢
      queueMicrotask(() => { try { if (cfg.lobbyHide === 'all') applyLobbyHide(); } catch (_) {} });
    }
  };

  try {
    Object.defineProperty = function (obj, key, desc) {
      if (key === HOOK_KEY) captureScene(obj);
      else if (key === LOBBY_KEY) captureLobby(obj);
      return nativeDefine(obj, key, desc);
    };
    nativeDefine(Object.prototype, HOOK_KEY, {
      configurable: true,
      enumerable: false,
      get() { return undefined; },
      set(v) {
        captureScene(this);
        nativeDefine(this, HOOK_KEY, { value: v, writable: true, enumerable: true, configurable: true });
      },
    });
    nativeDefine(Object.prototype, LOBBY_KEY, {
      configurable: true,
      enumerable: false,
      get() { return undefined; },
      set(v) {
        captureLobby(this);
        nativeDefine(this, LOBBY_KEY, { value: v, writable: true, enumerable: true, configurable: true });
      },
    });
    ROBot.hooked = true;
  } catch (e) {
    console.error('[ROBot] hook failed', e);
  }

  // =========================================================================
  // 2. 場景方法包裝 (AoE 預警圈、升級/寶箱卡片清單、無敵與傷害增幅)
  // =========================================================================
  // ───── 直選不開牌面 ─────
  // 站方實據（main ch3-wing24 hz3513b907-lkfix2）：events.onLevelUp = k => Pf(F, k, M => F.choose(M))、
  //   events.onChest = (k, M) => h1(F, k, M, $ => F.chooseChest($))；Pf／h1 第一行就是 RO_FP.take(...)——
  //   站方自己的「我很強，自動選」在 microtask 裡直接 cb(隨機一張)，完全不開 #picker、不等開卡鎖。
  //   而 F.choose(c) 選完若還有 pendingLevelUps 會同步再呼叫 onLevelUp ⇒ 連升幾級都在同一幀內選完。
  //   這裡走同一條路，只是把「隨機」換成腳本的評分（技能順位／職業契合／自選清單）。
  //   只在一般單人局用：組隊、無盡、劇情、重演局、站方自己的自動選開著時，一律退回原本的牌面流程。
  function directPickOk(s, kind) {
    try {
      if (!cfg.enabled || !cfg.hidePick || !cfg.directPick) return false;
      if (typeof licSealed === 'function' && !licSealed()) return false;
      if (!s || s !== ROBot.scene || s.roAuto) return false;
      if (s.coop || s.endless || s.isStory || s.story || s.deterministic) return false;
      if (kind === 'lv') return !!cfg.autoPick && typeof s.choose === 'function';
      return !!(cfg.autoChestAndDrops || cfg.autoStory) && typeof s.chooseChest === 'function';
    } catch (_) { return false; }
  }
  function directHud(txt) {
    try {
      if (!cfg.timingHud) return;
      let el = document.getElementById('ro-jerry-timing-hud');
      if (!el) {
        el = document.createElement('div');
        el.id = 'ro-jerry-timing-hud';
        el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;background:rgba(0,0,0,.75);color:#9f9;font:12px/1.4 monospace;padding:4px 8px;border-radius:4px;pointer-events:none;max-width:70vw;white-space:pre-wrap';
        (document.body || document.documentElement).appendChild(el);
      }
      el.textContent = txt;
      el.style.display = 'block';
      clearTimeout(state.timingHudT);
      state.timingHudT = setTimeout(() => { try { el.style.display = 'none'; } catch (_) {} }, 10000);
    } catch (_) {}
  }
  function directPick(s, kind, list) {
    if (ROBot.scene !== s || s.state !== 'levelup' || !Array.isArray(list) || !list.length) return false;
    let idxs = list.map((_, i) => i);
    if (kind === 'chest') {
      // 站方自動選也會先剔掉「換掉目前神格」的卡（S.keepDeity）
      try {
        const cur = s.runItems && s.runItems.slots && s.runItems.slots.get('deity');
        if (cur) { const k = idxs.filter((i) => !(list[i] && list[i].slot === 'deity' && list[i].item !== cur.item)); if (k.length) idxs = k; }
      } catch (_) {}
    }
    let idx = -1, ev = { score: -Infinity, reason: '預設' };
    if (kind === 'chest' && cfg.chestWishFirst && typeof deityRank === 'function' && Array.isArray(cfg.deityPriority) && cfg.deityPriority.length) {
      let bestRank = Infinity;
      list.forEach((it, i) => {
        const r = deityRank(it);
        if (r < 0) return;
        const e2 = scoreChest(it);
        if (r < bestRank || (r === bestRank && e2.score > ev.score)) { bestRank = r; idx = i; ev = { score: e2.score, reason: '神格優先第 ' + (r + 1) + ' 位' }; }
      });
    }
    if (idx < 0 && kind === 'chest' && cfg.chestWishFirst) {
      const wish = String(cfg.chestWishList || '').split(/[,，、\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
      let bestRank = 999;
      idxs.forEach((i) => {
        const it = list[i] || {};
        const raw = String(it.item || '');
        let nm = '';
        try { nm = s.runItemName ? String(s.runItemName(it.slot, it.item) || '') : ''; } catch (_) {}
        const hay = raw.toLowerCase() + '|' + String((typeof CHEST_ALIAS !== 'undefined' && CHEST_ALIAS[raw]) || '').toLowerCase() + '|' + nm.toLowerCase();
        for (let w = 0; w < wish.length && w < bestRank; w++) {
          if (hay.indexOf(wish[w]) >= 0) {
            const e2 = scoreChest(it);
            if (w < bestRank || e2.score > ev.score) { bestRank = w; idx = i; ev = { score: e2.score, reason: '自選清單第 ' + (w + 1) + ' 位' }; }
            break;
          }
        }
      });
    }
    if (idx < 0) {
      idxs.forEach((i) => {
        const e2 = kind === 'lv' ? scoreSkill(s, list[i]) : scoreChest(list[i]);
        if (e2.score > ev.score) { ev = e2; idx = i; }
      });
    }
    if (idx < 0) return false;
    const c = list[idx];
    let name = '卡片';
    try { name = kind === 'lv' ? (c.id === 'potion' ? '肉' : getSkillMeta(c.id).name) : (s.runItemName ? s.runItemName(c.slot, c.item) : c.item); } catch (_) {}
    const t0 = performance.now();
    if (kind === 'lv') { state.runPickCount = (state.runPickCount || 0) + 1; s.choose(c); }
    else s.chooseChest(c);
    state.directN = (state.directN || 0) + 1;
    ROBot.lastPick = '直選：' + name + '：' + ev.score + ' 分 (' + ev.reason + ')';
    ROBot.pickTiming = '直選（不開牌面）· 處理 ' + Math.max(0, Math.round(performance.now() - t0)) + ' ms · 本頁直選 ' + state.directN + ' 張';
    directHud('[直選] ' + (kind === 'lv' ? '升級' : '寶箱') + '：' + name + ' · 不開牌面、不暫停 · 本頁 ' + state.directN + ' 張');
    return true;
  }
  function directOrUi(s, kind, list, self, args, orig) {
    if (!directPickOk(s, kind)) return orig.apply(self, args);
    queueMicrotask(() => {
      let done = false;
      try { done = directPick(s, kind, list); } catch (e) { done = false; }
      if (!done && ROBot.scene === s && s.state === 'levelup') { try { orig.apply(self, args); } catch (_) {} }
    });
  }

  function wrapScene(s) {
    if (!s) return;

    // 1. 攔截 AoE 地面預警圈 (zoneDecal)
    if (!s.__roZone && typeof s.zoneDecal === 'function') {
      const orig = s.zoneDecal;
      s.zoneDecal = function (kind, param) {
        const d = orig.call(this, kind, param);
        try {
          const rec = { kind, param: param || 0, d, born: now() };
          zones.add(rec);
          if (d && typeof d.dispose === 'function') {
            const od = d.dispose;
            d.dispose = function () { zones.delete(rec); return od.apply(this, arguments); };
          }
        } catch (_) {}
        return d;
      };
      s.__roZone = true;
    }

    // 1.5 攔截 3D 特效 (月夜貓安全鐘 Gj)
    if (!s.__roFx3d && typeof s.fx3d === 'function') {
      const origFx3d = s.fx3d;
      s.fx3d = function (x, y, effect) {
        const res = origFx3d.apply(this, arguments);
        try {
          if (effect && effect.bell && effect.groundMat && effect.groundMat.uniforms && effect.groundMat.uniforms.safeR) {
            const safeR = Number(effect.groundMat.uniforms.safeR.value) || 80;
            safeBells.add({ x, y, safeR, effect, born: now() });
          }
        } catch (_) {}
        return res;
      };
      s.__roFx3d = true;
    }

    // 2. 攔截 rollChoices 與 rollChest (確保無論何時開啟選卡都能拿到完整選項結構)
    if (!s.__roRolls) {
      if (typeof s.rollChoices === 'function') {
        const origRC = s.rollChoices;
        s.rollChoices = function () {
          const res = origRC.apply(this, arguments);
          if (Array.isArray(res)) state.pending = { kind: 'skill', list: res, at: now() };
          return res;
        };
      }
      if (typeof s.rollChest === 'function') {
        const origRCh = s.rollChest;
        s.rollChest = function () {
          const res = origRCh.apply(this, arguments);
          if (Array.isArray(res)) state.pending = { kind: 'chest', list: res, at: now() };
          return res;
        };
      }
      s.__roRolls = true;
    }

    // 3. 攔截 events.onLevelUp 與 events.onChest
    const ev = s.events;
    if (ev && !ev.__roWrapped) {
      const lu = ev.onLevelUp, ch = ev.onChest;
      if (typeof lu === 'function') {
        ev.onLevelUp = function (choices) {
          state.pending = { kind: 'skill', list: choices, at: now() };
          return directOrUi(s, 'lv', choices, this, arguments, lu);
        };
      }
      if (typeof ch === 'function') {
        ev.onChest = function (items) {
          state.pending = { kind: 'chest', list: items, at: now() };
          return directOrUi(s, 'chest', items, this, arguments, ch);
        };
      }
      // onDrop 只給 {kind:'gear', id, quality, tier}，來源怪 id 藏在站方自己 push 進 runLoot 的那條（src = 怪物 def.id），
      // 而且 push 發生在呼叫 onDrop 之前，所以在這裡同步讀 runLoot 就分得出是不是 Mini／MVP 掉的。
      const od = ev.onDrop;
      if (typeof od === 'function') {
        ev.onDrop = function (info) {
          if (info && info.kind === 'gear') { try { syncBossLoot(s); } catch (_) {} }
          return od.apply(this, arguments);
        };
      }
      ev.__roWrapped = true;
    }

    // 4.（舊線退場）這裡原本包一層 own-property s.hurtPlayer 做無敵，整段拿掉：
    //    站方 RO_FMS 的 f1 查的是 String(game.hurtPlayer) 有沒有 "RO_SCAP().red("，換掉就一定踩；
    //    無敵改走下面 3-2 站方自己的 god 欄位（站方 hurtPlayer 第一行就會 return），效果相同、且不留自有函式。
    // 5. 出征攻擊倍率（自「官方」那條線移植，改成有風險門）：乘的是站方自己算完送進 damageEnemy
    //    的傷害數字，站方的暴擊／防禦／標記仍在新數之上照跑。會重演的局（無盡／組隊／PVP／重演）一律不乘：
    //    站方 main 自己就把 damageEnemy 列進會被包起來記錄的 method 名單，把差異送進記錄與重算不划算。
    if (typeof s.damageEnemy === 'function' && !s._origDamageEnemy) {
      s._origDamageEnemy = s.damageEnemy.bind(s);
      s.damageEnemy = function (enemy, dmg, opts) {
        const mult = (licSealed() && cfg.enabled && cfg.dmgMultEnabled && !ROBot.riskStatus)
          ? Math.max(1, Math.min(50, Number(cfg.dmgMult) || 1)) : 1;
        const scaledDmg = (typeof dmg === 'number' && mult > 1) ? dmg * mult : dmg;
        return this._origDamageEnemy(enemy, scaledDmg, opts);
      };
    }

    // 6. 補齊本場頭目掉裝紀錄（延遲Injection／讀檔重進時 runLoot 已經有東西，onDrop 才補不到）
    try { syncBossLoot(s); } catch (_) {}
  }

  // 載入遊戲內建技能庫與圖示 (Soul Linker Module)
  async function loadGameModuleData(force = false) {
    if (ROBot.gameData.loaded && !force) return true;
    if (force) {
      ROBot.gameData.loaded = false;
    }
    try {
      const resources = performance.getEntriesByType('resource') || [];
      let slUrl = null;
      for (const r of resources) {
        if (r.name && /\/(?:assets|build)\/(?:[\w.-]+\/)*soul_linker-[^/]+\.js/.test(r.name)) {
          slUrl = r.name;
          break;
        }
      }
      if (!slUrl) {
        const scripts = document.querySelectorAll('script[src], link[rel="modulepreload"][href]');
        for (const el of scripts) {
          const src = el.src || el.href || '';
          if (/soul_linker-/.test(src)) { slUrl = src; break; }
        }
      }
      const slSame = sameOriginUrl(slUrl);   // 跨站的同名 chunk 一律不載入（原本是直接 import 掃到的網址）
      if (slSame) {
        const mod = await import(slSame);
        ROBot.slMod = mod;   // 保留模組命名空間：站方相機單例要在這裡之後任何時刻都掃得到（載入旗標已 true 時就不會再走這條 import）
        camScanState();      // 順路認一次相機單例；之後 tickCamZoom 也會自己掃，兩邊共用同一個判準
        for (const val of Object.values(mod)) {
          if (!val || typeof val !== 'object') continue;
          if (!ROBot.gameData.skills && val.double_strafe && val.firebolt && val.bash) {
            ROBot.gameData.skills = val;
          }
          if (!ROBot.gameData.jobSkills && Array.isArray(val.swordsman) && Array.isArray(val.archer) && Array.isArray(val.mage)) {
            const normMap = {};
            let valid = false;
            for (const [k, arr] of Object.entries(val)) {
              if (!Array.isArray(arr)) continue;
              // 站方的池表有兩種形狀：一轉池是字串陣列，轉職 tree 是「[[a,b],[c,d],…]」配對陣列 → 展平再比 id
              const ids = arr
                .flatMap((x) => (Array.isArray(x) ? x : [x]))
                .map((x) => (typeof x === 'string' ? x : (x && typeof x.id === 'string' ? x.id : (x && typeof x.skill === 'string' ? x.skill : ''))))
                .filter((id) => typeof id === 'string' && id.length > 0 && (!ROBot.gameData.skills || ROBot.gameData.skills[id] || SKILL_ZH_FALLBACK[id]));
              if (ids.length) {
                normMap[k] = ids;
                valid = true;
              }
            }
            if (valid) ROBot.gameData.jobSkills = normMap;
          }
          if (!ROBot.gameData.icons && val.icons instanceof Map && val.itemTextures instanceof Map) {
            ROBot.gameData.icons = val.icons;
            // 同一個實例就是站方的資產管理器（te/wa）：站方圖示網址是 Os + manifest.items[id].icon（soul N7），
            // 有 1409→items/1408.png 這種別名，所以要比圖示就讀這份 manifest，不要拿數字 id 去猜檔名。
            ROBot.gameData.asset = val;
          }
          if (!ROBot.gameData.mobs && !Array.isArray(val)) {
            // 站方怪物表（soul 的 TN，以 def.id 為鍵；be(t){TN[t.id]=t}）。形狀偵測：def 帶 hp／damage 數字，且至少 2 隻 boss。
            const vals = Object.values(val);
            if (vals.length > 60) {
              let mobN = 0;
              let bossN = 0;
              for (const d of vals) {
                if (d && typeof d === 'object' && typeof d.hp === 'number' && typeof d.damage === 'number' && typeof d.id === 'string') {
                  mobN++;
                  if (d.boss === 'mvp' || d.boss === 'mini') bossN++;
                }
              }
              if (mobN > 60 && bossN >= 2) ROBot.gameData.mobs = val;
            }
          }
        }
        if (ROBot.gameData.skills && ROBot.gameData.jobSkills) {
          ROBot.gameData.loaded = true;
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  // =========================================================================
  // 3. 職業與技能知識庫 (Skill Configuration & Priority Ordering)
  // =========================================================================
  const JOB_LABELS_ZH = {
    swordsman: '劍士', knight: '騎士', crusader: '十字軍',
    mage: '魔法師', wizard: '巫師', sage: '賢者',
    archer: '弓箭手', hunter: '獵人', bard: '詩人/舞孃', dancer: '舞孃',
    acolyte: '服事', priest: '祭司', monk: '武道家',
    thief: '盜賊', assassin: '刺客', rogue: '流氓',
    merchant: '商人', blacksmith: '鐵匠', alchemist: '鍊金術士',
    taekwon: '跆拳少年', star_gladiator: '拳聖', soul_linker: '悟靈士',
    ninja: '忍者', gunslinger: '神槍手',
    // 三轉（站方 tree 的 16 個 key；站方 def 只有英文名，中文名依 RO 官方譯名補）
    royal_guard: '皇家衛士', rune_knight: '符文騎士', arch_bishop: '大主教', sura: '修羅',
    genetic: '基因學者', mechanic: '機械師', guillotine_cross: '十字刺客', shadow_chaser: '暗影追跡者',
    minstrel: '吟遊詩人', ranger: '遊俠', warlock: '巫靈師', sorcerer: '術士',
    star_emperor: '皇拳使', soul_reaper: '靈魂收割者', kagerou: '影狼', rebellion: CAPS.rebellionLabel,
  };

  // 三轉的上一轉（站方 job def 的 base 欄位：rune_knight→knight→swordsman），用於優先池退階
  const THIRD_TO_SECOND = {
    royal_guard: 'crusader', rune_knight: 'knight',
    arch_bishop: 'priest', sura: 'monk',
    genetic: 'alchemist', mechanic: 'blacksmith',
    guillotine_cross: 'assassin', shadow_chaser: 'rogue',
    minstrel: 'bard', ranger: 'hunter',
    warlock: 'wizard', sorcerer: 'sage',
    star_emperor: 'star_gladiator', soul_reaper: 'soul_linker',
    kagerou: 'ninja', rebellion: 'gunslinger',
  };

  const BASE_JOB_OF = {
    swordsman: 'swordsman', knight: 'swordsman', crusader: 'swordsman',
    mage: 'mage', wizard: 'mage', sage: 'mage',
    archer: 'archer', hunter: 'archer', bard: 'archer', dancer: 'archer',
    acolyte: 'acolyte', priest: 'acolyte', monk: 'acolyte',
    thief: 'thief', assassin: 'thief', rogue: 'thief',
    merchant: 'merchant', blacksmith: 'merchant', alchemist: 'merchant',
    taekwon: 'taekwon', star_gladiator: 'taekwon', soul_linker: 'taekwon',
    ninja: 'ninja', gunslinger: 'gunslinger',
    // 三轉：不補這段，BASE_JOB_OF['rune_knight'] 會 undefined → baseJob 變成自己 → planKey===baseJob
    // → 二轉技與一轉池都不進清單，三轉後面板就「卡在舊職業」。roots 取站方 def 的 base 鏈（tl()）。
    royal_guard: 'swordsman', rune_knight: 'swordsman',
    arch_bishop: 'acolyte', sura: 'acolyte',
    genetic: 'merchant', mechanic: 'merchant',
    guillotine_cross: 'thief', shadow_chaser: 'thief',
    minstrel: 'archer', ranger: 'archer',
    warlock: 'mage', sorcerer: 'mage',
    star_emperor: 'taekwon', soul_reaper: 'taekwon',
    kagerou: 'ninja', rebellion: 'gunslinger',
  };

  // =========================================================================
  // 3.- 二轉（[職業] 分頁）：站方資料、卡片認領、代按與面板繪製
  // =========================================================================
  // 站方實據（本站 bundle hzd79845bb；只讀站方渲染出來的 DOM、只點站方自己的卡片按鈕）：
  //   · 時機：關卡 prt_castle（普隆德拉城·王座廳）寫 gsMin:185／jobLvMin:50，入場條件由站方 RO_EH0() 算——
  //     Job Lv（職業等級）50 ＋ GS 185 ＋ 上一關斐揚洞穴的 MVP，不是 Base Lv 50。
  //   · 畫面：站方 dx() 直接呼叫開牌共用的 kr()，所以二轉窗就是同一個 #picker／#pk-cards；
  //     卡片圖示 key 是 job_<id>（te.icons.get('job_' + id)）⇒ 落到 DOM 是 assets/icons/job_<id>.png。
  //   · 候選：站方 RO_C2() 從職業定義的 base 鏈取 rank 2 那兩筆；ninja／gunslinger 是空陣列（站方規則頁同話）。
  //   · 落地：點卡片後由站方自己寫角色的 promotion，Job Lv 歸 1（站方規則頁明文禁止改存檔）。
  //   · 站方自己的「快速選牌」與自動摸牌都明確跳過劇情局 ⇒ 站方不會替你選二轉，這個偏好只會由這裡點。
  //   · 三轉不走牌面：站方是 NPC「百業宗師」對話清單（RO_J3_CHECK／RO_J3_NPC），本腳本不代按。
  // 下面兩張名字表是站方自己寫的原文（團戰模組的職業中文字表 ＋ 職業定義的 name／nameF），
  // 只拿來比對牌面文字；職業 id 一律優先讀圖示網址，所以介面切哪種語言都不影響判定。
  const SITE_JOB_ZH = {
    swordsman: '劍士', knight: '騎士', crusader: '十字軍',
    mage: '魔法師', wizard: '巫師', sage: '賢者',
    archer: '弓箭手', hunter: '獵人', bard: '吟遊詩人', dancer: '舞孃',
    acolyte: '服事', priest: '祭司', monk: '武僧',
    thief: '盜賊', assassin: '刺客', rogue: '流氓',
    merchant: '商人', blacksmith: '鐵匠', alchemist: '鍊金術師',
    taekwon: '跆拳少年', star_gladiator: '拳聖', soul_linker: '悟靈士',
    ninja: '忍者', gunslinger: '神槍手',
  };
  const SITE_JOB_EN = {
    knight: 'Knight', crusader: 'Crusader', wizard: 'Wizard', sage: 'Sage',
    hunter: 'Hunter', bard: 'Bard', dancer: 'Dancer', priest: 'Priest', monk: 'Monk',
    assassin: 'Assassin', rogue: 'Rogue', blacksmith: 'Blacksmith', alchemist: 'Alchemist',
    star_gladiator: 'Star Gladiator', soul_linker: 'Soul Linker',
  };
  // 站方把吟遊詩人的女性外觀當成同一職（nameF：Dancer），牌面可能印成舞孃／Dancer ⇒ 名字比對時一併收
  const JOB_NAME_ALIAS = { bard: ['舞孃', 'Dancer'] };

  // 二轉清單由站方的 base 鏈推出來，不另寫一張 id 白名單：
  //   排除一轉自己（base === id）、排除三轉（在 THIRD_TO_SECOND 裡），再排除 dancer（折回 bard）。
  const SECOND_JOB_IDS = Object.keys(BASE_JOB_OF).filter((j) => BASE_JOB_OF[j] !== j && !THIRD_TO_SECOND[j] && j !== 'dancer');
  const SECOND_JOB_SET = new Set(SECOND_JOB_IDS);
  const SECOND_OF_FIRST = {};
  SECOND_JOB_IDS.forEach((j) => {
    const root = BASE_JOB_OF[j];
    (SECOND_OF_FIRST[root] || (SECOND_OF_FIRST[root] = [])).push(j);
  });

  function jobDisplayName(id) {
    return SITE_JOB_ZH[id] || JOB_LABELS_ZH[id] || id;
  }
  function jobNamesForMatch(id) {
    return [SITE_JOB_ZH[id], JOB_LABELS_ZH[id], SITE_JOB_EN[id]].concat(JOB_NAME_ALIAS[id] || []).filter(Boolean);
  }
  // 卡片 → 站方職業 id：先讀圖示網址（語言無關），再退回比對站方牌面上的名字。
  // 認不出就回空字串 ⇒ 一律不代按，不猜。
  function cardJobId(card) {
    if (!card || !card.querySelector) return '';
    const img = card.querySelector('img');
    const raw = (img && (img.getAttribute('src') || '')) || '';
    let dec = raw;
    try { dec = decodeURIComponent(raw); } catch (_) {}
    // 站方的卡片圖示是 sprite 切出來的 data URL：載入前是 1×1 SVG 佔位（<desc>job_knight@1</desc>）、
    // 載入後是 base64 PNG（看不出 id）⇒ 兩種都認，認不到再退回名字比對（名字會跟語言跑）。
    const m = /job_([a-z_]+)(?:\.png|@)/.exec(raw) || /job_([a-z_]+)(?:\.png|@)/.exec(dec);
    if (m) {
      const id = m[1] === 'dancer' ? 'bard' : m[1];
      if (SECOND_JOB_SET.has(id)) return id;
    }
    const nameEl = card.querySelector('.pk-name');
    const txt = ((nameEl && nameEl.textContent) || '').replace(/\s+/g, '');
    if (!txt) return '';
    let hit = '';
    SECOND_JOB_IDS.forEach((id) => {
      if (hit) return;
      jobNamesForMatch(id).forEach((nm) => {
        if (!hit && nm.replace(/\s+/g, '') === txt) hit = id;
      });
      if (!hit) {
        const en = SITE_JOB_EN[id];
        if (en && txt.toLowerCase() === en.replace(/\s+/g, '').toLowerCase()) hit = id;
      }
    });
    return hit;
  }
  // 這是二轉窗嗎？要求「每張卡都認得出二轉 id」，副標／badge 那串站方原文只當旁證。
  function promotionPickerInfo(pk, cards) {
    const ids = cards.map((c) => cardJobId(c));
    const sub = pk.querySelector('#pk-sub');
    const badge = pk.querySelector('.pk-badge');
    const head = ((sub && sub.textContent) || '') + ' ' + ((badge && badge.textContent) || '');
    // 每張卡自己的 badge 都是站方原文「2nd job」（中文介面會翻成二轉）⇒ 圖示認不出 id 時靠它就夠了
    const badges = cards.map((c) => (((c.querySelector('.pk-badge') || {}).textContent) || '').replace(/\s+/g, ' ').trim());
    const badgeAll = cards.length >= 2 && badges.every((s) => /2nd job|二轉/i.test(s));
    return { all: cards.length >= 2 && (ids.every(Boolean) || badgeAll), badgeAll, hint: /2nd job|二轉/i.test(head), ids };
  }
  // 目前轉職階段：站方職業定義的 base 鏈就是事實（rune_knight → knight → swordsman）
  function jobStageOf(info) {
    return THIRD_TO_SECOND[info.jobId] ? 3 : (info.jobId && info.jobId !== info.baseJob ? 2 : 1);
  }
  // 偏好＝那個一轉在站方候選裡的那個 id；名單外（站方改職業、或從別台機器抄來的設定）一律當沒設定
  function jobPrefForFirst(firstId) {
    const list = SECOND_OF_FIRST[firstId];
    const want = (cfg.jobPref || {})[firstId] || '';
    return list && want && list.indexOf(want) >= 0 ? want : '';
  }
  function sanitizeJobPref(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach((first) => {
      const list = SECOND_OF_FIRST[first];
      if (list && list.indexOf(raw[first]) >= 0) out[first] = raw[first];
    });
    return out;
  }
  function promotionInfo(s) {
    const info = getCurrentJobInfo();
    const firstId = info.baseJob;
    return {
      firstId,
      list: SECOND_OF_FIRST[firstId] || [],
      want: jobPrefForFirst(firstId),
      stage: jobStageOf(info),
      jobLabel: info.jobLabel || jobDisplayName(info.jobId),
    };
  }
  // 代按二轉：站方自己的開卡鎖（上面的 waitMs）已經等過，這裡只點偏好那張。
  // 點下去之後站方會自己收牌、自己存檔；沒偏好／牌面上比不到就回 false，整組留給玩家。
  function tryPromotionPick(s, pk, cards, t) {
    const c = promotionInfo(s);
    if (!c.list.length) {
      ROBot.jobNote = '二轉：站方沒有「' + jobDisplayName(c.firstId) + '」的二轉（忍者、神槍手就是這樣）⇒ 不代按';
      return false;
    }
    if (!c.want) {
      ROBot.jobNote = '二轉牌面：「' + jobDisplayName(c.firstId) + '」沒設偏好 ⇒ 留給你手動選（[職業] 分頁可設）';
      return false;
    }
    let idx = -1;
    for (let i = 0; i < cards.length; i++) {
      if (cardJobId(cards[i]) === c.want) { idx = i; break; }
    }
    if (idx < 0) {
      ROBot.jobNote = '二轉代按失敗：偏好「' + jobDisplayName(c.want) + '」不在站方的牌面上（站方可能改了職業清單或名稱）⇒ 留給你手動選';
      return false;
    }
    if (t - state.pickedAt < PICK_THROTTLE.retryGap) return true;
    cards[idx].click();
    state.pickedAt = t;
    ROBot.jobNote = '二轉代按：' + jobDisplayName(c.want) + '（' + jobDisplayName(c.firstId) + ' → 站方牌面第 ' + (idx + 1) + ' 張，選完由站方存檔）';
    ROBot.lastPick = ROBot.jobNote;
    return true;
  }
  // V0.17.0.6：大廳的二轉牌面（站方 choosePromotion 先隱藏 #story 再開同一個 #picker）。
  //   loop 只在局內呼叫 handlePicker()，這條補大廳那一條路；局內照舊走 handlePicker（不重複點）。
  function tryPromotionDom(t) {
    if (isSceneActive(ROBot.scene)) return false;
    if (!(ROBot.lobby && ROBot.lobby.classDef)) return false;
    const pk = document.getElementById('picker');
    if (!pk || pk.classList.contains('hidden') || pk.classList.contains('closing')) return false;
    const cards = [...pk.querySelectorAll('.pk-card')];
    if (cards.length < 2) return false;
    if (!promotionPickerInfo(pk, cards).all) return false;
    return tryPromotionPick(ROBot.scene, pk, cards, t);
  }
  // 面板用的即時狀態。Job Lv 與 GS 只讀站方自己渲染的 #cp-job-level／#cp-gs
  // （站方只在「角色」面板開著時更新那兩個節點），讀不到就明講讀不到，不自己算。
  function jobGateText() {
    const parts = [];
    const lv = document.getElementById('cp-job-level');
    if (lv && lv.textContent.trim()) parts.push(lv.textContent.trim());
    const gs = document.getElementById('cp-gs');
    const num = gs ? (gs.textContent || '').replace(/[^\d]/g, '') : '';
    if (num) parts.push('GS ' + num);
    return parts.length
      ? '站方「角色」面板：' + parts.join('／') + '（二轉門檻由站方算：Job Lv 50／GS 185／斐揚洞穴 MVP）'
      : 'Job Lv／GS 還沒取到：開一次站方「角色」面板就會帶入（門檻是站方算的，腳本不算）';
  }
  function jobStatusText() {
    const c = promotionInfo(ROBot.scene);
    const stageTxt = c.stage === 3 ? '已三轉' : c.stage === 2 ? '已二轉' : '一轉';
    return '目前：' + c.jobLabel + '（' + stageTxt + '／源自 ' + jobDisplayName(c.firstId) + '）　·　' +
      (c.list.length ? '可選：' + c.list.map((j) => jobDisplayName(j)).join('／') : '這個一轉在站方沒有二轉') + '　·　' +
      (c.want ? '偏好：' + jobDisplayName(c.want) + '（會代按）' : '偏好：不代按');
  }
  function jobPrefsHtml(curFirst, curJob) {
    // 只列目前角色的一轉（其他職業不顯示）；沒選二轉＝不代按
    const known = !!((ROBot.scene && ROBot.scene.classDef) || (ROBot.lobby && ROBot.lobby.classDef));
    if (!known) return '<div class="row-item"><div class="row-txt"><div class="row-title">還沒讀到目前角色的職業</div><div class="row-sub">進大廳或進場後會自動帶入</div></div></div>';
    if (!SECOND_OF_FIRST[curFirst]) return '<div class="row-item"><div class="row-txt"><div class="row-title">' + jobDisplayName(curFirst) + '</div><div class="row-sub">這個職業在站方沒有二轉，不會代按</div></div></div>';
    const order = [curFirst];
    return order.map((first) => {
      const want = jobPrefForFirst(first);
      // V0.17.0.8：多一行講清楚「偏好會不會代按」，不用等到二轉牌面才知道有沒有設成功
      const prefLine = want ? '偏好：' + jobDisplayName(want) + '（二轉牌面會代按這張）' : '偏好：不代按（二轉牌面留給你手動選）';
      const btns = ['<button type="button" class="jb-btn' + (want ? '' : ' on') + '" data-jfirst="' + first + '" data-jpref="">不代按</button>']
        .concat(SECOND_OF_FIRST[first].map((j) => '<button type="button" class="jb-btn' + (want === j ? ' on' : '') + (j === curJob ? ' cur' : '') + '" data-jfirst="' + first + '" data-jpref="' + j + '">' + jobDisplayName(j) + (j === curJob ? ' ·目前' : '') + '</button>'))
        .join('');
      return '<div class="row-item"><div class="row-txt"><div class="row-title">' + jobDisplayName(first) +
        (first === curFirst ? ' <span class="jb-cur">▸ 目前</span>' : '') + '</div>' +
        '<div class="row-sub">' + prefLine + '　·　可選：' + SECOND_OF_FIRST[first].map((j) => jobDisplayName(j)).join('／') + '</div></div>' +
        '<div class="jb-wrap">' + btns + '</div></div>';
    }).join('');
  }
  function paintJobTab() {
    const sr = ROBot.uiHost && ROBot.uiHost.shadowRoot;
    if (!sr) return;
    // 舊存檔、或從別台機器抄來的偏好裡可能有站方二轉清單沒的 id（或站方改了職業清單）⇒ 清一次就好。
    // 不能在 sanitizeCfg 裡清：那個在開頁時跑，而那時候上面這些 const 還在 TDZ 裡
    //（實測：jobPref 有值時一碰就 ReferenceError，整個面板建不起來）。這裡是第一拍之後，表格已經就緒。
    if (!ROBot.jobPrefCleaned) {
      ROBot.jobPrefCleaned = true;
      const clean = sanitizeJobPref(cfg.jobPref);
      if (Object.keys(clean).length !== Object.keys(cfg.jobPref || {}).length) { cfg.jobPref = clean; saveCfg(); }
    }
    if (!ROBot.jobWired) {
      ROBot.jobWired = true;
      sr.addEventListener('click', (e) => {
        const el = e.target;
        if (!el || !el.closest) return;
        const btn = el.closest('[data-jpref]');
        if (btn) {
          const first = btn.dataset.jfirst;
          const want = btn.dataset.jpref;
          if (!SECOND_OF_FIRST[first]) return;
          const p = sanitizeJobPref(cfg.jobPref);
          if (!want || p[first] === want) delete p[first];
          else p[first] = want;
          cfg.jobPref = p;
          saveCfg();
          ROBot.jobPaintAt = 0;   // 按完立刻重繪，不用等下一條 400ms
          return;
        }
        if (el.closest('#job-clear')) {
          cfg.jobPref = {};
          saveCfg();
          ROBot.jobPaintAt = 0;
        }
      });
    }
    const info = getCurrentJobInfo();   // V0.17.0.8：大廳、局內吃同一份（站方 classDef／promotion）
    const cur = info.baseJob;
    const box = sr.getElementById('job-prefs');
    const html = jobPrefsHtml(cur, info.jobId);
    if (box && box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
    const st = sr.getElementById('job-status');
    const stTxt = jobStatusText();
    if (st && st.textContent !== stTxt) st.textContent = stTxt;
    const gate = sr.getElementById('job-gate');
    const gateTxt = jobGateText();
    if (gate && gate.textContent !== gateTxt) gate.textContent = gateTxt;
    const note = sr.getElementById('job-note');
    const noteTxt = ROBot.jobNote || '尚未代按過二轉';
    if (note && note.textContent !== noteTxt) note.textContent = noteTxt;
  }
  const JOB_DEFAULT_SKILLS = {
    swordsman: ['sword_dance', 'magnum', 'bash', 'shield_bash', 'endure', 'hp_recovery', 'provoke', 'demoralizing_shout'],
    knight: ['brandish_spear', 'charge_attack', 'pierce', 'spear_boomerang', 'auto_counter', 'bowling_bash'],
    crusader: ['spear_quicken', 'shield_charge', 'holy_cross', 'grand_cross', 'shield_boomerang', 'auto_guard'],
    mage: ['thunderstorm', 'firebolt', 'coldbolt', 'lightning', 'soul_strike', 'napalm', 'fire_wall', 'frost_diver', 'sight'],
    wizard: ['meteor_storm', 'fire_pillar', 'frost_nova', 'storm_gust', 'jupitel_thunder', 'lord_of_vermilion'],
    sage: ['volcano', 'deluge', 'earth_spike', 'heavens_drive', 'hindsight', 'abracadabra'],
    archer: ['arrow_rain', 'arrow_shower', 'double_strafe', 'arcane_shot', 'fire_arrow', 'concentration', 'arrow_repel', 'retreat'],
    hunter: ['blitz_beat', 'detecting', 'claymore_trap', 'sandman', 'beast_strafing', 'phantasmic_arrow'],
    bard: ['arrow_vulcan', 'dissonance', 'lullaby', 'lokis_veil', 'drum_battlefield', 'siegfried'],
    dancer: ['arrow_vulcan', 'dissonance', 'lullaby', 'lokis_veil', 'drum_battlefield', 'siegfried'],
    acolyte: ['holy_light', 'heal', 'blessing', 'holy_smite', 'aqua_benedicta', 'signum_crucis', 'ruwach', 'decrease_agi'],
    priest: ['sanctuary', 'safety_wall', 'benedictio', 'magnus_exorcismus', 'impositio', 'magnificat'],
    monk: ['call_spirits', 'finger_offensive', 'chain_combo', 'combo_finish', 'fury', 'asura_strike'],
    thief: ['fan_of_knives', 'poison_bomb', 'envenom', 'sand_attack', 'caltrops', 'shadowstep', 'throw_stone', 'hiding'],
    assassin: ['sonic_blow', 'grimtooth', 'enchant_poison', 'venom_dust', 'cloaking', 'venom_knife'],
    rogue: ['back_stab', 'raid', 'divest_weapon', 'intimidate', 'steal_coin', 'graffiti'],
    merchant: ['cart_revolution', 'zeny_rain', 'cart_rush', 'mammonite', 'crazy_uproar', 'enlarge_weight', 'vending'],
    blacksmith: ['axe_tornado', 'axe_boomerang', 'weapon_perfection', 'rush_quake', 'greed', 'ore_discovery'],
    alchemist: ['acid_terror', 'demonstration', 'call_homunculus', 'summon_flora', 'potion_pitcher', 'chemical_protection'],
    taekwon: ['tornado_kick', 'roundhouse', 'counter_kick', 'heel_drop', 'sprint'],
    star_gladiator: ['warmth_sun', 'solar_burst', 'full_moon_kick', 'new_moon_kick', 'falling_star', 'union'],
    soul_linker: ['esma', 'estin', 'estun', 'kaizel', 'kaahi', 'kaupe'],
    ninja: ['huuma', 'flaming_petals', 'lightning_strike', 'kunai', 'shuriken'],
    gunslinger: ['desperado', 'spread_attack', 'rapid_shower', 'ground_drift', 'triple_action', 'tracking'],
    // 三轉：照站方 RO_CP.tree 的配對順序展平（每組第 1 招是該tier主推），逐字抄自 main hza77c7ae5 的 tree 表
    royal_guard: ['cannon_spear', 'inspiration', 'shield_press', 'prestige', 'earth_drive', 'genesis_ray'],
    rune_knight: ['ignition_break', 'giant_growth', 'dragon_breath', 'dragon_howling', 'hundred_spear', 'wind_cutter'],
    arch_bishop: ['adoramus', 'lauda_ramus', 'judex', 'oratio', 'epiclesis', 'highness_heal'],
    sura: ['skynet_blow', 'raising_dragon', 'rampage_blaster', 'howling_of_lion', 'tiger_cannon', 'knuckle_arrow'],
    genetic: ['cart_cannon', 'cart_tornado', 'hells_plant', 'mandragora_howl', 'spore_explosion', 'acid_demonstration'],
    mechanic: ['arms_cannon', 'cold_slower', 'flame_launcher', 'neutral_barrier', 'silver_sniper', 'vulcan_arm'],
    guillotine_cross: ['rolling_cutter', 'cross_ripper_slasher', 'cross_impact', 'dark_claw', 'poison_smoke', 'hallucination_walk'],
    shadow_chaser: ['triangle_shot', 'masquerade', 'fatal_menace', 'feint_bomb', 'reproduce', 'auto_shadow_spell'],
    minstrel: ['severe_rainstorm', 'windmill_rush', 'great_echo', 'frigg_song', 'reverberation', 'metallic_sound'],
    ranger: ['arrow_storm', 'fear_breeze', 'cluster_bomb', 'electric_shocker', 'warg_strike', 'aimed_bolt'],
    warlock: ['comet', 'crimson_rock', 'summon_spheres', 'tetra_vortex', 'jack_frost', 'frost_misty'],
    sorcerer: ['elemental_spirit', 'varetyr_spear', 'psychic_wave', 'vacuum_extreme', 'fire_walk', 'diamond_dust'],
    star_emperor: ['prominence_kick', 'universe_stance', 'star_emperor_advent', 'gravity_control', 'flash_kick', 'nova_explosion'],
    soul_reaper: ['espa', 'eswhoo', 'soul_curse', 'curse_explosion', 'soul_collect', 'soul_explosion'],
    kagerou: ['swirling_petal', 'spirit_charm', 'kunai_explosion', 'kunai_splash', 'cross_slash', 'shadow_warrior'],
    rebellion: ['fire_dance', 'round_trip', 'crimson_marker', 'dragon_tail', 'hammer_of_god', 'howling_mine'],
  };

  const DEITY_NAMES = {
  "sword_dance": "劍刃之舞",
  "magnum": "怒爆",
  "bash": "狂擊",
  "shield_bash": "盾擊",
  "endure": "霸體",
  "hp_recovery": "快速恢復",
  "provoke": "挑釁",
  "demoralizing_shout": "恐嚇吶喊",
  "brandish_spear": "騎乘攻擊",
  "charge_attack": "衝鋒攻擊",
  "pierce": "連刺攻擊",
  "spear_boomerang": "投擲長矛攻擊",
  "auto_counter": "反擊",
  "bowling_bash": "怪物互擊",
  "spear_quicken": "長矛加速術",
  "shield_charge": "盾擊",
  "holy_cross": "聖十字攻擊",
  "grand_cross": "聖十字審判",
  "shield_boomerang": "迴旋盾擊",
  "auto_guard": "自動防禦",
  "thunderstorm": "雷爆術",
  "firebolt": "火箭術",
  "coldbolt": "冰箭術",
  "lightning": "雷擊術",
  "soul_strike": "聖靈召喚",
  "napalm": "心靈爆破",
  "fire_wall": "火焰之壁",
  "frost_diver": "冰凍術",
  "sight": "火狩",
  "meteor_storm": "隕石術",
  "fire_pillar": "火柱攻擊",
  "frost_nova": "霜凍之術",
  "storm_gust": "暴風雪",
  "jupitel_thunder": "雷鳴術",
  "lord_of_vermilion": "怒雷強擊",
  "volcano": "火元素領域",
  "deluge": "水元素領域",
  "earth_spike": "地震術",
  "heavens_drive": "崩裂術",
  "hindsight": "自動念咒",
  "abracadabra": "隨機技能",
  "arrow_rain": "驟雨箭",
  "arrow_shower": "箭雨",
  "double_strafe": "二連矢",
  "arcane_shot": "祕法射擊",
  "fire_arrow": "火矢",
  "concentration": "心神凝聚",
  "arrow_repel": "衝鋒箭",
  "retreat": "撤退",
  "blitz_beat": "閃電衝擊",
  "detecting": "獵鷹尋敵",
  "claymore_trap": "爆散陷阱",
  "sandman": "睡魔陷阱",
  "beast_strafing": "動物猛擊",
  "phantasmic_arrow": "幻影箭",
  "arrow_vulcan": "奧義箭亂舞",
  "dissonance": "不諧和音",
  "lullaby": "搖籃曲",
  "lokis_veil": "洛奇的悲鳴",
  "drum_battlefield": "戰鼓震天",
  "siegfried": "不死神齊格弗里德",
  "holy_light": "神聖之光",
  "heal": "治癒術",
  "blessing": "天使之賜福",
  "holy_smite": "聖擊",
  "aqua_benedicta": "天使之淚",
  "signum_crucis": "天使之光",
  "ruwach": "光獵",
  "decrease_agi": "緩速術",
  "sanctuary": "光耀之堂",
  "safety_wall": "暗之障壁",
  "benedictio": "聖之祈福",
  "magnus_exorcismus": "十字驅魔攻擊",
  "impositio": "神威祈福",
  "magnificat": "聖母之頌歌",
  "call_spirits": "蓄氣",
  "finger_offensive": "彈指神通",
  "chain_combo": "連環全身掌",
  "combo_finish": "猛龍誇強",
  "fury": "爆氣",
  "asura_strike": "阿修羅霸凰拳",
  "fan_of_knives": "刀扇",
  "poison_bomb": "毒彈",
  "envenom": "施毒",
  "sand_attack": "噴砂",
  "caltrops": "鐵蒺藜",
  "shadowstep": "影步",
  "throw_stone": "投擲石頭",
  "hiding": "隱匿",
  "sonic_blow": "音速投擲",
  "grimtooth": "無影之牙",
  "enchant_poison": "塗毒",
  "venom_dust": "病毒散撥",
  "cloaking": "偽裝",
  "venom_knife": "毒刃",
  "back_stab": "背刺",
  "raid": "潛擊",
  "divest_weapon": "卸除武器",
  "intimidate": "恐嚇",
  "steal_coin": "偷錢",
  "graffiti": "塗鴉",
  "cart_revolution": "手推車攻擊",
  "zeny_rain": "撒錢術",
  "cart_rush": "手推車突進",
  "mammonite": "金錢攻擊",
  "crazy_uproar": "大聲吶喊",
  "enlarge_weight": "負重量上升",
  "vending": "露天商店",
  "axe_tornado": "戰斧颶風",
  "axe_boomerang": "迴旋斧",
  "weapon_perfection": "無視體型攻擊",
  "rush_quake": "衝擊撼動",
  "greed": "貪婪",
  "ore_discovery": "尋找礦石",
  "acid_terror": "強酸攻擊",
  "demonstration": "火煙瓶投擲",
  "call_homunculus": "生命體召喚",
  "summon_flora": "生物調撥",
  "potion_pitcher": "藥水投擲",
  "chemical_protection": "化學保護",
  "tornado_kick": "迴旋踢",
  "roundhouse": "轉身踢",
  "counter_kick": "還擊踢",
  "heel_drop": "砸踢",
  "sprint": "跑步",
  "warmth_sun": "太陽的溫暖",
  "solar_burst": "太陽爆炸",
  "full_moon_kick": "滿月腳",
  "new_moon_kick": "朔月腳",
  "falling_star": "流星殞落",
  "union": "太陽和月亮和星星的融合",
  "esma": "艾斯麻",
  "estin": "艾斯提",
  "estun": "艾斯敦",
  "kaizel": "凱易哲",
  "kaahi": "凱阿希",
  "kaupe": "凱誣僕",
  "huuma": "投擲風魔飛鏢",
  "flaming_petals": "火炎花",
  "lightning_strike": "雷擊斬",
  "kunai": "投擲飛刀",
  "shuriken": "投擲飛鏢",
  "desperado": "亡命之徒",
  "spread_attack": "火力全開",
  "rapid_shower": "五連擊",
  "ground_drift": "四面埋伏",
  "triple_action": "三連攻擊",
  "tracking": "百步穿楊",
  "cannon_spear": "加農矛",
  "inspiration": "激勵",
  "shield_press": "盾壓",
  "prestige": "威望",
  "earth_drive": "大地衝擊",
  "genesis_ray": "創世之光",
  "ignition_break": "點火爆破",
  "giant_growth": "巨人成長符文",
  "dragon_breath": "龍息",
  "dragon_howling": "龍之咆哮",
  "hundred_spear": "百槍刺",
  "wind_cutter": "風之刃",
  "adoramus": "讚頌",
  "lauda_ramus": "讚美詩",
  "judex": "審判之光",
  "oratio": "神聖祈禱",
  "epiclesis": "聖樹降臨",
  "highness_heal": "至高治癒",
  "skynet_blow": "天羅地網",
  "raising_dragon": "升龍",
  "rampage_blaster": "狂暴爆破",
  "howling_of_lion": "獅子吼",
  "tiger_cannon": "虎砲",
  "knuckle_arrow": "拳之箭",
  "cart_cannon": "推車砲",
  "cart_tornado": "推車龍捲風",
  "hells_plant": "地獄之花",
  "mandragora_howl": "曼陀羅之嚎",
  "spore_explosion": "孢子爆炸",
  "acid_demonstration": "強酸火煙瓶",
  "arms_cannon": "臂砲",
  "cold_slower": "冷凍彈",
  "flame_launcher": "火焰噴射器",
  "neutral_barrier": "中立屏障",
  "silver_sniper": "自走砲台：銀色狙擊手",
  "vulcan_arm": "機關砲臂",
  "rolling_cutter": "迴旋斬",
  "cross_ripper_slasher": "十字撕裂斬",
  "cross_impact": "十字衝擊",
  "dark_claw": "暗黑之爪",
  "poison_smoke": "毒霧",
  "hallucination_walk": "幻覺步",
  "triangle_shot": "三角射擊",
  "masquerade": "假面詛咒",
  "fatal_menace": "致命威脅",
  "feint_bomb": "假爆彈",
  "reproduce": "複製",
  "auto_shadow_spell": "自動魅影念咒",
  "severe_rainstorm": "嚴酷暴雨",
  "windmill_rush": "風車衝鋒之歌",
  "great_echo": "大回聲",
  "frigg_song": "芙麗嘉之歌",
  "reverberation": "回響",
  "metallic_sound": "金屬之音",
  "arrow_storm": "萬箭齊發",
  "fear_breeze": "恐懼之風",
  "cluster_bomb": "集束炸彈",
  "electric_shocker": "電擊陷阱",
  "warg_strike": "座狼突襲",
  "aimed_bolt": "瞄準射擊",
  "comet": "彗星術",
  "crimson_rock": "赤紅岩石",
  "summon_spheres": "元素法球",
  "tetra_vortex": "四重漩渦",
  "jack_frost": "傑克冰霜",
  "frost_misty": "冰霜之霧",
  "elemental_spirit": "元素精靈",
  "varetyr_spear": "瓦雷特之矛",
  "psychic_wave": "念力波",
  "vacuum_extreme": "真空極限",
  "fire_walk": "火焰步道",
  "diamond_dust": "鑽石星塵",
  "prominence_kick": "日珥踢",
  "universe_stance": "宇宙架式",
  "star_emperor_advent": "星帝降臨",
  "gravity_control": "重力控制",
  "flash_kick": "閃光踢",
  "nova_explosion": "新星爆炸",
  "espa": "艾斯帕",
  "eswhoo": "艾斯乎",
  "soul_curse": "靈魂詛咒",
  "curse_explosion": "詛咒爆炸",
  "soul_collect": "靈魂收集",
  "soul_explosion": "靈魂爆炸",
  "swirling_petal": "風魔花亂",
  "spirit_charm": "符咒・炎天",
  "kunai_explosion": "爆裂苦無",
  "kunai_splash": "八方苦無",
  "cross_slash": "十字斬",
  "shadow_warrior": "影武者",
  "fire_dance": "烈火之舞",
  "round_trip": "往返射擊",
  "crimson_marker": "緋紅標記",
  "dragon_tail": "龍尾",
  "hammer_of_god": "神之雷鎚",
  "howling_mine": "嚎叫地雷"
};

  const SKILL_ZH_FALLBACK = {
    bash: { name: '狂擊', desc: '對最近敵人造成強力單體打擊，可學習暈眩。' },
    magnum: { name: '怒爆', desc: '以自身為中心爆發火焰衝擊波，擊退並灼燒周圍敵人。' },
    sword_dance: { name: '劍舞', desc: '揮舞刀劍斬擊周圍所有敵人，清群主力。' },
    shield_bash: { name: '盾擊', desc: '擲出盾牌攻擊並彈射，需裝備盾牌。' },
    provoke: { name: '挑釁', desc: '震懾周圍敵人並強化自身攻防。' },
    demoralizing_shout: { name: '戰吼', desc: '奪取周圍敵人士氣並轉化為自身傷害加成。' },
    endure: { name: '霸體', desc: '獲得減傷護盾與抗擊退效果。' },
    hp_recovery: { name: '快速回復', desc: '持續回復生命值並提升恢復效率。' },

    firebolt: { name: '火箭術', desc: '向目標連續發射多枚火球。' },
    coldbolt: { name: '冰箭術', desc: '發射冰箭造成水屬性傷害並緩速。' },
    lightning: { name: '雷擊術', desc: '召喚落雷劈向敵人，可連鎖彈跳。' },
    soul_strike: { name: '聖靈召喚', desc: '發射追蹤靈球貫穿敵人，對不死系加成。' },
    napalm: { name: '心靈爆破', desc: '引爆區域念屬性衝擊波。' },
    fire_wall: { name: '火牆', desc: '在地面築起烈焰火牆持續灼燒通過的敵人。' },
    frost_diver: { name: '冰凍術', desc: '凍結敵人並使其承受額外碎冰傷害。' },
    sight: { name: '火狩', desc: '火球環繞自身旋轉，持續灼燒近身敵人。' },
    thunderstorm: { name: '雷爆術', desc: '在目標區域降下大範圍雷暴，高傷清群。' },

    double_strafe: { name: '二連矢', desc: '極速射出成對弧線箭矢攻擊最近敵人。' },
    arrow_shower: { name: '箭雨', desc: '對敵群射出扇形箭矢，命中前方所有敵人並擊退。' },
    arrow_rain: { name: '箭矢暴雨', desc: '對目標區域降下密集箭雨，大範圍持續清群。' },
    arrow_repel: { name: '衝鋒箭', desc: '巨大箭矢貫穿所有敵人並將其遠遠擊退。' },
    retreat: { name: '撤退', desc: '向後跳離最近的敵人，落地時射出強力一箭並短暫無敵。' },
    arcane_shot: { name: '奧術射擊', desc: '凝聚魔力射出高傷害穿透箭矢。' },
    fire_arrow: { name: '火焰箭', desc: '射出爆炸火箭，在地面留下燃燒區域。' },
    concentration: { name: '心神凝聚', desc: '提升靈巧與敏捷，強化攻擊速度與暴擊。' },

    heal: { name: '治癒術', desc: '恢復自身生命並對周圍不死與惡魔系造成聖屬性傷害。' },
    holy_light: { name: '神聖之光', desc: '降下多道聖光制裁敵人。' },
    ruwach: { name: '光獵', desc: '聖光環繞自身，持續傷害並揭露周圍敵人。' },
    decrease_agi: { name: '緩速術', desc: '展開法陣大幅降低範圍內敵人移動與攻擊速度。' },
    signum_crucis: { name: '十字驅魔', desc: '刻畫聖十字領域，削弱敵人防禦並持續造成傷害。' },
    aqua_benedicta: { name: '聖水祈福', desc: '灑下聖水領域，治癒自身並灼燒敵人。' },
    blessing: { name: '天使之賜福', desc: '全面提升主要屬性與傷害。' },
    holy_smite: { name: '聖擊', desc: '重錘制裁最近敵人並引發聖光震波。' },

    envenom: { name: '施毒', desc: '突刺敵人並施加可疊加的劇毒。' },
    sand_attack: { name: '噴砂', desc: '向前方扇形噴灑砂石，造成範圍傷害與致盲。' },
    poison_bomb: { name: '毒液炸彈', desc: '投擲毒瓶引發劇毒爆炸與毒霧。' },
    shadowstep: { name: '暗影步', desc: '瞬移斬擊敵群並提升閃避與暴擊。' },
    fan_of_knives: { name: '刀扇', desc: '向四周高速射出飛刀，大範圍清群。' },
    caltrops: { name: '撒菱', desc: '在地面佈下鐵蒺藜，緩速並使敵人流血。' },
    hiding: { name: '隱匿', desc: '進入潛行狀態免疫接觸並提升移動速度。' },
    throw_stone: { name: '投擲石頭', desc: '投擲石塊造成暈眩與傷害。' },

    mammonite: { name: '金錢攻擊', desc: '揮霍金幣對敵人造成巨額單體爆發傷害。' },
    cart_revolution: { name: '手推車攻擊', desc: '揮動手推車撞擊並擊退範圍內所有敵人。' },
    zeny_rain: { name: '金幣雨', desc: '灑落漫天金幣轟炸區域並標記敵人掉落更多金幣。' },
    cart_rush: { name: '手推車衝鋒', desc: '駕馭手推車高速輾壓路徑上的敵群。' },
    vending: { name: '露天商店', desc: '設立補給攤位提供範圍增益與恢復。' },
    crazy_uproar: { name: '大聲吶喊', desc: '激勵自身大幅提升力量與攻擊力。' },
    enlarge_weight: { name: '負重增加', desc: '強化護甲與減傷，並反彈近戰傷害。' },

    tornado_kick: { name: '旋風腿', desc: '高速旋轉踢擊周圍所有敵人。' },
    heel_drop: { name: '落踵踢', desc: '躍起劈踢地面引發震波並暈眩敵人。' },
    roundhouse: { name: '迴旋踢', desc: '強力掃堂腿擊退並重創周圍敵群。' },
    counter_kick: { name: '還擊踢', desc: '精準反擊造成必中暴擊傷害。' },
    sprint: { name: '衝刺', desc: '爆發疾走提升移速與攻擊威力。' },

    shuriken: { name: '投擲飛鏢', desc: '高速連射忍具飛鏢。' },
    kunai: { name: '投擲苦無', desc: '射出多枚爆炸苦無重創敵人。' },
    huuma: { name: '風魔飛鏢之扔', desc: '擲出巨型風魔手裡劍貫穿並切割敵群。' },
    flaming_petals: { name: '紅蓮華', desc: '綻放火焰花瓣轟炸大範圍敵人。' },
    lightning_strike: { name: '雷擊碎', desc: '召喚忍法落雷粉碎周圍敵人。' },

    triple_action: { name: '三連射', desc: '快速連續射擊目標三次。' },
    rapid_shower: { name: '連射', desc: '向目標方向傾瀉密集彈雨。' },
    spread_attack: { name: '散彈攻擊', desc: '發射大範圍扇形霰彈轟飛敵群。' },
    desperado: { name: '亡命之徒', desc: '在自身周圍瘋狂亂射，極高範圍爆發。' },
    ground_drift: { name: '榴彈漂移', desc: '埋設並引爆高爆榴彈。' },
    tracking: { name: '精準狙擊', desc: '鎖定目標弱點射出超高倍率狙擊彈。' },

    atk_bow: { name: '攻擊：弓', desc: '已學會 · 向最近的敵人射出一支箭。' },
    atk_gun: { name: '攻擊：槍械', desc: '已學會 · 向最近的敵人開火射擊。' },
    atk_shuriken: { name: '攻擊：手裡劍', desc: '已學會 · 投擲手裡劍攻擊敵人。' },
    atk_rod: { name: '攻擊：魔杖', desc: '已學會 · 發射魔法彈攻擊敵人。' },
    atk_sword: { name: '攻擊：單手劍', desc: '已學會 · 揮劍斬擊前方敵人。' },
    atk_twohand: { name: '攻擊：雙手劍', desc: '已學會 · 大範圍揮砍前方敵人。' },
    atk_spear: { name: '攻擊：長矛', desc: '已學會 · 刺擊較遠距離的敵人。' },
    atk_lance: { name: '攻擊：騎槍', desc: '已學會 · 強力貫穿刺擊前方敵人。' },
    atk_axe: { name: '攻擊：單手斧', desc: '已學會 · 劈砍近身敵人。' },
    atk_axe2: { name: '攻擊：雙手斧', desc: '已學會 · 重斧猛劈前方敵人。' },
    atk_dagger: { name: '攻擊：短劍', desc: '已學會 · 快速刺擊近身敵人。' },
    atk_katar: { name: '攻擊：拳刃', desc: '已學會 · 高速雙重斬擊近身敵人。' },
    atk_blunt: { name: '攻擊：鈍器', desc: '已學會 · 揮舞鈍器敲擊敵人。' },
    atk_fist: { name: '攻擊：拳套/空手', desc: '已學會 · 快速出拳打擊近身敵人。' },
    atk_knuckle: { name: '攻擊：指虎', desc: '已學會 · 連環拳擊打擊敵人。' },
    atk_book: { name: '攻擊：書本', desc: '已學會 · 以魔導書打擊敵人。' },
    atk_instrument: { name: '攻擊：樂器', desc: '已學會 · 發射音符音波攻擊敵人。' },
    atk_whip: { name: '攻擊：長鞭', desc: '已學會 · 揮鞭抽擊中距離敵人。' },

    // 二轉職業技能 (14 職業共 84 技)
    brandish_spear: { name: '騎乘攻擊', desc: '二轉騎士技能 · 橫掃前方扇形區域並擊退敵人。' },
    charge_attack: { name: '衝鋒攻擊', desc: '二轉騎士技能 · 向目標突刺衝鋒造成傷害。' },
    pierce: { name: '連刺攻擊', desc: '二轉騎士技能 · 連續穿刺前方敵人。' },
    spear_boomerang: { name: '投擲長矛', desc: '二轉騎士技能 · 遠距擲出長矛貫穿敵群。' },
    auto_counter: { name: '反擊', desc: '二轉騎士技能 · 受擊時自動發動強力反擊。' },
    bowling_bash: { name: '怪物互擊', desc: '二轉騎士技能 · 猛擊敵人並引發連鎖撞擊。' },

    spear_quicken: { name: '長矛加速術', desc: '二轉十字軍技能 · 大幅提升攻擊速度與暴擊。' },
    shield_charge: { name: '盾擊衝鋒', desc: '二轉十字軍技能 · 持盾衝撞擊退並暈眩敵人。' },
    holy_cross: { name: '聖十字攻擊', desc: '二轉十字軍技能 · 十字斬擊造成雙倍聖屬性傷害。' },
    grand_cross: { name: '聖十字審判', desc: '二轉十字軍技能 · 展開巨大聖十字審判周圍敵人。' },
    shield_boomerang: { name: '迴旋盾擊', desc: '二轉十字軍技能 · 擲出盾牌彈射多個目標。' },
    auto_guard: { name: '自動防禦', desc: '二轉十字軍技能 · 機率格擋傷害並減傷。' },

    meteor_storm: { name: '隕石術', desc: '二轉巫師技能 · 召喚大量隕石轟炸敵群並暈眩。' },
    fire_pillar: { name: '火柱攻擊', desc: '二轉巫師技能 · 設置火焰陷阱引爆周圍敵人。' },
    frost_nova: { name: '霜凍之術', desc: '二轉巫師技能 · 以自身為中心冰凍周圍敵人。' },
    storm_gust: { name: '暴風雪', desc: '二轉巫師技能 · 降下大範圍暴風雪持續傷害並凍結。' },
    jupitel_thunder: { name: '雷鳴術', desc: '二轉巫師技能 · 連續雷球推開並重創目標。' },
    lord_of_vermilion: { name: '怒雷強擊', desc: '二轉巫師技能 · 大範圍落雷轟擊並致盲敵人。' },

    volcano: { name: '火山領域', desc: '二轉賢者技能 · 展開火屬性領域提升傷害。' },
    deluge: { name: '水元素領域', desc: '二轉賢者技能 · 展開水屬性領域提供回復與防護。' },
    earth_spike: { name: '地震術', desc: '二轉賢者技能 · 召喚地刺穿刺目標區域。' },
    heavens_drive: { name: '崩裂術', desc: '二轉賢者技能 · 大範圍地屬性震波擊碎敵群。' },
    hindsight: { name: '自動念咒', desc: '二轉賢者技能 · 攻擊時自動觸發魔法連發。' },
    abracadabra: { name: '隨機技能', desc: '二轉賢者技能 · 隨機施放各種強力奇蹟效果。' },

    blitz_beat: { name: '閃電衝擊', desc: '二轉獵人技能 · 召喚獵鷹俯衝多次轟炸敵群。' },
    detecting: { name: '動物偵測', desc: '二轉獵人技能 · 揭露隱藏敵人並提升命中與暴擊。' },
    claymore_trap: { name: '爆散陷阱', desc: '二轉獵人技能 · 埋設高爆火屬性陷阱。' },
    sandman: { name: '睡魔陷阱', desc: '二轉獵人技能 · 埋設催眠陷阱控制敵群。' },
    beast_strafing: { name: '野獸連射', desc: '二轉獵人技能 · 強力二連矢追加破甲傷害。' },
    phantasmic_arrow: { name: '幻影箭', desc: '二轉獵人技能 · 無視消耗射出擊退幻影箭。' },

    arrow_vulcan: { name: '奧義箭亂舞', desc: '二轉詩人/舞孃技能 · 高速連射多發強力箭矢。' },
    dissonance: { name: '不諧和音', desc: '二轉詩人/舞孃技能 · 音波震盪持續傷害周圍敵人。' },
    lullaby: { name: '搖籃曲', desc: '二轉詩人/舞孃技能 · 減緩並催眠周圍敵群。' },
    lokis_veil: { name: '洛奇的悲鳴', desc: '二轉詩人/舞孃技能 · 沉默範圍內敵人技能。' },
    drum_battlefield: { name: '戰鼓震天', desc: '二轉詩人/舞孃技能 · 鼓舞士氣提升攻擊力與防禦。' },
    siegfried: { name: '不死神齊格弗里德', desc: '二轉詩人/舞孃技能 · 獲得全屬性減傷防護。' },

    sanctuary: { name: '光耀之堂', desc: '二轉祭司技能 · 展開聖域回復生命並淨化不死惡魔。' },
    safety_wall: { name: '暗之障壁', desc: '二轉祭司技能 · 建立防護壁阻擋近戰攻擊。' },
    benedictio: { name: '聖母之祈福', desc: '二轉祭司技能 · 賦予神聖屬性與額外傷害。' },
    magnus_exorcismus: { name: '十字驅魔攻擊', desc: '二轉祭司技能 · 召喚聖十字法陣持續制裁敵群。' },
    impositio: { name: '神威祈福', desc: '二轉祭司技能 · 強化武器攻擊力與輸出。' },
    magnificat: { name: '聖母之頌歌', desc: '二轉祭司技能 · 加速冷卻與生命恢復。' },

    call_spirits: { name: '蓄氣', desc: '二轉武道家技能 · 凝聚氣彈強化爆發與連擊。' },
    finger_offensive: { name: '彈指神通', desc: '二轉武道家技能 · 發射氣彈造成遠距高傷。' },
    chain_combo: { name: '六合拳', desc: '二轉武道家技能 · 連續出拳追擊近身敵人。' },
    combo_finish: { name: '連環全身掌', desc: '二轉武道家技能 · 強力震擊範圍敵群。' },
    fury: { name: '爆氣', desc: '二轉武道家技能 · 進入爆氣狀態大幅提升暴擊率。' },
    asura_strike: { name: '阿修羅霸凰拳', desc: '二轉武道家技能 · 終極一擊毀滅範圍內敵人。' },

    sonic_blow: { name: '音速投擲', desc: '二轉刺客技能 · 高速八連斬擊重創目標。' },
    grimtooth: { name: '無影之牙', desc: '二轉刺客技能 · 遠距穿透地刺斬擊敵群。' },
    enchant_poison: { name: '塗毒', desc: '二轉刺客技能 · 武器附帶劇毒持續傷害。' },
    venom_dust: { name: '病毒散播', desc: '二轉刺客技能 · 散播毒霧持續腐蝕範圍敵人。' },
    cloaking: { name: '偽裝', desc: '二轉刺客技能 · 隱身加速並強化下一擊暴擊。' },
    venom_knife: { name: '毒刃飛刀', desc: '二轉刺客技能 · 射出淬毒飛刀貫穿敵人。' },

    back_stab: { name: '背刺', desc: '二轉流氓技能 · 瞬移突襲造成超高暴擊傷害。' },
    raid: { name: '潛擊', desc: '二轉流氓技能 · 範圍突襲並暈眩周圍敵人。' },
    divest_weapon: { name: '卸除武器', desc: '二轉流氓技能 · 削弱敵人攻擊力。' },
    intimidate: { name: '脅持', desc: '二轉流氓技能 · 鎖定強敵並強化追擊傷害。' },
    steal_coin: { name: '偷竊金幣', desc: '二轉流氓技能 · 攻擊時額外掠奪金幣。' },
    graffiti: { name: '塗鴉', desc: '二轉流氓技能 · 在地面留下陷阱干擾敵人。' },

    axe_tornado: { name: '戰斧颶風', desc: '二轉鐵匠技能 · 高速旋轉戰斧掃蕩周圍敵群。' },
    axe_boomerang: { name: '迴旋斧', desc: '二轉鐵匠技能 · 擲出迴旋斧來回切割敵人。' },
    weapon_perfection: { name: '無視體型攻擊', desc: '二轉鐵匠技能 · 解除體型懲罰全額輸出。' },
    rush_quake: { name: '兇砍震擊', desc: '二轉鐵匠技能 · 強擊地面震暈並粉碎敵群。' },
    greed: { name: '貪婪', desc: '二轉鐵匠技能 · 擴大拾取範圍並提升金幣掉落。' },
    ore_discovery: { name: '發現礦石', desc: '二轉鐵匠技能 · 擊殺敵人機率額外獲得資源。' },

    acid_terror: { name: '強酸攻擊', desc: '二轉鍊金術士技能 · 投擲強酸瓶腐蝕敵人護甲。' },
    demonstration: { name: '火煙瓶投擲', desc: '二轉鍊金術士技能 · 投擲火焰瓶形成燃燒地帶。' },
    call_homunculus: { name: '召喚生命體', desc: '二轉鍊金術士技能 · 召喚生命體協同作戰。' },
    summon_flora: { name: '召喚植物', desc: '二轉鍊金術士技能 · 召喚食人花自動攻擊敵人。' },
    potion_pitcher: { name: '藥水投擲', desc: '二轉鍊金術士技能 · 投擲藥水快速回復生命。' },
    chemical_protection: { name: '化學武器保護', desc: '二轉鍊金術士技能 · 強化裝備耐久與防禦屬性。' },

    warmth_sun: { name: '太陽的溫暖', desc: '二轉拳聖技能 · 日光環繞灼燒並彈開近身敵人。' },
    solar_burst: { name: '太陽爆發', desc: '二轉拳聖技能 · 爆發太陽烈焰轟炸範圍敵群。' },
    full_moon_kick: { name: '滿月腳', desc: '二轉拳聖技能 · 圓月踢擊造成大範圍傷害。' },
    new_moon_kick: { name: '新月腳', desc: '二轉拳聖技能 · 疾風蹴擊附帶破防與減傷。' },
    falling_star: { name: '流星墜落', desc: '二轉拳聖技能 · 召喚星辰隕落追蹤轟擊敵人。' },
    union: { name: '太陽與月亮與星星的融合', desc: '二轉拳聖技能 · 進入飛行融合狀態全面強化輸出。' },

    esma: { name: '艾斯麻', desc: '二轉悟靈士技能 · 發射多重靈魂彈轟炸敵群。' },
    estin: { name: '艾斯丁', desc: '二轉悟靈士技能 · 震退並擊傷周圍敵人。' },
    estun: { name: '艾斯敦', desc: '二轉悟靈士技能 · 靈魂衝擊波暈眩並重創敵人。' },
    kaizel: { name: '凱易哲', desc: '二轉悟靈士技能 · 賦予死亡後立即復活的護佑。' },
    kaahi: { name: '凱阿希', desc: '二轉悟靈士技能 · 受擊時自動回復生命並反傷。' },
    kaupe: { name: '凱誣僕', desc: '二轉悟靈士技能 · 自動閃避傷害並觸發靈魂反擊。' },
  };

  function getCurrentJobInfo() {
    const s = ROBot.scene;
    const lb = ROBot.lobby;
    let jobId = '';
    let learned = [];
    let basicId = '';
    let maxSkills = 4;
    let currentSlots = [];

    const lobbyActive = !!(lb && lb.classDef && (ROBot.activeMode === 'lobby' || !isSceneActive(s)));

    if (!lobbyActive && s && s.classDef) {
      jobId = s.promotion || s.look?.promotion || s.classDef.id || '';
      learned = Array.isArray(s.loadout?.learned) ? [...s.loadout.learned] : [];
      basicId = s.basicAttack || s.weaponBasic || '';
      maxSkills = s.maxSkills || 4;
      currentSlots = Array.isArray(s.slots) ? [...s.slots] : [];
      if (Array.isArray(s.weapons)) {
        for (const w of s.weapons) {
          if (w && w.id && w.id !== basicId && !currentSlots.includes(w.id)) {
            currentSlots.push(w.id);
          }
        }
      }
    } else if (lb && lb.classDef) {
      jobId = lb.promotion || lb.look?.promotion || lb.classDef.id || '';
      learned = Array.isArray(lb.loadout?.learned) ? [...lb.loadout.learned] : [];
      basicId = lb.basicAttack || lb.weaponBasic || '';
      maxSkills = lb.maxSkills || 4;
      currentSlots = Array.isArray(lb.slots) ? [...lb.slots] : [];
    }

    if (!jobId) jobId = 'swordsman';
    const baseJob = BASE_JOB_OF[jobId] || jobId;
    const jobLabel = JOB_LABELS_ZH[jobId] || (!lobbyActive ? s?.jobLabel : '') || lb?.classDef?.name || s?.jobLabel || jobId;
    return { jobId, baseJob, jobLabel, learned, basicId, maxSkills, currentSlots };
  }

  // ── 安全小工具（舊線防護性修正）──────────────────────────────────────
  // 站方遊戲模組給的字串（技能名、描述、圖示網址）會進 innerHTML，一律先過 htmlSafe：
  // Shadow DOM 只隔樣式、不隔腳本，字串被當成 HTML 解析時 inject 的東西照樣讀得到本站 localStorage。
  function htmlSafe(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // 只準載入本站自己的 chunk：頁面若被塞進名稱碰巧相同的腳本／modulepreload，跨站 URL 一律當成沒有。
  function sameOriginUrl(u) {
    try {
      if (!u) return '';
      const x = new URL(String(u), document.baseURI || location.href);
      return x.origin === location.origin ? x.href : '';
    } catch (_) { return ''; }
  }
  // 存檔可能被手改壞、或被同頁的其他程式寫入：數值欄位先收斂回範圍，再進面板模板與 style。
  // 這三個都寫成 function 宣告（不是 const），因為 sanitizeCfg() 在開頁第 163 行附近就要用 clampNum，
  // 而 const 在宣告之前會先ReferenceError（[職業] 那張表就是因此才挪到 paintJobTab 裡清）。
  function clampNum(v, dflt, lo, hi) {
    // 空字串與 null 不能走 Number()（Number('')===0、Number(null)===0），否則存檔被清空會被當成「最小值」
    const blank = v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
    const n = blank ? NaN : Number(v);
    return isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt;
  }
  function getSkillMeta(rawId) {
    const id = typeof rawId === 'string' ? rawId : String(rawId?.id || rawId || '');
    const s = ROBot.scene;
    const skillsObj = ROBot.gameData.skills;
    const def = (s && typeof s.skillDef === 'function' ? s.skillDef(id) : null) || (skillsObj ? skillsObj[id] : null);
    const fb = SKILL_ZH_FALLBACK[id] || {};
    let name = fb.name || id;
    let desc = fb.desc || '';
    let iconUrl = '';
    if (def) {
      try { if (def.name) name = String(def.name); } catch (_) {}
      try { if (typeof def.desc === 'function') desc = String(def.desc(1, s ? s.skillMod?.(id) : undefined) || ''); } catch (_) {}
      if (def.icon && ROBot.gameData.icons instanceof Map) {
        iconUrl = ROBot.gameData.icons.get(def.icon) || '';
      }
    }
    name = String(name || id);
    desc = String(desc || fb.desc || '');
    return { id, name, desc, iconUrl, kind: def?.kind || 'weapon' };
  }

  function getJobSkillPriorityList() {
    const info = getCurrentJobInfo();
    const baseJob = info.baseJob;
    const planKey = info.jobId || baseJob;
    const jobSkillsMap = ROBot.gameData.jobSkills || JOB_DEFAULT_SKILLS;
    // 站方 RO_CP.start() 對三轉找不到可用起手技時會退到 tree2（二轉池），優先池照同樣順序排：三轉 → 二轉 → 一轉
    const promoKeys = planKey !== baseJob ? [planKey, THIRD_TO_SECOND[planKey]].filter(Boolean) : [];
    const secondSkills = [];
    for (const k of promoKeys) {
      for (const id of [...(jobSkillsMap[k] || []), ...(JOB_DEFAULT_SKILLS[k] || [])]) {
        if (id && !secondSkills.includes(id)) secondSkills.push(id);
      }
    }
    const rawPool = [
      ...secondSkills,
      ...(jobSkillsMap[baseJob] || []),
      ...(JOB_DEFAULT_SKILLS[baseJob] || []),
    ];
    const basePool = [];
    for (const item of rawPool) {
      const id = typeof item === 'string' ? item : (item && typeof item.id === 'string' ? item.id : '');
      if (id && !basePool.includes(id)) basePool.push(id);
    }

    for (const sk of info.learned) {
      if (typeof sk === 'string' && sk && !basePool.includes(sk)) basePool.push(sk);
    }
    for (const sk of info.currentSlots) {
      if (typeof sk === 'string' && sk && !basePool.includes(sk)) basePool.push(sk);
    }
    const defaultBasic = info.basicId || {
      swordsman: 'atk_sword', mage: 'atk_rod', archer: 'atk_bow',
      acolyte: 'atk_blunt', thief: 'atk_dagger', merchant: 'atk_axe',
      taekwon: 'atk_fist', ninja: 'atk_shuriken', gunslinger: 'atk_gun',
    }[baseJob];
    if (typeof defaultBasic === 'string' && defaultBasic && !basePool.includes(defaultBasic)) {
      basePool.push(defaultBasic);
    }

    // 自訂順序的沿用鏈：本轉職 → 上一轉（三轉要接二轉的排法）→ 一轉
    const prevKey = THIRD_TO_SECOND[planKey];
    const pickPlan = (k) => (k && Array.isArray(skillPlans[k]) && skillPlans[k].length ? skillPlans[k] : null);
    const rawSaved = pickPlan(planKey)
      || (planKey !== baseJob && (pickPlan(prevKey) || pickPlan(baseJob)))
      || [];
    const savedOrder = rawSaved.filter((x) => typeof x === 'string' && x.length > 0);
    const finalOrder = [];
    for (const id of savedOrder) {
      // 大廳剛切換／soul 模組還沒掃完的瞬間，basePool 只是暫時的（jobSkills 讀不到、learned 與 slots 也可能是空）。
      // 拿「此刻看不到」當「這技能不存在」把使用者的排法 filter 掉，下面又會寫回 localStorage ⇒ 排好的順序真的會消失。
      // 所以認得這顆 id（站方全技能表或中文兜底表有）就留著；真的不認得了才丟。
      if ((basePool.includes(id) || ROBot.gameData.skills?.[id] || SKILL_ZH_FALLBACK[id]) && !finalOrder.includes(id)) finalOrder.push(id);
    }
    for (const id of basePool) {
      if (!finalOrder.includes(id)) finalOrder.push(id);
    }
    if (!savedOrder.length) {
      finalOrder.sort((a, b) => Number(String(a).startsWith('atk_')) - Number(String(b).startsWith('atk_')));
    }
    if (finalOrder.length) skillPlans[planKey] = finalOrder;   // 空清單寫回去＝把這個職業的排法清掉
    return { info, list: finalOrder };
  }

  function moveSkillInPlan(skillId, action) {
    const { info, list } = getJobSkillPriorityList();
    const idx = list.indexOf(skillId);
    if (idx < 0) return;
    if (action === 'top' && idx > 0) {
      list.splice(idx, 1);
      list.unshift(skillId);
    } else if (action === 'up' && idx > 0) {
      [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
    } else if (action === 'down' && idx < list.length - 1) {
      [list[idx], list[idx + 1]] = [list[idx + 1], list[idx]];
    }
    skillPlans[info.jobId || info.baseJob] = list;
    savePlans();
  }

  // =========================================================================
  // 4. 手動移動偵測 (手動操作暫停自動走位與選擇 3 秒)
  // =========================================================================
  const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
  window.addEventListener('keydown', (e) => {
    if (!e.isTrusted) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (MOVE_KEYS.has((e.key || '').toLowerCase())) {
      ROBot.manualPauseUntil = now() + 3000;
      if (ROBot.scene) ROBot.scene.movePath = null;
    }
  }, true);

  window.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    const t = e.target;
    if (!t || !(t instanceof Element)) return;
    if (t.tagName === 'CANVAS' && t.closest('#stage') && !(document.body && document.body.classList.contains('in-lobby'))) {
      const s = ROBot.scene;
      if (s && s.state === 'playing') {
        ROBot.manualPauseUntil = now() + 3000;
      }
    }
  }, true);

  // =========================================================================
  // 5. 危險場評估與自動走位 (經實戰驗證的 24 方向前瞻走位 + 劇情跟隨 + 寶箱金幣檢查)
  // =========================================================================
  const DIRS = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });

  // 地上那些紅框／紅圓／綠紫池的來源＝站方自己的地面 decal（逐條查證 hz3513b907）：
  //   scene.zoneDecal(kind, param) → world3d.addZone → class ej（soul_linker@1902512）
  //     ej 欄位：x,y,rotation,w,h,progress,alpha,flash,born,visible,disposed；
  //     place()：mesh.position=(x,·,y)、scale=(w+16,·,h+16) → 圖形**以 (x,y) 為中心**、半寬 w/2、半高 h/2，
  //              且 `mesh.visible = visible && alpha > .01` → alpha≤.01 站方自己就不畫了；
  //     dispose()：只把 disposed 設成 true，下一幀才從 groundSprites 移除 → 用 disposed 判生死最準。
  //   預警填充 Tt()（main@101593）：alpha=min(1,r/140)、progress=已走/填色秒數，填滿那一瞬才用 xk() 判有沒有中，
  //     接著 260ms 以 flash=1→0、alpha=1-p² 退場 → **flash>0 代表這圈已經炸過**，再照樣罰分就推出一道幽靈牆。
  //   站方命中（xk，main@100705）容差只有 ta=10：圓＝(r+10)、ring＝(r0-10, r+10)、cone＝half+10/dist、
  //     line 的矩形是「原點在一端、沿 ang 長 len」；但送進 zoneDecal 前 Mk()（main@101172）已把 decal
  //     挪到中心（x+cos·len/2、w=len、h=寬）→ 我們手上這份 decal 一律要按**中心**算才對得齊。
  //   持續池 KE()（main@110092 後）：progress 直接=1、alpha≤.55、從不碰 flash，每 0.5s 用 xk 重扣一次血
  //     → 「progress=1 且沒在退場」＝還在傷人，跟上面那種炸完退色正好相反，一定要分開算。
  //   劇情機關蓄力環（main@376199：story.locks[i].ring = zoneDecal('circle')，alpha .85、progress=charge/Bb）
  //     不會傷人，卻整個蓋住機關點 → 舊版把它當成危險圈，自動充能自己跟自己搶位置；這裡按物件身份精準排除。
  function zoneShapes() {
    const out = [];
    const t = now();
    const sc = ROBot.scene;
    const locks = sc && sc.story && Array.isArray(sc.story.locks) ? sc.story.locks : null;
    for (const z of zones) {
      const d = z.d;
      if (!d || d.disposed) { zones.delete(z); continue; }
      const x = d.x, y = d.y, w = d.w, h = Number.isFinite(d.h) ? d.h : w;
      if (![x, y, w].every(Number.isFinite) || !(w > 8)) continue;   // 座標讀不到或尺寸退化（站方還沒擺好）的先跳過
      if (!(Number(d.alpha) > 0.01)) continue;
      if (locks) {
        let isLock = false;
        for (const lk of locks) { if (lk && lk.ring === d) { isLock = true; break; } }
        if (isLock) continue;
      }
      const p = Math.max(0, Math.min(1, Number(d.progress) || 0));
      const flash = Number(d.flash) || 0;
      const elapsed = (t - z.born) / 1000;
      // 還有幾秒才炸：填色秒數是站方呼叫 Tt() 時傳進去的參數，decal 上讀不到，
      // 但 progress=已走/總長，所以用它反推：剩餘 = 已走 ×(1/p − 1)。剛出生讀不到進度時抓本版最常見的 1.0s。
      const eta = p >= 0.999 ? 0 : p > 0.02 ? elapsed * (1 / p - 1) : 1.0;
      out.push({
        kind: z.kind === 'line' ? 'rect' : (z.kind || 'circle'),
        x, y, w, h, hw: w / 2, hh: h / 2, rot: Number(d.rotation) || 0, param: Number(z.param) || 0,
        progress: p, alpha: Number(d.alpha), eta,
        fired: flash > 0.01,                       // 已炸、正在退場 → 不該再擋路
        pool: p >= 0.999 && flash <= 0.01,         // 還在連續扣血的毒／墨池
      });
    }
    return out;
  }

  // 點到這圈邊界的「有符號深度」：>0＝陷進去多少、<0＝在圈外離邊界多遠（同一單位：px）。
  // 五種形狀統一用「到最近那條邊的距離」，所以圈外也帶得出數值 → zoneDanger 才畫得出連續的斥力場。
  function zoneDepth(z, px, py) {
    const dx = px - z.x, dy = py - z.y;
    if (z.kind === 'rect') {
      const c = Math.cos(z.rot), s = Math.sin(z.rot);
      return Math.min(z.hw - Math.abs(dx * c + dy * s), z.hh - Math.abs(-dx * s + dy * c));
    }
    const d = hyp(dx, dy);
    if (z.kind === 'ring') return Math.min(z.hw - d, d - z.param * z.hw);   // 環帶：內側外側都要算
    if (z.kind === 'cone') {
      let a = Math.atan2(dy, dx) - z.rot;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      return Math.min(z.hw - d, (z.param - Math.abs(a)) * Math.max(d, 20)); // 角度差換成弧長，才跟半徑同一單位
    }
    return z.hw - d;
  }

  // 危險分＝基準分 ×「還有幾秒會炸」×「陷多深」。深淺是重點：黃金蟲 Codicia 是 5×5、95px 棋盤格，
  // 1.05 秒翻一次色（main@113559 ZE(5,95,1e3,1.05,1.6)），舊版每圈一律 +60 分，
  // 機器人對「0.2 秒後要炸的格」跟「1.4 秒後才炸的格」給同樣的錢，就只能亂挑一個方向。
  // 舊線預警圈靈敏度：一格選項把「圈外餘地」與「接近懲罰」一起縮放——靈敏＝更早、更遠繞開；遲鈍＝貼圈輸出少繞路。
  //   紅色攻擊圈與綠色毒池共用同一檔。兩條規則要講清楚（使用者要看得見這檔換成什麼數字）：
  //   · 檔位影響的是「還沒踩進去」那一段（reach 與漸層分），所以遲鈍＝少繞路，不是＝可以踩紅圈；
  //   · 已經在圈裡（depth ≥ 0）的懲罰用 max(1, 檔位)，遲鈍不減分——否則這檔等於允許機器人貼著技能打。
  const HAZARD_SENS = { calm: 0.6, std: 1, keen: 1.5, max: 2.1 };
  const HAZARD_SENS_ZH = { calm: '遲鈍', std: '標準', keen: '靈敏', max: '最靈敏' };
  function hazardSensK() { return HAZARD_SENS[cfg.hazardSens] || 1; }
  function hazardSensInfo(k) {
    const s = typeof k === 'number' ? k : hazardSensK();
    return {
      label: HAZARD_SENS_ZH[cfg.hazardSens] || '標準', k: s,
      reach: Math.round(cfg.hazardPad * s), penalty: Math.round(cfg.hazardPenalty * Math.max(1, s)),
    };
  }
  function hazardSensNums(k) { const h = hazardSensInfo(k); return `圈外 ${h.reach}px／踩圈 ${h.penalty} 分`; }
  function zoneDanger(z, px, py) {
    const depth = zoneDepth(z, px, py);
    const sens = hazardSensK();
    const reach = cfg.hazardPad * sens;
    if (depth <= -reach) return 0;
    const w = z.fired ? 0.06
      : z.pool ? 1.5
      : z.eta <= 0.45 ? 2.4
      : z.eta <= 0.9 ? 1.6
      : z.eta <= 1.8 ? 1.05
      : 0.7;
    if (depth >= 0) return cfg.hazardPenalty * Math.max(1, sens) * w * (0.9 + 0.6 * Math.min(1, depth / 70));
    return cfg.hazardPenalty * sens * w * 0.9 * (1 + depth / reach);   // 圈外貼邊：連續衰減到 0，才不會在臨界點上下跳
  }

  // 高難度（1000%～2000%）優化：怪物一多，自動走位每 50ms 要算「24 方向 ×2 ＋ 每個掉落物」次危險度，
  //   每次都掃全部怪 ⇒ 掉落物 × 怪物數 的計算量，腳本自己就會把畫面拖慢。
  //   改成空間格：只算 6×falloff（約 168px）＋怪物半徑以內的怪（再遠的一隻貢獻 < 0.03，可忽略），遠程怪另列照算射程。
  const DZ_CELL = 128;
  function enemyIndex(enemies) {
    if (enemies.__idx) return enemies.__idx;
    const grid = new Map(), ranged = [];
    let maxR = 0;
    for (const e of enemies) {
      const def = e.def || {};
      const r = (def.radius || 18) + cfg.contactPad;
      if (r > maxR) maxR = r;
      if (def.ranged) ranged.push(e);
      const k = Math.floor(e.x / DZ_CELL) + ',' + Math.floor(e.y / DZ_CELL);
      let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e);
    }
    const idx = { grid, ranged, cut: 6 * cfg.falloff + maxR };
    try { Object.defineProperty(enemies, '__idx', { value: idx, enumerable: false }); } catch (_) {}
    return idx;
  }
  function dangerAt(x, y, enemies, hz, bossW) {
    if (enemies.length > 60) {
      const idx = enemyIndex(enemies);
      let sum = 0;
      const c = Math.ceil(idx.cut / DZ_CELL);
      const cx = Math.floor(x / DZ_CELL), cy = Math.floor(y / DZ_CELL);
      for (let gx = cx - c; gx <= cx + c; gx++) {
        for (let gy = cy - c; gy <= cy + c; gy++) {
          const a = idx.grid.get(gx + ',' + gy);
          if (!a) continue;
          for (const e of a) {
            const def = e.def || {};
            const r = (def.radius || 18) + cfg.contactPad;
            const d = hyp(x - e.x, y - e.y) - r;
            if (d > idx.cut) continue;
            const w = def.boss ? bossW : 1;
            sum += w * 10 * Math.exp(-d / cfg.falloff);
            if (d < 0) sum += w * 20;
          }
        }
      }
      for (const e of idx.ranged) {
        const def = e.def;
        const d = hyp(x - e.x, y - e.y) - ((def.radius || 18) + cfg.contactPad);
        if (d < (def.ranged.range || 0)) sum += 0.15 * (def.boss ? bossW : 1);
      }
      for (const z of hz) sum += zoneDanger(z, x, y);
      return sum;
    }
    let sum = 0;
    for (const e of enemies) {
      const def = e.def || {};
      const r = (def.radius || 18) + cfg.contactPad;
      const d = hyp(x - e.x, y - e.y) - r;
      const w = def.boss ? bossW : 1;
      sum += w * 10 * Math.exp(-d / cfg.falloff);
      if (d < 0) sum += w * 20;
      if (def.ranged && d < (def.ranged.range || 0)) sum += 0.15 * w;
    }
    for (const z of hz) sum += zoneDanger(z, x, y);
    return sum;
  }

  function getActiveSafeBell(s) {
    const t = now();
    let best = null;
    for (const b of safeBells) {
      const ef = b.effect;
      if (!ef || (ef.out !== undefined && ef.out >= 0) || (ef.waveAge !== undefined && ef.waveAge >= 0) || t - b.born > 35000) {
        safeBells.delete(b);
        continue;
      }
      if (s && Array.isArray(s.enemies) && !s.enemies.some((e) => alive(e) && e.def && e.def.id === 'moonlight')) {
        safeBells.delete(b);
        continue;
      }
      best = b;
    }
    return best;
  }

  function pickupValue(p, s) {
    const hpR = s.stats && s.stats.maxHp ? s.hp / s.stats.maxHp : 1;
    switch (p.kind) {
      case 'loot': case 'card': case 'egg': return 120;
      case 'magnet': return 70;
      case 'chest': {
        const cost = typeof s.chestCost === 'function' ? s.chestCost() : 0;
        // 站方 tryOpenChest 先查金幣再擲 freeChest 骰（@431979）⇒「有機會免費」並不能繞過錢不夠。
        //   早期這裡多放過一次關，導航會把人拖去開一顆根本開不了的箱子。
        const canAfford = (s.zeny || 0) >= cost;

        return canAfford ? 85 : 0;
      }
      case 'meat': return hpR < cfg.meatHpRatio ? 45 + (1 - hpR) * 130 : 0;
      case 'gem_red': return 22;
      case 'gem_yellow': return 12;
      case 'gem_blue': return 6;
      case 'zeny': return 11;
      default: return 5;
    }
  }

  function chooseTarget(s, enemies, hz, bossW) {
    const P = s.player, t = now();
    for (const [p, until] of state.blacklist) if (until < t || p.dead) state.blacklist.delete(p);

    const cur = state.target;
    if (cur && !cur.dead && !cur.magnet && !cur.hzPull && s.pickups.includes(cur) && pickupValue(cur, s) > 0) {
      if (t - state.targetSince > cfg.targetTimeout) {
        state.blacklist.set(cur, t + 15000);
      } else if (dangerAt(cur.x, cur.y, enemies, hz, bossW) <= cfg.lootMaxDanger * 1.5) {
        return cur;
      }
    }
    let best = null, bestScore = 0;
    const cands = [];
    for (const p of s.pickups) {
      if (!p || p.dead || p.magnet || p.hzPull || state.blacklist.has(p)) continue;   // hzPull＝站方正在拖過來／已在腳邊，不必再走一趟
      const v = pickupValue(p, s);
      if (v <= 0) continue;
      const d = hyp(p.x - P.x, p.y - P.y);
      cands.push({ p, v, d, ub: v / (1 + d / 150) });
    }
    cands.sort((a, b) => b.ub - a.ub);
    let evals = 0;
    for (const c of cands) {
      if (c.ub <= bestScore) break;   // 危險度只會讓分數變小：上限都贏不了就不用再算
      if (++evals > 150) break;        // 怪潮裡大多掉落物都太危險：最有希望的 150 顆都不行就這一拍先不撿
      const p = c.p;
      const dz = dangerAt(p.x, p.y, enemies, hz, bossW);
      if (dz > cfg.lootMaxDanger) continue;
      if (s.walk && s.walk.reachable && !s.walk.reachable(p.x, p.y)) continue;
      const score = c.v / (1 + c.d / 150 + dz * 1.5);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (best !== state.target) { state.target = best; state.targetSince = t; }
    return best;
  }

  function inBounds(s, x, y) {
    const b = s.bounds;
    return !b || (x > b.x0 + 8 && x < b.x1 - 8 && y > b.y0 + 8 && y < b.y1 - 8);
  }
  function clearLine(s, x0, y0, x1, y1) {
    if (!inBounds(s, x1, y1)) return false;
    const w = s.walk;
    if (!w) return true;
    if (w.lineClear) return w.lineClear(x0, y0, x1, y1);
    return w.walkable ? w.walkable(x1, y1) : true;
  }

  function goalPoint(s, tx, ty) {
    const P = s.player;
    if (!s.walk || clearLine(s, P.x, P.y, tx, ty)) return [tx, ty];
    try {
      if (typeof s.walk.route === 'function') {
        const legs = s.walk.route(P.x, P.y, tx, ty);
        if (Array.isArray(legs) && legs.length && Array.isArray(legs[0]) && legs[0].length) {
          const wp = legs[0].find((q) => hyp(q.x - P.x, q.y - P.y) > 28) || legs[0][legs[0].length - 1];
          return [wp.x, wp.y];
        }
      }
      const path = s.walk.pathTo(P.x, P.y, tx, ty);
      if (path && path.length) {
        const wp = path.find((q) => hyp(q.x - P.x, q.y - P.y) > 24) || path[path.length - 1];
        return [wp.x, wp.y];
      }
    } catch (_) {}
    return [tx, ty];
  }

  function getStoryOrGateTarget(s) {
    if (!cfg.autoStory) return null;
    const P = s.player;
    if (!P) return null;

    if (s.story) {
      if (s.story.phase === 'locks' && Array.isArray(s.story.locks)) {
        let nearest = null, bestD = Infinity;
        for (const lk of s.story.locks) {
          if (lk && !lk.on) {
            const d = hyp(P.x - lk.x, P.y - lk.y);
            if (d < bestD) { bestD = d; nearest = lk; }
          }
        }
        if (nearest) {
          const doneCount = s.story.locks.filter(l => l.on).length;
          return { x: nearest.x, y: nearest.y, holdRadius: 28, kind: `機關充能(${doneCount}/3)` };
        }
      }
      const st = s.story.target;
      if (st && typeof st.x === 'number' && typeof st.y === 'number') {
        return { x: st.x, y: st.y, holdRadius: 0, kind: '劇情目標' };
      }
    }

    if (s.gate && s.gate.open && !s.gate.crossed && s.walk && Array.isArray(s.map?.warps)) {
      const warp = s.map.warps[s.gate.down];
      if (warp && Array.isArray(warp.from)) {
        return { x: (warp.from[0] + 0.5) * 16, y: (warp.from[1] + 0.5) * 16, holdRadius: 0, kind: '下層階梯' };
      }
    }
    return null;
  }

  function steer(s) {
    const P = s.player, t = now();
    if (t < ROBot.manualPauseUntil) {
      ROBot.moveStatus = `手動移動暫停 (${((ROBot.manualPauseUntil - t) / 1000).toFixed(1)}s)`;
      return;
    }

    const hpR = s.stats && s.stats.maxHp ? s.hp / s.stats.maxHp : 1;
    const low = hpR < cfg.lowHpRatio;
    const bossW = cfg.bossWeight * (low ? 2 : 1);
    const enemies = s.enemies.filter((e) => alive(e) && hyp(e.x - P.x, e.y - P.y) < cfg.scanRadius);
    // 怪潮（附近超過 600 隻）時走位每 100ms 重算一次（中間那拍沿用上一條路），腳本負擔再減半
    if (enemies.length > 600) { state.steerOdd = !state.steerOdd; if (state.steerOdd && s.movePath) return; }
    const hz = zoneShapes();
    const hereDanger = dangerAt(P.x, P.y, enemies, hz, bossW);

    let goal = null, goalKind = '';
    const bell = getActiveSafeBell(s);
    const bellInnerR = bell ? Math.max(20, bell.safeR - 14) : 0;
    const bellOpen = !!(bell && !bell.effect.sealed);
    const storyGoal = getStoryOrGateTarget(s);
    const target = chooseTarget(s, enemies, hz, bossW);

    // 0. 月夜貓安全鐘機制：未封印時優先躲進鐘內並駐守；封印中優先擊殺九尾狐
    if (bell) {
      const dBell = hyp(P.x - bell.x, P.y - bell.y);
      if (bellOpen) {
        if (dBell <= bellInnerR && hereDanger < 3.5) {
          s.movePath = null;
          ROBot.moveStatus = '躲進月夜貓鐘內 (安全)';
          state.info = ROBot.moveStatus;
          return;
        }
        goal = goalPoint(s, bell.x, bell.y);
        goalKind = '躲進月夜貓安全鐘';
      } else {
        const sealFox = (s.enemies || []).find((e) => alive(e) && e.def && e.def.id === 'cat_o_nine_tail');
        if (sealFox) {
          goal = goalPoint(s, sealFox.x, sealFox.y);
          goalKind = '擊殺九尾狐解除鐘封印';
        }
      }
    }

    // 1. 若在劇情機關充能圈內且安全，站定充能
    if (!goal && storyGoal && storyGoal.holdRadius > 0 && hyp(P.x - storyGoal.x, P.y - storyGoal.y) <= storyGoal.holdRadius && hereDanger < 1.2) {
      s.movePath = null;
      ROBot.moveStatus = storyGoal.kind;
      state.info = storyGoal.kind;
      return;
    }

    // 2. 優先順序：安全鐘 > 高價值掉落物(寶箱/裝備/肉) > 劇情目標 > 一般經驗石 > 風箏最近怪 > 遊走
    if (goal) {
      // already set by Moonlight Bell
    } else if (target && (pickupValue(target, s) >= 40 || !storyGoal)) {
      goal = goalPoint(s, target.x, target.y);
      goalKind = target.kind === 'chest' ? '拾取寶箱' : (target.kind === 'meat' ? '拾取補血肉' : '拾取掉落物');
    } else if (storyGoal) {
      goal = goalPoint(s, storyGoal.x, storyGoal.y);
      goalKind = storyGoal.kind;
    } else if (target) {
      goal = goalPoint(s, target.x, target.y);
      goalKind = '拾取經驗';
    } else if (enemies.length > 0 && !low) {
      let near = null, nearD = Infinity;
      for (const e of enemies) {
        const d = hyp(e.x - P.x, e.y - P.y) * (e.def && e.def.boss ? 2 : 1);
        if (d < nearD) { nearD = d; near = e; }
      }
      if (near) {
        const dx = P.x - near.x, dy = P.y - near.y, d = hyp(dx, dy) || 1;
        const kd = cfg.kiteDist || 62;
        if (d > kd + 15) {
          goal = goalPoint(s, near.x + (dx / d) * kd, near.y + (dy / d) * kd);
          goalKind = '風箏索敵';
        }
      }
    } else if (cfg.wander && enemies.length === 0) {
      if (!state.wanderPt || t > state.wanderUntil || hyp(state.wanderPt[0] - P.x, state.wanderPt[1] - P.y) < 40) {
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2, r = 250 + Math.random() * 450;
          const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r;
          if (inBounds(s, x, y) && (!s.walk || !s.walk.reachable || s.walk.reachable(x, y))) {
            state.wanderPt = [x, y];
            break;
          }
        }
        state.wanderUntil = t + 5000;
      }
      if (state.wanderPt) {
        goal = goalPoint(s, state.wanderPt[0], state.wanderPt[1]);
        goalKind = '巡邏尋怪';
      }
    }

    if (!goal && hereDanger < 0.3) {
      s.movePath = null;
      ROBot.moveStatus = `站定 (怪 ${enemies.length})`;
      state.info = ROBot.moveStatus;
      return;
    }

    if (!state.stuckRef || t - state.stuckRef.t > 1200) {
      if (state.stuckRef && hyp(P.x - state.stuckRef.x, P.y - state.stuckRef.y) < 12 && s.movePath) {
        state.stuckDir = DIRS[(Math.random() * DIRS.length) | 0];
        state.stuckUntil = t + 600;
        state.wanderPt = null;
        if (state.target) state.blacklist.set(state.target, t + 8000), (state.target = null);
      }
      state.stuckRef = { x: P.x, y: P.y, t };
    }

    let gx = 0, gy = 0;
    if (goal) {
      const d = hyp(goal[0] - P.x, goal[1] - P.y) || 1;
      gx = (goal[0] - P.x) / d;
      gy = (goal[1] - P.y) / d;
    }
    const gW = bellOpen ? cfg.goalWeight * 3.5 : cfg.goalWeight * (low ? 0.5 : 1);
    const L = cfg.lookahead;
    let best = null, bestScore = -Infinity, bestLen = L;
    const insideOpenBell = bellOpen && hyp(P.x - bell.x, P.y - bell.y) <= bellInnerR;

    for (const [dx, dy] of DIRS) {
      let len = L;
      if (!clearLine(s, P.x, P.y, P.x + dx * len, P.y + dy * len)) {
        len = L / 2;
        if (!clearLine(s, P.x, P.y, P.x + dx * len, P.y + dy * len)) continue;
      }
      const qx = P.x + dx * len, qy = P.y + dy * len;
      let score = -dangerAt(qx, qy, enemies, hz, bossW);
      if (insideOpenBell && hyp(qx - bell.x, qy - bell.y) > bellInnerR) score -= 500;
      const fx = P.x + dx * L * 2.2, fy = P.y + dy * L * 2.2;
      if (clearLine(s, qx, qy, fx, fy)) score -= 0.5 * dangerAt(fx, fy, enemies, hz, bossW);
      else score -= 2.5;
      score += gW * (dx * gx + dy * gy);
      score += cfg.inertia * (dx * state.lastDir[0] + dy * state.lastDir[1]);
      if (state.stuckDir && t < state.stuckUntil) score += 8 * (dx * state.stuckDir[0] + dy * state.stuckDir[1]);
      if (score > bestScore) { bestScore = score; best = [dx, dy]; bestLen = len; }
    }

    if (!best) {
      s.movePath = null;
      ROBot.moveStatus = '無路可走';
      state.info = ROBot.moveStatus;
      return;
    }

    let mx = P.x + best[0] * bestLen * 1.5, my = P.y + best[1] * bestLen * 1.5;
    if (bellOpen && hyp(bell.x - P.x, bell.y - P.y) < L * 1.5 && clearLine(s, P.x, P.y, bell.x, bell.y)) {
      mx = bell.x;
      my = bell.y;
    } else if (goal && target && hyp(target.x - P.x, target.y - P.y) < L && best[0] * gx + best[1] * gy > 0.7) {
      mx = target.x;
      my = target.y;
    }
    if (!clearLine(s, P.x, P.y, mx, my)) {
      mx = P.x + best[0] * bestLen;
      my = P.y + best[1] * bestLen;
    }
    s.movePath = [{ x: mx, y: my }];
    state.lastDir = best;
    ROBot.moveStatus = `${goalKind || '近身避險'} · 怪 ${enemies.length} · 危險 ${hereDanger.toFixed(1)}`;
    state.info = ROBot.moveStatus;
  }

  // =========================================================================
  // 6. 進階功能執行 (吸物 / 無敵 / 一般吸怪 / 強制吸怪 / 額外冷卻減免)
  // =========================================================================
  function runExperimentalFeatures(s) {
    if (!s) return;
    if (s.player && s.player.dead) { godRelease(); return; }   // 死了也要收回我們開的 god，否則復活時開關已關卻仍不死
    const P = s.player;

    // 3-2 無敵（舊線起只寫站方自己的 god 欄位）：站方 hurtPlayer() 第一行就是
    //   `if (this.player.dead || this.god || ...) return`，這個欄位站方自己的 debugStart() 也在用；
    //   在會重演的局（重演／組隊／無盡／PVP）自動停用並把 god 復原回 false。
    //   更早的寫法是再包一層 own-property hurtPlayer（站方 RO_FMS 的 mk/f1 查的就是那個）⇒ 後來拿掉。
    const risk = cfg.riskGuard ? riskScene(s) : '';
    ROBot.riskStatus = risk;
    if (cfg.expGod && !risk) {
      s.god = true;
      ROBot.godOnScene = s;
    } else {
      godRelease(s);   // 不再只認「同一個 scene 物件」，站方換了 scene 也要把舊的那個清掉
      if (cfg.expGod && risk) ROBot.godBlocked = `無敵已停用（${risk}）`;
      else ROBot.godBlocked = '';
    }
    // 倍率被風險防護擋掉時要講出來，否則使用者只會看到「倍率開了但傷害沒變」
    ROBot.dmgBlocked = (cfg.dmgMultEnabled && risk) ? `攻擊倍率已停用（${risk}）` : '';

    if (cfg.extraCdrEnabled && cfg.extraCdrPct > 0 && Array.isArray(s.weapons)) {
      const ratio = Math.max(0.05, 1 - Math.min(95, cfg.extraCdrPct) / 100);
      for (const w of s.weapons) {
        if (!w) continue;
        const roBasic = w.id === s.basicAttack || (typeof w.id === 'string' && w.id.startsWith('atk_'));
        if (roBasic && !cfg.extraCdrBasic) continue;
        if (w.casts !== w._roBotLastCasts) {
          w._roBotLastCasts = w.casts;
          if (typeof w.timer === 'number' && w.timer > 0.05) {
            const reduced = Math.max(0.05, w.timer * ratio);
            w.timer = reduced;
            if (typeof w.cdTotal === 'number') w.cdTotal = reduced;
          }
        }
      }
    }

    if (cfg.expVacuum && Array.isArray(s.pickups)) {
      const maxDist = cfg.vacuumMode === 'all' ? Infinity : (Number(cfg.vacuumDist) || 3000);
      const hpRatio = s.stats && s.stats.maxHp ? (s.hp / s.stats.maxHp) : 1;
      for (let i = 0; i < s.pickups.length; i++) {
        const p = s.pickups[i];
        if (!p || p.dead || p.magnet) continue;
        if (p.kind === 'chest' || p.kind === 'magnet') continue;
        if (p.kind === 'meat' && hpRatio >= 0.92) continue;
        if (hyp(P.x - p.x, P.y - p.y) <= maxDist) {
          p.magnet = true;
          p.vacuum = true;
        }
      }
    }

    const maxMobRange = cfg.mobRange === 'all' ? Infinity : 850;
    if (cfg.expMobCluster && Array.isArray(s.enemies) && s.state === 'playing') {
      const baseAngle = Math.atan2(P.facingY || 0, P.facingX || 1);
      const candidateAngles = [
        baseAngle, 0, Math.PI * 0.5, -Math.PI * 0.5, Math.PI,
        Math.PI * 0.25, -Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75
      ];
      const baseDist = Math.max(10, Number(cfg.mobClusterDist) || 30);
      let chosenDir = null;
      for (const ang of candidateAngles) {
        const cx = P.x + Math.cos(ang) * (baseDist + 20);
        const cy = P.y + Math.sin(ang) * (baseDist + 20);
        if (!s.walk || (s.walk.walkable(cx, cy) && (!s.walk.lineClear || s.walk.lineClear(P.x, P.y, cx, cy)))) {
          chosenDir = { dx: Math.cos(ang), dy: Math.sin(ang) };
          break;
        }
      }
      if (chosenDir) {
        let count = 0;
        for (let i = 0; i < s.enemies.length && count < 90; i++) {
          const e = s.enemies[i];
          if (!alive(e) || e.def?.boss) continue;
          const d = hyp(P.x - e.x, P.y - e.y);
          if (d > maxMobRange) continue;
          const effDist = baseDist + (e.def?.radius || 16);
          const tx = P.x + chosenDir.dx * effDist;
          const ty = P.y + chosenDir.dy * effDist;
          if (!s.walk || s.walk.walkable(tx, ty)) {
            e.x = tx;
            e.y = ty;
            e.kx = 0;
            e.ky = 0;
            count++;
          }
        }
      }
    } else if (cfg.expMobPull && Array.isArray(s.enemies) && s.state === 'playing') {
      const minKeepDist = Math.max(18, Number(cfg.mobClusterDist) || 30);
      let count = 0;
      for (let i = 0; i < s.enemies.length && count < 80; i++) {
        const e = s.enemies[i];
        if (!alive(e) || e.def?.boss) continue;
        const d = hyp(P.x - e.x, P.y - e.y);
        const stopDist = minKeepDist + (e.def?.radius || 16);
        if (d > maxMobRange || d <= stopDist) continue;
        const step = Math.min(d - stopDist, 14);
        const nx = e.x + ((P.x - e.x) / d) * step;
        const ny = e.y + ((P.y - e.y) / d) * step;
        if (s.walk && typeof s.walk.resolve === 'function') {
          const [rx, ry] = s.walk.resolve(e.x, e.y, nx, ny);
          e.x = rx;
          e.y = ry;
        } else {
          e.x = nx;
          e.y = ny;
        }
        count++;
      }
    }

    // 序號版：出征傷害減傷只在「執行中＋開著＋序號有效」時攔一次站方 hurtPlayer，停止、關掉、換場景或序號失效都還原
    ROBot.redStatus = syncRedHook(s);

    // 3-1 吸寶箱（站方磁吸旗標，金幣由站方 chestCost() 收）
    if (cfg.autoChestMagnet) {
      const cm = runChestMagnet(s);
      if (cm) {
        if (ROBot.chestScene !== s) { ROBot.chestScene = s; ROBot.chestPulledTotal = 0; ROBot.chestArmed = typeof WeakSet === 'function' ? new WeakSet() : null; }   // 新的一局：累計歸零
        // 「本局吸過幾顆」數的是顆數，不是 tick 數：舊線會對同一顆重複重按，沒記過的才算新的一顆
        if (ROBot.chestArmed) { for (const c of cm.touched) if (!ROBot.chestArmed.has(c)) { ROBot.chestArmed.add(c); ROBot.chestPulledTotal++; } }
        else ROBot.chestPulledTotal = (ROBot.chestPulledTotal || 0) + cm.arm;
        ROBot.chestStats = cm;
      }
    }

    // 3-5 / 3-6 站方官方開關
    applyOfficialSwitches();
  }

  // =========================================================================
  // 6.9 站方機制橋接（風險門 / 吸寶箱 / 站方官方開關）
  // =========================================================================


  // 站方會自己重演／重捲牌面的局 → 無敵與各項地端數值改寫一律停用，避免把可被驗證的差異送出去

  function riskScene(s) {
    if (!s) return '';
    if (s.deterministic || s.replayMoves || (Array.isArray(s.checks) && s.checks.length)) return '重演局';
    if (s.coop) return '組隊同步';
    if (s.endless) return '無盡／深淵';
    if (s.pvp || s.arena || s.battleground) return 'PVP';
    return '';
  }





  // 出征傷害減傷（舊線起改「開著才掛、關掉就還原」）：本線不寫站方 scene.stats。
  //   免費線早期那一條是每 tick 把百分比貼進站方自己的減傷欄位＝客戶端數值複寫，不在授權版販售範圍，
  //   所以插檔時整組退場（預設值／載入收斂／面板列／滑桿／監控／風險分級），改由下面這一層攔截。
  //   客戶端看到的開關與儲存欄位從基底起就是本線這一套（dmgRedEnabled／dmgRed），換基底不會讓舊設定失效。
  //   指紋代價寫清楚：站方 RO_FMS 的 f1 會看 String(hurtPlayer) 還是不是站方原本那個 ⇒ 這一層掛著時仍會被記；
  //   與基底那兩版的差別是「預設關閉時 game.hurtPlayer 一個字都沒動」，不再無條件包一層。
  //   站方契約留檔（main-BNOcv2PN.hz3513b907.js）：hurtPlayer @581347 內部 u = RO_SCAP().red(this, this.stats.damageReduction, ...)，
  //   RO_SCAP 常數 @2176281（站方原文是帶引號的 JSON 式鍵）："drK":40／"drMax":0.85／"buffMax":0.8／"pve":0.85／"pvp":0.7／"cap":150／"old":99，
  //   同一份常數在 soul chunk @3073725 還有第二份；站方自己把 PVE 夾在 85%、PVP 與公會戰 70%，這一層只在站方算之前先打折、不繞過上限。
  function dmgRedRatio() {
    const v = Number(cfg.dmgRed) || 0;
    if (!isFinite(v) || v <= 0) return 0;
    return Math.min(75, v) / 100;   // 面板 0~75%，與站方自身減傷各自獨立
  }
  // 只有「執行中＋開著＋不是會重演的局＋比例>0」才掛；其餘狀態（含按了停止）一律把這一層撤掉，讓 hurtPlayer 回到站方自己那個。
  //   與基底同樣把 cfg.enabled 列為前提：停止＝腳本不再動戰鬥結算，客戶端按停止後不會還在偷偷打折。
  function syncRedHook(s) {
    if (!s || typeof s.hurtPlayer !== 'function') { ROBot.redScene = null; return ''; }
    const own = Object.prototype.hasOwnProperty.call(s, 'hurtPlayer');
    const mine = own && String(s.hurtPlayer).indexOf('ROBotRedHurt') >= 0;   // 站方自己如果也掛 own，字樣不會對上
    const risk = cfg.riskGuard ? riskScene(s) : '';
    const ratio = dmgRedRatio();
    if (!cfg.enabled || !licSealed() || !cfg.dmgRedEnabled || risk || ratio <= 0) {
      if (mine) delete s.hurtPlayer;
      ROBot.redScene = null;
      ROBot.redOrigin = null;
      ROBot.redRatio = 0;
      return cfg.dmgRedEnabled && risk ? `出征減傷已停用（${risk}）` : '';
    }
    const origin = mine ? (ROBot.redOrigin || Object.getPrototypeOf(s).hurtPlayer) : s.hurtPlayer;
    if (typeof origin !== 'function') return '出征減傷找不到站方原本的受傷入口（這版站方改了寫法，先不代扣）';
    if (mine && ROBot.redScene === s && ROBot.redRatio === ratio) return `出征減傷：每一擊受擊 ×${(1 - ratio).toFixed(2)}`;
    const hook = function ROBotRedHurt(dmg, src, bypass) {   // 形參照站方原樣；真正的參數用 arguments 轉送，站方增減都不影響
      const raw = Number(dmg);
      const args = Array.prototype.slice.call(arguments);
      args[0] = isFinite(raw) && raw > 0 ? Math.max(1, Math.round(raw * (1 - ratio))) : dmg;
      return origin.apply(this, args);
    };
    try {
      Object.defineProperty(s, 'hurtPlayer', { value: hook, writable: true, configurable: true });
    } catch (e) {
      return '出征減傷掛不上去（站方這版把 hurtPlayer 鎖住了）';
    }
    ROBot.redOrigin = origin;
    ROBot.redRatio = ratio;
    ROBot.redScene = s;
    return `出征減傷：每一擊受擊 ×${(1 - ratio).toFixed(2)}`;
  }
  // 按了停止就當場撤掉這一層：runExperimentalFeatures 在停止態根本不會再跑（tick 那層 if 也進不去），
  //   只靠 syncRedHook 自己的 OFF 分支還原，等於「停止後還在打折」，與面板寫的「已停止」互相矛盾。
  //   只刪自己掛的那一層（字樣對得上才動手），站方原本那個 hurtPlayer 一個字都不會變。
  function releaseRedHook() {
    const s = ROBot.redScene;
    if (s && Object.prototype.hasOwnProperty.call(s, 'hurtPlayer') && String(s.hurtPlayer).indexOf('ROBotRedHurt') >= 0) delete s.hurtPlayer;
    ROBot.redScene = null;
    ROBot.redOrigin = null;
    ROBot.redRatio = 0;
    ROBot.redStatus = '';
  }

  // 3-1 吸寶箱：只打站方自己的旗標 hzPull，其餘全部交給站方跑（不改座標、不寫存檔、不碰金幣）。
  // 站方契約（main-BNOcv2PN.hz3513b907.js 逐字覆核）：
  //   @1354909 globalThis.HZMAG={SPEED:1000,STOP:30,OPEN:90,RETRY:2.5}：reach() 只在 c.hzPull===1 那段把箱子以
  //     1000px/s 往 (p.x, p.y−20) 拖，拖到 30px 就改 c.hzPull=2 —— 之後 reach 只回傳距離判斷、不再移動。
  //     全站 hzPull 只有 0→1（vacuum／我們）與 1→2（抵達）兩種寫入，沒有任何復位路徑。
  //   @504592 updatePickups：(o.hzPull ? HZMAG.reach(o,t,e) : l<1156) && state==="playing" && tryOpenChest(o)
  //   @431979 tryOpenChest：lootUntil>=0 直接 return；RO_SAVEUP.onCh → stash()；zeny<chestCost() → 每 2.5 秒提示一次後 return。
  // ⇒ 舊線只在 hzPull===0 時打一次，箱子被拉到腳邊掛成 2 之後就永久停住：玩家一走開它跟不過來，
  //   這正是「在範圍不是都會一直吸著嗎？走過去也不吸」。舊線改成只要箱子又離開站方自己的可開距離
  //   （HZMAG.OPEN，讀站方的常數不寫死）就重新按一次 hzPull=1，站方會再拉一趟；金幣不夠的先不拖
  //   （拖到腳邊也只能讓站方每 2.5 秒噴一次提示），等錢夠了下一輪自然吸。
  function siteChestSavePref() {
    // 站方「保存寶箱」偏好：RO_SAVEUP.sync() 每 500ms 無條件把 prefCh() 寫回 #sv-check-ch.checked
    //   （sync 末段 @1364652、setInterval @1366716），讀那顆 checkbox 就是讀站方的值；
    //   腳本連站方的儲存鍵都不碰（守舊線那條「不寫站方設定」的紅線）。
    const el = document.getElementById('sv-check-ch');
    return !!(el && el.checked);
  }

  function runChestMagnet(s) {
    if (!cfg.autoChestMagnet || s.state !== 'playing' || !Array.isArray(s.pickups) || !s.player) return null;
    const P = s.player;
    if (P.dead) return null;
    const maxDist = cfg.chestMagnetMode === 'all' ? Infinity : Math.min(3000, Math.max(300, Number(cfg.chestMagnetDist) || 2000));
    const HZ = globalThis.HZMAG;                     // 站方把 HZMAG 掛在 globalThis，門檻直接讀站方的值
    const OPEN = Math.max(1, Number(HZ && HZ.OPEN) || 90);
    const STOP = Math.max(1, Number(HZ && HZ.STOP) || 30);
    const SPEED = Math.max(100, Number(HZ && HZ.SPEED) || 1000);
    const cost = typeof s.chestCost === 'function' ? (Number(s.chestCost()) || 0) : 0;
    const zeny = Math.max(0, Number(s.zeny) || 0);
    const broke = cost > 0 && zeny < cost;           // 站方先查金幣再擲免費骰 ⇒ 錢不夠就是開不了
    const loot = Number(s.lootUntil) >= 0;           // 首領結算／戰利品視窗（站方構造函數 init -1，@413288）
    let arm = 0, rearm = 0, hold = 0, far = 0, wait = 0, dmin = 0;
    const touched = [];
    for (const c of s.pickups) {
      if (!c || c.dead || c.kind !== 'chest') continue;
      const d = hyp(P.x - c.x, (P.y - 20) - c.y);    // 站方 reach 的距離定義（y 先減 20），跟著它才算對
      if (c.hzPull === 1) { if (!dmin || d < dmin) dmin = d; continue; }   // 站方正在拖（1000px/s）：不打斷
      if (c.hzPull === 2) {
        if (d <= OPEN) { hold++; continue; }        // 還在站方可開距離內：照原本交給站方開
        if (d > maxDist) { far++; continue; }        // 重按也照使用者的距離上限，不因為它以前被吸過就放寬
        if (broke) { wait++; continue; }
        c.hzPull = 1; rearm++; touched.push(c);     // 站方已停手、箱子又離開了 → 重新按一次，它會再拉一趟
        if (!dmin || d < dmin) dmin = d;
        continue;
      }
      if (d > maxDist) { far++; continue; }
      if (broke) { wait++; continue; }
      c.hzPull = 1; arm++; touched.push(c);
      if (!dmin || d < dmin) dmin = d;
    }
    return { arm, rearm, hold, far, wait, touched, cost, zeny, loot, saveChest: siteChestSavePref(),
      dmin, eta: dmin > STOP ? (dmin - STOP) / SPEED : 0, near: arm + rearm + hold };
  }

  // 3-5 / 3-6 站方官方開關：用站方自己的控件或站方自己的偏好鍵，不直接改記憶體、不另造一套跳動畫邏輯。
  //   · 快速選牌（站方原文「快速」）：本站真的有 RO_FP。實據：main@1985226 定義 `var RO_FP={fastNow,kr,lock,ms,take,snap,load,on}`、
  //     @1999117 的 config 帶 `"LS":"ro-jerry.fastPick","FAST_LOCK":150,"AUTO_SPECIAL":true`、
  //     牌面 bar 是 #fp-bar／#fp-fast（@1993859）、暫停選單是 #fp-pause／#fp-check（@1994583）、
  //     牌面 CSS 規則 `#picker.fp-fast{animation:none!important;transition:none!important}`（@1998260）。
  //     效果：鎖 = min(380+120n, 150)（@235029 站方原式 RO_FP.lock(380+t*120)）、退場 820ms → 0（@236533 RO_FP.ms(820)）。
  //     ⇒ V0.14.1 快照那版把「快速選牌」與「翻牌特效關閉」當兩顆開關；在傑瑞版那是同一顆，所以面板只留一顆。
  //   · 精簡掉落顯示 = [data-check="jerryCompactLoot"]（設定面板，Sn() 產生）或 #lu-p-compact（暫停選單），
  //     站方原文：「遠征中撿到卡片、裝備時不跳出展示畫面，只在畫面右側顯示文字」——就是 3-5 要的效果。
  //     展示畫面已經跳出時，用站方自己的「領取」鈕 #drop-reveal .dr-get 收掉（RO_BGRUN 也是點這個）。
  // ── 站方 RO_FP 偏好鍵的橋接 ──
  // RO_FP 是 main 那個 ES module 裡的 `var`（index.html 用 <script type="module"> 載入），
  // 不是 globalThis ⇒ 拿不到物件，所以讀寫只認站方自己那個 localStorage 鍵，與站方 checkbox 完全等價
  // （站方每次開牌都在 kr() 重新 get()，所以不必等它重繪）。
  function siteFastPref() {
    try { return localStorage.getItem(SITE_FAST_KEY) === '1'; } catch (_) { return false; }
  }
  // 影子 DOM 是 open mode（buildUI 用 attachShadow({mode:'open'})），所以外部可以直接把控件刷成 cfg 真相
  function setPanelCheck(key, on) {
    const sr = ROBot.uiHost && ROBot.uiHost.shadowRoot;
    const el = sr && sr.querySelector('input[data-k="' + key + '"]');
    if (el && el.checked !== !!on) el.checked = !!on;
  }
  // 站方「這一局隨機自動選」：g.roAuto 由站方自己 arm()（main@1989469），開了就不吃腳本的評分，
  // 而且同一局不能反悔（站方註解：馬上存一次對局快照，不能靠重新整理反悔）。所以只做「看得見的提醒」。
  function siteAutoPickActive() {
    const s = ROBot.scene;
    return (s && s.roAuto)
      ? '站方自動選牌：本局由站方隨機選（腳本的評分策略這一局不介入）'
      : '';
  }

  // 站方 RO_SAVEUP（「保存升級選卡／保存寶箱」）的可行局：照站方原式 S.ok（hz3513b907 main@1356246）
  //   ok = g.script.bosses 有東西 && !g.isStory && !g.endless —— 故事、無盡、PVP／公會戰（沒有首領表）都不保存。
  // 站方把整套模組包在 `type="module"` 裡，window.RO_SAVEUP 拿不到（實測 globalThis.RO_SAVEUP 0 處），
  // 所以只能用站方留在 DOM 上的控件：#sv-check（暫停選單那顆 checkbox）、#sv-bar .sv-keep（繼續保存）、#sv-open（開啟）。
  function siteSaveUpOk(s) {
    return !!(s && s.script && Array.isArray(s.script.bosses) && s.script.bosses.length && !s.isStory && !s.endless);
  }
  // 把站方那顆「保存升級選卡」壓成想要的狀態：click 走站方自己的 change（站方寫自己的設定、站方自己 sync HUD 與 toast），
  // 腳本不碰站方 localStorage。回傳是否真的到位。
  function driveSiteSaveLv(on) {
    const el = document.getElementById('sv-check');
    if (!el || el.disabled) return false;
    if (el.checked !== !!on) el.click();
    return el.checked === !!on;
  }
  function pickLimitN() {
    return Math.max(0, Math.min(99, Math.round(Number(cfg.pickLimit) || 0)));
  }
  // 舊線升級翻牌上限：達上限後請站方自己把升級牌存著，戰鬥才不會一直被選卡畫面打斷。
  //   計數是腳本自己按過的張數（站方只有 pendingLevelUps／roLvSaved 這兩個「還有多少張」，沒有「翻了幾牌」），
  //   所以上限調回 0（不設限）時要記得把我們代按的開關還原；玩家原本就開著的一律不動。
  function applyPickLimit(s) {
    const n = pickLimitN();
    if (!n) { state.pickLimitNote = ''; return false; }
    if ((state.runPickCount || 0) < n) { state.pickLimitNote = ''; return false; }
    const el = document.getElementById('sv-check');
    if (!el || el.disabled) { state.pickLimitNote = '站方保存開關還沒出現（重新整理頁面後會有）'; return true; }
    if (!siteSaveUpOk(s)) { state.pickLimitNote = '這一局站方不保存（故事／無盡／PVP）'; return true; }
    if (!el.checked) {
      if (!driveSiteSaveLv(true)) { state.pickLimitNote = '站方開關按不下去'; return true; }
      state.pickLimitArmed = true;   // 只有「我們從沒開壓成開」才算代按，還原時才不會關掉玩家自己開的
    }
    state.pickLimitNote = state.pickLimitArmed ? '已代按站方「保存升級選卡」（調回不設限會自動還原）' : '站方本來就在保存升級選卡';
    return true;
  }
  // 面板把上限調回「不設限」時還原：只有我們自己按開的才關回去。
  function releasePickLimitArm() {
    if (!state.pickLimitArmed) return;
    driveSiteSaveLv(false);
    state.pickLimitArmed = false;
    state.pickLimitNote = '';
  }

  // 3-3 隱藏選卡用的單一規則：把 #picker 壓到看不見（站方的解鎖計時與 click 照跑）。
  // 傑瑞版的遮罩用 display:none，不是 HANS 那套 visibility:hidden。本輪實測（站方 main.css + 真實牌面 DOM，
  // 重現站方 rAF v() 每幀 i.map(getBoundingClientRect)；CSS 逐字取自本檔，見 tests/probe-hidepick-real.cjs）：
  //   · 不壓        = 41～45 FPS、每幀 1.40～1.44ms 花在強制同步排版上，1/3 的幀超過 33ms
  //   · visibility = 60 FPS、0.06～0.11ms —— 子樹仍然在排版流水線裡：站方 .pk-slot 掛的是
  //                  animation:pk-float 3.4s … infinite（永久動畫），.pk-inner 又掛 zoom:var(--ui)，
  //                  rect 讀取要連 zoom 縮放一起解
  //   · display    = 60 FPS、0.00～0.01ms —— 子樹整個不入排版／繪製／合成，粒子與 aura 一起消失
  // 同一份實測也確認：掛遮罩時 #picker 的 computed display 真的是 none，而掛在 .pk-card 上的 onclick 照樣收得到
  // element.click()（rect 寬 0、事件照樣派發），把遮罩拿掉後排版立刻回來 → 自動選牌不會失效，也不留永久損壞。
  // 站方 RO_FP.fastNow 也能省掉每幀排版（#picker.fp-fast＝animation:none），但那是「快速」偏好開啟時的副作用；
  // 這是「完全無縫」的第一半，第二半是下面的節流（PICK_THROTTLE）——點下去算不算仍由站方那道鎖決定。
  function ensureHideStyle() {
    if (document.getElementById('ro-jerry-hide')) return;
    const st = document.createElement('style');
    st.id = 'ro-jerry-hide';
    st.textContent = '#picker.ro-hide{pointer-events:none!important;display:none!important}';
    (document.head || document.documentElement).appendChild(st);
  }

  // ───── 舊線零延遲選卡 ─────
  // 站方選卡停頓有兩段：開卡鎖（y=()=>!p&&performance.now()-u>RO_FP.lock(380+t*120)，main@235029）
  // 與收牌動畫（setTimeout(…, RO_FP.ms(820)) 之後才 onPick 讓遊戲繼續，main@236533）。
  // ① 站方自己的「快速」選牌把兩段都縮掉（鎖 150ms、收牌 0ms）——這是站方原生功能，最安全，隱藏選卡時自動打開；
  // ② 剩下的 150ms 開卡鎖用 lockFreeClick 跳過：只在那一次同步的 click() 期間讓 performance.now() 回報晚 5 秒，
  //    click 一回來立刻 delete 掉還原成原生，不留任何永久改動。
  function ensureSiteFast(on) {
    try {
      const cur = localStorage.getItem(SITE_FAST_KEY);
      if (on) {
        if (cur !== '1') { localStorage.setItem(SITE_FAST_KEY, '1'); cfg.siteFastByUs = true; saveCfg(); }
      } else if (cfg.siteFastByUs) {
        localStorage.setItem(SITE_FAST_KEY, '0');
        cfg.siteFastByUs = false; saveCfg();
      }
    } catch (_) {}
  }

  function pickTimingMark(kind) {
    try {
      const tn = performance.now();
      const T = ROBot.pkT || (ROBot.pkT = {});
      if (kind === 'open') { if (!T.open || T.resume) ROBot.pkT = { open: tn }; return; }
      if (!T.open) return;
      if (kind === 'click' && !T.click) T.click = tn;
      else if (kind === 'closing' && !T.closing) T.closing = tn;
      else if (kind === 'hidden' && !T.hidden) T.hidden = tn;
      else if (kind === 'resume' && !T.resume && T.click) T.resume = tn;
      if (T.resume && (T.hidden || tn - T.click > 3000)) {
        const f = (a, b) => (a && b ? Math.round(b - a) : '?');
        ROBot.pickTiming = '開卡→點 ' + f(T.open, T.click) + ' · 收牌 ' + f(T.closing, T.hidden)
          + ' · 共凍 ' + f(T.open, T.resume) + ' ms'
          + (siteFastPref() ? '（站方快速：開）' : '（站方快速：關）') + (T.lockFree ? '（已跳過開卡鎖）' : '');
        try {
          if (cfg.timingHud) {
            let el = document.getElementById('ro-jerry-timing-hud');
            if (!el) {
              el = document.createElement('div');
              el.id = 'ro-jerry-timing-hud';
              el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;background:rgba(0,0,0,.75);color:#9f9;font:12px/1.4 monospace;padding:4px 8px;border-radius:4px;pointer-events:none;max-width:70vw;white-space:pre-wrap';
              (document.body || document.documentElement).appendChild(el);
            }
            el.textContent = '[1.4.3] ' + ROBot.pickTiming;
            el.style.display = 'block';
            clearTimeout(state.timingHudT);
            state.timingHudT = setTimeout(() => { try { el.style.display = 'none'; } catch (_) {} }, 10000);
          }
        } catch (_) {}
        ROBot.pkT = null;
      }
    } catch (_) {}
  }

  function lockFreeClick(el) {
    let shadowed = false;
    try {
      const origNow = Performance.prototype.now;
      performance.now = function () { return origNow.call(performance) + 5000; };
      shadowed = true;
    } catch (_) {}
    try { el.click(); }
    finally { if (shadowed) { try { delete performance.now; } catch (_) {} } }
  }
  function pickClick(el) {
    if (!el) return;
    pickTimingMark('click');
    try {
      if (el.classList && el.classList.contains('pk-card')) {
        state.cardPickedAt = now();
        const cg = PICK_THROTTLE.confirmGap;
        if (isFinite(cg)) {
          setTimeout(() => {
            try {
              const sc = ROBot.scene;
              const pk2 = document.getElementById('picker');
              if (licSealed() && cfg.enabled && sc && sc.player && pk2 && pk2.querySelector('.pk-slot.asking [data-yes]')) handlePicker(sc);
            } catch (_) {}
          }, cg + 5);
        }
      }
    } catch (_) {}
    if (cfg.hidePick && cfg.fastLock && !state.fastLockFail && state.pickerSeen && el.closest && el.closest('#picker')) {
      const pk = document.getElementById('picker');
      const n = pk ? pk.querySelectorAll('.pk-card').length : 3;
      if (now() - state.pickerSeen < siteFlipLock(n, ROBot.scene)) {
        state.earlyClickAt = performance.now();
        if (ROBot.pkT) ROBot.pkT.lockFree = true;
        lockFreeClick(el);
        return;
      }
    }
    el.click();
  }

  // 站方開卡鎖：本站 build（hzd79845bb 測、hz3513b907 覆核）的原式就在 bundle 裡——
  //   `const y=()=>!p&&performance.now()-u>RO_FP.lock(380+t*120)`（main@235029），
  //   而 `RO_FP.lock = v => (fastNow ? Math.min(v, 150) : v)`（main@1987350，FAST_LOCK=150 寫在 @1999117），
  //   `fastNow` 還疊了「偏好為真 且 不是無盡塔／locked」（main@1987350 的 fast()、@1987620 的 kr()）。
  //   所以這裡不探測、也不寫死半秒：直接把站方那條式子連同它自己的 clamp 一起算出來。
  function siteFlipLock(cards, s) {
    const base = 380 + Math.max(1, cards) * 120;
    const blockedBySite = !!(s && (s.endless || s.locked));
    return siteFastPref() && !blockedBySite ? Math.min(base, 150) : base;
  }

  // 無縫的另一半：節流必須貼著站方自己的鎖走。三個值是這條線在牌面上量出來的實數，
  // 不因站方鎖變短而憑空縮小（站方鎖一過就允許下一次嘗試，330ms 的重試間隔本來也沒被鎖卡住）。
  // 序號版：三顆節流數值只在驗簽成功時由 licSealApply() 發進 ROBot.seal；未解開時 licThrottle() 回 Infinity，
  // 因此「還在節流」恆真，一次都不按（fail-closed）。
  const PICK_THROTTLE = { get retryGap() { return licThrottle().retryGap }, get confirmGap() { return licThrottle().confirmGap }, get bankGap() { return licThrottle().bankGap } };

  // 3-3 隱藏選卡的「無縫」關鍵：#picker 是常駐節點（index.html 就寫死 class="hidden"），
  // 站方 kr() 先填好 #pk-cards 再 classList.remove("hidden","closing")。50ms 輪詢一定晚 1–2 幀，
  // 所以卡會先閃出來；改用 MutationObserver：站方拿掉 hidden 的同一個微任務佇列就把 ro-hide 加上，
  // 第一個 paint 就看不到。關閉也一樣：站方 q() 要先跑 closing／pk-out（820ms）才加回 hidden，
  // 舊線那一版是「點完就放開」→ 整段退場被看見，這就是不連貫的第二個來源；現在壓到 hidden 回來才放。
  const pkMask = { el: null, obs: null };
  function pickerShouldHide() {
    // 只在「我們會自動選」時壓牌面：F8 停止、或這類牌面本來就不代按（例如劇情選裝 locked），都要讓玩家看得見
    return !!(licSealed() && cfg.enabled && cfg.hidePick && (cfg.autoPick || cfg.autoChestAndDrops || cfg.autoStory));
  }
  function armPickerMask() {
    const pk = document.getElementById('picker');
    if (!pk) return false;
    if (pkMask.el === pk) return true;
    pkMask.el = pk;
    state.pickerMaskArmed = true;
    try {
      pkMask.obs = new MutationObserver((recs) => {
        // 同一批裡站方已經收牌又開了下一張（連續升級／連開寶箱）⇒ 當成新的一輪
        const reopened = !pk.classList.contains('hidden') && !pk.classList.contains('closing')
          && (recs || []).some((r) => /(^|\s)(hidden|closing)(\s|$)/.test(r.oldValue || ''));
        if (reopened) { ROBot.pkT = null; state.pickerMaskArmed = true; pk.classList.remove('ro-hide'); }
        if (pk.classList.contains('hidden')) pickTimingMark('hidden');
        else if (pk.classList.contains('closing')) { pickTimingMark('closing'); state.earlyClickAt = 0; state.fastLockFailN = 0; }
        else pickTimingMark('open');
        if (pk.classList.contains('hidden')) {
          // 站方真正收起來了（q() 跑完 closing 才會加回來）→ 這時候才放掉遮罩
          if (pk.classList.contains('ro-hide')) pk.classList.remove('ro-hide');
          state.pickerHiding = false;
          state.pickerMaskArmed = true;
          return;
        }
        if (!state.pickerMaskArmed || pk.classList.contains('ro-hide') || !pickerShouldHide()) return;
        ensureHideStyle();
        pk.classList.add('ro-hide');
        state.pickerSeen = now();      // 進場時刻以站方拿掉 hidden 這一刻為準（比輪詢準）
        state.pickerHiding = true;
        state.pickerMaskArmed = false;
        // 牌面一開就排一次選卡（跳過開卡鎖時 0ms；否則等站方鎖剛好結束），不等下一個 50ms 輪詢
        try {
          const n = pk.querySelectorAll('.pk-card').length || 3;
          const early = cfg.fastLock && !state.fastLockFail;
          setTimeout(() => {
            try {
              const sc = ROBot.scene;
              if (licSealed() && cfg.enabled && sc && sc.player) handlePicker(sc);
            } catch (_) {}
          }, early ? 0 : siteFlipLock(n, ROBot.scene) + 17);
        } catch (_) {}
      });
      pkMask.obs.observe(pk, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    } catch (_) { pkMask.el = null; return false; }
    // 腳本啟動／重新掛上時牌面已經開著 → 立刻壓住
    try {
      if (!pk.classList.contains('hidden') && !pk.classList.contains('closing') && !pk.classList.contains('ro-hide') && pickerShouldHide()) {
        ensureHideStyle();
        pk.classList.add('ro-hide');
        state.pickerSeen = state.pickerSeen || now();
        state.pickerHiding = true;
        state.pickerMaskArmed = false;
      }
    } catch (_) {}
    return true;
  }


  // 遮罩是 <code>display:none</code>，卡看不見就點不下去，所以「不該遮」的當下要自己退，
  //   不能等 handlePicker 那行 toggle——它只在「啟動＋局內＋抓得到卡」時才跑得到，F8 停止或關掉開關的
  //   那一刻正開著牌面，就會留在整層不見的狀態。
  function releasePickerMask() {
    const pk = pkMask.el || document.getElementById('picker');
    if (!pk || !pk.classList.contains('ro-hide') || pickerShouldHide()) return;
    pk.classList.remove('ro-hide');
    state.pickerHiding = false;
  }

  // 3-5：站方展示畫面已經跳出時，照站方自己的按鈕收掉（RO_BGRUN.pick 點的就是同一顆 .dr-get）
  function closeDropReveal() {
    const d = document.getElementById('drop-reveal');
    if (!d || d.classList.contains('hidden')) return false;
    const b = d.querySelector('.dr-get');
    if (!b) return false;
    b.click();
    return true;
  }

  // 站方那兩顆重複開關交還給站方之後，這裡只剩一件事要處理——站方的掉落展示畫面（#drop-reveal）
  //   會把遊戲停在 state==='reveal'（main@97191 把它列在會暫停的視窗清單裡），不收掉就是整場卡住。
  //   判準直接採站方自己那條（RO_BGRUN.pick，main@2013526）：自動功能跑著、不是組隊局、畫面真的跳出來，才按站方的「領取」鈕。
  //   玩家若開著站方「精簡掉落顯示」，這個畫面不會出現，這裡也就一次都不碰；腳本不再替玩家改站方設定。
  function applyOfficialSwitches() {
    if (now() - (state.officialFxAt || 0) < 1200) return;
    state.officialFxAt = now();
    const msgs = [];
    const s = ROBot.scene;
    if (cfg.enabled && !(s && s.coop) && closeDropReveal()) msgs.push('展示畫面：已按站方領取');
    if (cfg.enabled) {
      ['sv-check', 'sv-check-ch'].forEach((id) => {
        const el = document.getElementById(id);
        if (el && !el.disabled && el.checked) {
          el.click();
          msgs.push(id === 'sv-check' ? '站方「保存升級選卡」已關（不保存、一律開啟）' : '站方「保存寶箱」已關（不保存、一律開啟）');
        }
      });
    }
    ROBot.fxStatus = msgs.join(' · ');
  }


  // 大廳其他玩家與寵物（傑瑞版重寫：本站**真的有**站方「主城精簡模式」（設定鍵 jerryPlazaLite，
  // 所以 HANS 線「把 roW 設 0 交給站方不畫」的做法在這裡永遠失效，1.0.x 才會退回 400ms 輪詢 visible，
  // 看起來就是使用者嫌的「一下出現一下消失」。站方本版的結構（逐條查證）：
  //   class _x（main@627285）：`async loadLook(){ if (this.gone) return; ...; this.layer.addChild(o.view) }`，
  //     `setPet(e){ ...; this.layer.addChild(this.pet.view) }` 是**同步**的，`update()` 從不碰 .visible；
  //   Lobby.render()（main@707500）每幀做 `l.label.hidden = !l.player`（模型還在 → 名牌一定在，所以名牌要自己蓋 CSS），
  //     且只有攤位玩家會被站方自己關 visible（RO_VD_HIDE，main@707957／@832079，站方另有「隱藏攤位」按鈕）；
  //   點擊人物走 pickPlayer→playerAt（main@689608）：只看 `o.player` 是否存在＋world3d.project 的座標，
  //     跟 view.visible 跟 DOM 名牌都無關 → 所以**保留模型、只關 visible**：交易／邀團／公會選單照樣點得下去
  //     （若學站方 RO_PLITE 那樣把 player 設成 null，名牌會自動消失但人就點不到了）。
  //   零延遲靠三層：① 包 setPet（同步）→ 寵物建好同一 tick 就 invisible；
  //     ② 包 loadLook，在它那條 Promise 的微任務續體（比任何一次 rAF 都早）補一次 visible=false
  //        → 新進的玩家一幀都不會露出（站方的 addChild 與 loadLook 回傳在同一個微任務裡）；
  //     ③ 包 Lobby.render，在站方自己那一輪之後（它會把攤位玩家 visible 蓋回 true）同幀再蓋回，
  //        這樣就不會跟站方互相拉扯出閃現。
  const plHook = { on: false, dirty: false, protos: new WeakSet(), hooked: 0, bound: null, origRender: null, mapHooked: null };   // V0.17.0.8：protos＝包過哪些類別、hooked＝包過幾個（舊版只有一個名額）

  function setActorHidden(o, hide) {
    try {
      const lb = ROBot.lobby;
      if (hide && lb && (o === lb.player || (o && o.player && o.player === lb.player))) return;   // V0.17.0.10：自己的角色一律不遮
      if (o && o.player && o.player.view) o.player.view.visible = !hide;
      if (o && o.pet && o.pet.view) o.pet.view.visible = !hide;
    } catch (_) {}
  }

  // V0.17.0.8：舊版只包「學到的第一個」類別，還要求 loadLook 與 setPet 兩個方法都在 ⇒
  //   寵物款、或只有其中一個方法的款根本 hook 不到，只能等 120ms 輪詢 ⇒ 使用者看到的「一進場先露一下」。
  //   這一版改成三件事：① 每個類別各包一次（WeakSet 記，包過就跳過）② 有哪個方法就包哪個
  //   ③ 每隻人物自己的 layer.addChild 也包一層：loadLook 是 await 站方資源之後才 addChild，
  //      模型加進場景的同一 tick 就收 visible（比任何一幀都早），不管類別認不認得。
  function hookActorLayer(v) {
    const lay = v && v.layer;
    if (!lay || typeof lay.addChild !== 'function' || lay.__roHideAdd) return;
    try {
      const origAdd = lay.addChild;
      lay.addChild = function (ch) {
        const r = origAdd.apply(this, arguments);
        try {
          // V0.17.0.10：站方把自己角色的模型也加進同一個 entityLayer（換角色會重建整個大廳）⇒
          //   共用層不能無差別遮，否則換過去的那隻新角色會看不到自己（使用者回報的『本體被藏』）。
          const lb = ROBot.lobby, pl = lb && lb.player;
          const isSelf = !!pl && (ch === pl || ch === pl.view || (pl.pet && (ch === pl.pet || ch === pl.pet.view)));
          if (plHook.on && !isSelf && ch && typeof ch === 'object' && 'visible' in ch) ch.visible = false;
        } catch (_) {}
        return r;
      };
      lay.__roHideAdd = true;
    } catch (_) {}
  }
  function hookActorProto(v) {
    if (!v) return;
    hookActorLayer(v);
    const proto = Object.getPrototypeOf(v);
    if (!proto || plHook.protos.has(proto)) return;
    try {
      if (typeof proto.loadLook === 'function' && !proto.loadLook.__roHide) {
        const origLook = proto.loadLook;
        proto.loadLook = function () {
          const p = origLook.apply(this, arguments), self = this;
          const kill = () => { try { if (plHook.on) setActorHidden(self, true); } catch (_) {} };
          kill();
          return Promise.resolve(p).then((v2) => { kill(); return v2; }, (e) => { kill(); throw e; });
        };
        proto.loadLook.__roHide = true;
      }
      if (typeof proto.setPet === 'function' && !proto.setPet.__roHide) {
        const origPet = proto.setPet;
        proto.setPet = function () {
          const r = origPet.apply(this, arguments);
          try { if (plHook.on) setActorHidden(this, true); } catch (_) {}
          return r;
        };
        proto.setPet.__roHide = true;
      }
      plHook.protos.add(proto);
      plHook.hooked++;
    } catch (_) {}
  }
  function ensurePlHook() {
    const lobby = ROBot.lobby;
    if (!lobby) return false;
    const map = lobby.others;
    // ① 已經有人在場：直接學類別
    if (map && typeof map.values === 'function') {
      try { for (const v of map.values()) hookActorProto(v); } catch (_) {}
    }
    // ② 還沒有任何人：包住 others.set，人一進場那一刻就學類別＋當場關 visible
    //    （以前要等 400ms 輪詢看到第一個人才裝 ①，進大廳那批人就是「秒出現秒消失」）
    if (map && plHook.mapHooked !== map && typeof map.set === 'function') {
      try {
        const origSet = map.set;
        map.set = function (k, v) {
          const r = origSet.apply(this, arguments);
          try { if (v) { hookActorProto(v); if (plHook.on) setActorHidden(v, true); } } catch (_) {}
          return r;
        };
        plHook.mapHooked = map;
      } catch (_) { plHook.mapHooked = null; }
    }
    // ③ 站方每幀 Lobby.render 之後同幀再蓋回（站方會把攤位玩家 visible 蓋回 true）
    if (plHook.bound !== lobby && typeof lobby.render === 'function') {
      try {
        plHook.origRender = lobby.render;
        lobby.render = function () {
          const r = plHook.origRender.apply(this, arguments);
          try {
            const m = this.others;
            if (m && typeof m.forEach === 'function') {
              if (plHook.on) m.forEach((o) => setActorHidden(o, true));
              else if (plHook.dirty) { m.forEach((o) => setActorHidden(o, false)); plHook.dirty = false; }
            }
          } catch (_) {}
          return r;
        };
        plHook.bound = lobby;
      } catch (_) { plHook.bound = null; plHook.origRender = null; }
    }
    return !!(plHook.hooked || plHook.bound || plHook.mapHooked);
  }

  function applyLobbyHide() {
    // 不再要求 body 已經是 in-lobby：站方先建人物、後換 body class，要求它就等於進場那批人一定先露出來
    const wanted = licAllowed() && cfg.lobbyHide === 'all';
    const wasOn = plHook.on;
    plHook.on = wanted;
    if (wasOn && !wanted) plHook.dirty = true;   // 關掉時讓 render 再補一輪還原，抓那些在隱藏期間新建的模型
    const hooked = ensurePlHook();
    const map = ROBot.lobby && ROBot.lobby.others;
    if (map && typeof map.forEach === 'function') {
      try { map.forEach((o) => { hookActorProto(o); setActorHidden(o, wanted); }); } catch (_) {}
    }
    // 名牌：站方是「沒有模型才隱」（label.hidden=!player），我們刻意保留模型 → 名牌一定要自己蓋。
    // 只蓋 .lobby-name.other（自己的 .self、NPC 的 .npc 不碰），順帶蓋掉攤位招牌 .vd-sign；
    // 聊天氣泡留著：那是有人在說話的資訊，而且站方自己隱藏攤位時也不動它。
    const st = document.getElementById('ro-jerry-lobbyhide');
    if (wanted && !st) {
      const el = document.createElement('style');
      el.id = 'ro-jerry-lobbyhide';
      el.textContent = '.lobby-name.other{display:none!important}.chat-bubble.vd-sign{display:none!important}';
      (document.head || document.documentElement).appendChild(el);
    } else if (!wanted && st) {
      st.remove();
    }
    ROBot.lobbyHooked = hooked;
    ROBot.lobbyHideOn = wanted;
  }

  // 鏡頭距離（舊線第五輪：落點＝站方 clamp 的地板 t=0。上一版把曲線算反了——「U 型底點 0.546＝最寬」其實是
  //   比站方進場 0.3 還近 28% 的那一格，所以才會「開了沒拉遠」＋「我一拉遠他就把我拉近」（是腳本每次把他推回 0.546）。
  //   證據重測自 hz3513b907 的 main＋soul_linker，這輪改用站方真正拿去建相機的那條式子逐字覆核：
  //   · 單例：soul@798480 Ht={yaw:0,zoom:.2,targetYaw:0,targetZoom:.2,rig:null}（這版匯出別名 ds → main@2631 的 Ie）。
  //     寫它的共六處：scene.zoomBy@444714、大廳進場釘一次 max(t,.3)@675202、lobby.zoomBy@705237、shot()@353497、
  //     pan 收尾@354635、過場收尾還原 playerView.zoom@351801（playerView 在 @351351 存＝存我們推上去的值 ⇒ 過場完還在最遠）。
  //   · 走向（單調、無拐點）：soul@1925480 setView 的軌道距離用的是 **VI(t)·c**，不是 X2(t)——VI@798780＝X2(t)·tan(22.5°)/tan(Q2(t)/2)，
  //     c 是直屏長寬修正（hj=.75@1914680）；soul@1927504 scaleAt＝innerHeight/2/(tan(fov·π/360)·depth)，fov＝Q2(t)。
  //     兩式併起來 tan(Q2/2) 剛好約掉 ⇒ px／單位隨 t 單調上升＝t 越大越近。1920×1080 平地實算（tests/tmp-cam-truth.cjs）：
  //     t=0→1.037px（可見世界寬 1852）、0.3→1.565（1227）、0.546→2.172（884）、1→4.457（431）
  //     ⇒ 最遠＝**t=0**，比站方進場那顆釘值寬 **1.51×**；t=1 才是貼臉。
  //   · 方向：站方兩條 wheel 都是 zoomBy(exp(−deltaY·.001))（main@418640 用 Dg＝soul X6@2157581＝exp、@703172 直接 Math.exp），
  //     scene.zoomBy 做 t=clamp(t+log(e)·1.1,0,1)（log＝soul sH）⇒ **往下滾（dy>0）＝t 變小＝拉遠**、往上滾＝拉近。上一版連方向也記反了。
  //   · 瞬間到位：認得單例就把 targetZoom 與 zoom 兩欄一起寫（站方 U7@799056 是 τ≈167ms 的指數逼近，只寫 targetZoom 一定看見「慢慢拉」；
  //     rig 接管鏡頭時不搶）；認不到才退回站方 public zoomBy 一發 zoomBy(0.02)——log(0.02)·1.1≈−4.3，clamp 後必定落地 t=0。
  const CAM_T_FAR = 0;          // 站方 clamp(t,0,1) 的地板＝視野最寬那一側
  const CAM_ENTRY_T = 0.3;      // 站方進場釘一次 max(t,.3)（main@675202）→ 倍率以它當基準，才有「比進場寬幾倍」這種講得清的話
  const CAM_TICK_MS = 420;      // 閉迴路取樣間隔
  const CAM_SETTLE_MS = 450;    // 推完至少等這麼久才讀落點（τ≈167ms ⇒ 450ms 走完 93%）
  const CAM_RESPECT_MS = 6000;  // 使用者手動拉近之後讓路多久（時間到就回來，不是永久交棒）
  const CAM_WORSE = 0.03;       // 沒單例時：實測 px／單位比記錄的最遠差超過 3% 才算「被蓋回來」
  const CAM_FIGHT_LIMIT = 3;    // 連 N 發都在 2×settle 內被頂回去 → 認定站方把這區釘住，落點退到它釘的那一格（仍守著，不是交棒）
  function camScalePx(t) {
    // 還原站方 setView＋scaleAt 算 px／世界單位（只用來推倍率與寫文案；有實測讀數時一律以實測為準）
    const rad = (d) => d * Math.PI / 180;
    const ss = (u) => { const s = Math.max(0, Math.min(1, u)); return s * s * (3 - 2 * s); };
    const pit = rad(58) + (rad(14) - rad(58)) * Math.pow(Math.max(0, Math.min(1, t)), 1.4);
    const fov = rad(10 + 35 * ss(t / 0.7));
    const orbit = 1250 * Math.pow(300 / 1250, t) * Math.tan(rad(45) / 2) / Math.tan(fov / 2);   // VI(t)：站方 setView 用的那個距離
    const H = window.innerHeight || 1080, W = window.innerWidth || 1920;
    const asp = 1 + ((H > W ? Math.pow(H / W, 0.75) : 1) - 1) * (1 - Math.max(0, Math.min(1, t)));
    const h = orbit * asp, k = 0.4 + 0.9 * (1 - pit / (Math.PI / 2));
    const A = h * Math.cos(pit), B = k * 60 - h * Math.sin(pit);
    const depth = (A * A + B * (-h * Math.sin(pit) - k * 60)) / Math.max(1, Math.hypot(A, B));
    return H / 2 / (Math.tan(fov / 2) * Math.max(1, depth));
  }
  const CAM_GAIN_FAR = camScalePx(CAM_ENTRY_T) / camScalePx(CAM_T_FAR);   // t=0 相對進場的可見世界寬倍率（1920×1080 實算≈1.51×）
  let camLandT = CAM_T_FAR;       // 這一區守得住的落點（被釘住時機會性回退，換區／把鏡頭開關關掉再打開就重設回地板）
  let camModNextAt = 0;           // 站方相機單例要等 import 過才認得；沒認到就每 20 秒再請一次（glide 備援照樣動）
  function camScanState() {
    // 站方相機單例 Ht={yaw,zoom,targetYaw,targetZoom,rig}（soul@798480，這版匯出別名 ds）：判準用欄位形狀，站方 rebuild 換別名也照樣認得。
    if (ROBot.camState) return;
    const mod = ROBot.slMod;
    if (!mod) { const t = now(); if (t >= camModNextAt) { camModNextAt = t + 20000; try { loadGameModuleData(); } catch (_) {} } }
    if (!ROBot.slMod) return;   // 站方 import 是異步的：這次拿不到就下一輪再掃（真拿到時同輪就掃，不用多等一拍）
    for (const val of Object.values(ROBot.slMod)) {
      if (val && typeof val === 'object' && typeof val.zoom === 'number' && typeof val.targetZoom === 'number' && 'rig' in val) { ROBot.camState = val; return; }
    }
  }
  function camFmtPx(x) { return x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(2) : x.toFixed(4); }
  function camMeasure(host) {
    if (!host) return 0;
    try {
      const p = host.player; if (!p) return 0;
      const x = Number(p.x), y = Number(p.y);
      if (!(isFinite(x) && isFinite(y))) return 0;
      const v = typeof host.pixelScale === 'function' ? host.pixelScale(x, y)
        : (host.world3d && typeof host.world3d.scaleAt === 'function' ? host.world3d.scaleAt(x, y) : 0);
      const n = Number(v);
      return isFinite(n) && n > 0 ? n : 0;
    } catch (_) { return 0; }
  }
  function camSiteT() {
    // 站方現在要去哪：讀得到單例就讀得準（站方一抬回來這一輪就看得見，不用等畫面漂移 3%＋600ms）
    const st = ROBot.camState;
    return st && typeof st.targetZoom === 'number' ? st.targetZoom : -1;
  }
  function camSetT(host, t) {
    // 回傳用哪條路：snap＝連站方的 zoom 一起寫（瞬間到位）、glide＝走站方 public zoomBy（會看見它收斂約 0.4 秒）
    const v = Math.max(0, Math.min(1, t));
    const st = ROBot.camState;
    if (st && !st.rig && typeof st.zoom === 'number' && typeof st.targetZoom === 'number') {
      try { st.targetZoom = v; st.zoom = v; return 'snap'; } catch (_) { ROBot.camState = null; }
    }
    try {
      if (!host || typeof host.zoomBy !== 'function') return '';
      host.zoomBy(0.02);                                        // log(.02)·1.1≈−4.3 ⇒ 不管現在在哪，一律先壓到地板 t=0
      if (v > 0) host.zoomBy(Math.exp(v / 1.1));                // 只有站方把這區釘住、要落在中間時才加回去
      return 'glide';
    } catch (_) { return ''; }
  }
  function camArmInputWatch() {
    // 認「使用者自己動過縮放」與方向：站方兩條線都是 wheel → zoomBy(exp(−deltaY·.001))，zoomBy 再做 t=clamp(t+log(e)·1.1,0,1)
    // （main@418640／@703172／@444714）⇒ **dy>0（往下滾）是拉遠**、dy<0 是拉近。上一版把這兩側寫反，才會把他的拉遠當成拉近讓路。
    if (ROBot.camWatch) return;
    ROBot.camWatch = true;
    const mark = (e) => {
      try {
        if (cfg.camZoom === 'off') return;
        if (ROBot.uiHost && e.composedPath && e.composedPath().indexOf(ROBot.uiHost) >= 0) return;
        const dy = Number(e.deltaY) || 0;
        if (dy > 0) ROBot.cam.farWheelAt = now(); else if (dy < 0) ROBot.cam.nearWheelAt = now();
      } catch (_) { /* 面板還沒建好時沒有 uiHost，照樣記 */ ROBot.cam.farWheelAt = now(); }
    };
    window.addEventListener('wheel', mark, { passive: true, capture: true });
    window.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length >= 2) mark({ deltaY: (e.touches[0].clientY - e.touches[1].clientY) * -1 }); }, { passive: true, capture: true });
  }
  function camResetZone(c, zone) {
    c.zone = zone; c.level = cfg.camZoom; c.phase = 'base';
    c.p0 = 0; c.pPrev = 0; c.pBest = 0; c.tBest = camLandT; c.tTry = camLandT;
    c.pushAt = 0; c.nextAt = 0; c.pushes = 0; c.snaps = 0; c.way = '';
    c.farWheelAt = 0; c.nearWheelAt = 0; c.holdsUntil = 0; c.driftAt = 0; c.held = -1; c.fights = 0;
  }

  // 舊線遊戲倍速延伸：只延伸站方已經準的倍率，不另造時間系統、不改站方帳目（詳見產生器 SP 節說明）。
  const SPD_EXT = { want: 1, r: 1, on: 0, win0: 0, tick0: 0, eff: 0, miss: 0 };
  let spdOrig = null;   // 站方 k() 的原函式；掛過就不再包第二層（本腳本頂部已有單例安裝旗標，同一頁不會跑兩次）
  function clampSpdBoost(v) {
    const n = Math.round(Number(v) || 1);
    return n < 1 ? 1 : (n > 4 ? 4 : n);   // 上限釘 4：站方每幀只補 5*roSpd 步，再加 60×N tick/s 的 CPU 成本，5x 以上常常自己掉回來，寧可不在面板上賣做不到的檔位
  }
  function armSpdExt() {
    if (spdOrig) return true;
    const m = window.__RO_SPD;   // 站方 RO_SPD_K 每幀查這個物件的 k，換掉方法就吃得到（站方那個全域變數就是這份 api，同一個物件）
    if (!m || typeof m.k !== 'function') return false;
    const orig = m.k;
    m.k = function (g, co, d, b) {
      const r = orig.call(m, g, co, d, b);   // 站方的判定（allowed／on／state）一律先跑完，我們只在其之上放大
      try {
        SPD_EXT.r = r; SPD_EXT.on = 0;   // 這輪到底有沒有放大寫在這裡，不靠 r===2 猜（無限塔站方也回 2）
        if (SPD_EXT.want > 2 && r === 2 && g && !g.endless) {
          g.roSpd = SPD_EXT.want;   // 站方自己的欄位：每幀補步上限 Ja.STEP*5*roSpd 跟著放寬，否則放大會被累加器削平
          const t = now();
          if (typeof g.ticks === "number") {
            if (!SPD_EXT.win0) { SPD_EXT.win0 = t; SPD_EXT.tick0 = g.ticks; }
            else if (t - SPD_EXT.win0 >= 2000) {
              SPD_EXT.eff = (g.ticks - SPD_EXT.tick0) * (1000 / 60) / (t - SPD_EXT.win0);   // 站方 ticks 才是真相：每 tick 固定 1/60 秒（Ja.STEP）
              SPD_EXT.win0 = t; SPD_EXT.tick0 = g.ticks;
            }
          }
          SPD_EXT.on = 1;   // 主幹那行「生效中」只在真的放大過一輪之後才印得出來
          return SPD_EXT.want;
        }
      } catch (e) {}
      return r;
    };
    spdOrig = orig;
    return true;
  }
  function tickSpeedBoost(on) {
    const want = (on && Number(cfg.spdBoost) > 2) ? clampSpdBoost(cfg.spdBoost) : 1;   // 停止＝退回站方自己的 1x／2x（代按那條不受這行影響）
    if (want === SPD_EXT.want) { if (want > 2 && !spdOrig) armSpdExt(); return; }   // 站方啟動較慢時這一頁會自己再試掛一次
    SPD_EXT.want = want;
    SPD_EXT.win0 = 0; SPD_EXT.tick0 = 0; SPD_EXT.eff = 0; SPD_EXT.on = 0;   // 停止／換檔當場清掉，否則主幹會留著上一局的生效中
    if (want > 2 && !armSpdExt()) SPD_EXT.miss++;
  }
  function spdExtNote() {
    const want = SPD_EXT.want;
    if (want <= 2) return "";
    if (!spdOrig) return `倍速 ${want}x 掛不上：這一頁還沒找到站方的速度模組（RO_SPD）`;
    if (!SPD_EXT.on) return `倍速 ${want}x 待命：站方自己那顆 2x 還沒生效，或這一局站方不準加速（無限塔／組隊／劇情／PVP 都由站方擋）`;
    return `⚠ 高風險 · 倍速 ${want}x 生效中（走站方通道：模擬秒是真實秒的 ${want} 倍，站方的 played／x2 差得出來）· 實測 ${SPD_EXT.eff ? SPD_EXT.eff.toFixed(2) + "x" : "累積中"}`;
  }
  function tickCamZoom() {
    const c = ROBot.cam;
    camArmInputWatch();
    if (cfg.camZoom === 'off') { c.zone = ''; c.phase = 'off'; c.holdsUntil = 0; ROBot.camNote = ''; return; }
    camScanState();                                      // 認得站方相機單例才談得上「瞬間到位」，認不到自動退回站方 zoomBy
    const inLobby = !!(document.body && document.body.classList.contains('in-lobby'));   // 站方換頁瞬間 body 可能還不在，這裡不守就是整輪 loop 被 TypeError 打斷（玩家那側＝全部功能消失）
    const host = inLobby ? ROBot.lobby : (ROBot.scene && ROBot.scene.state === 'playing' ? ROBot.scene : null);
    const canGlide = !!(host && typeof host.zoomBy === 'function');
    const zone = inLobby ? 'lobby' : (host ? 'scene' : '');
    const t = now();
    // 兩條路都沒有時要講清楚卡在哪一關（默默 return 就是使用者看到的「開了沒反應」）；認得相機單例就不用等 host
    if (!ROBot.camState && !canGlide) {
      c.zone = zone;
      if (c.phase !== 'wait') { c.phase = 'wait'; c.nextAt = 0; ROBot.camNote = inLobby ? '大廳還沒交出鏡頭物件（ROBot.lobby 尚未擷取到）' : '等站方進入戰鬥並交出鏡頭物件'; }
      return;
    }
    if (c.phase === 'wait' || !c.phase || zone !== c.zone || c.level !== cfg.camZoom) camResetZone(c, zone);
    if (ROBot.camState && ROBot.camState.rig) { ROBot.camNote = '站方過場／分鏡正接管鏡頭（rig）→ 等它結束再推'; return; }
    if (t < c.nextAt) return;
    c.nextAt = t + CAM_TICK_MS;
    const p = camMeasure(host);
    const push = (tt, reason) => {
      const way = camSetT(host, tt);
      if (!way) { ROBot.camNote = '推不動：這版的 scene 沒有站方 zoomBy，也認不到相機單例'; c.nextAt = t + 2500; return false; }
      c.pushes++; if (way === 'snap') c.snaps++;
      c.way = way; c.tTry = tt; c.pushAt = t; c.pPrev = p; c.phase = 'settle';
      return true;
    };
    if (c.phase === 'base') {
      if (!push(camLandT, 'entry')) return;
      c.p0 = p;
      ROBot.camNote = '鏡頭推向站方允許的最遠（t≈' + camLandT.toFixed(2) + '，' + (c.way === 'snap' ? '直接寫站方相機值＝瞬間到位' : '走站方 zoomBy，會看見它收斂約 0.4 秒') + '）…';
      return;
    }
    if (c.phase === 'settle') {
      if (t - c.pushAt < CAM_SETTLE_MS) return;                                        // 站方 U7 還在路上
      if (p && c.pPrev && Math.abs(p - c.pPrev) / c.pPrev > 0.009) { c.pPrev = p; return; }   // 還在動 → 再等一輪
      const st0 = camSiteT();
      if (p > 0 && (!c.pBest || p < c.pBest)) { c.pBest = p; c.tBest = c.tTry; }
      // 頂回去偵測：推完站方又把 t 抬回比落點還近（進場釘值、分鏡腳本都會這樣）→ 連續幾次就承認這區釘不住地板
      if (st0 >= 0 && st0 > c.tTry + 0.05 && t - c.pushAt < CAM_SETTLE_MS * 4) {
        c.fights++; c.held = st0;
        if (c.fights >= CAM_FIGHT_LIMIT && st0 > camLandT) {
          camLandT = Math.max(CAM_T_FAR, Math.min(st0, CAM_ENTRY_T)); c.tBest = camLandT; c.pBest = 0; c.fights = 0; c.phase = 'idle';
          ROBot.camNote = '站方把這區的鏡頭釘在 t≈' + st0.toFixed(2) + '（連 ' + CAM_FIGHT_LIMIT + ' 發都頂回來）→ 改守 t≈' + camLandT.toFixed(2) + '，還是比進場寬';
          return;
        }
      } else if (c.fights) c.fights = 0;
      const view = (c.p0 && p) ? c.p0 / p : (camLandT <= CAM_T_FAR ? CAM_GAIN_FAR : camScalePx(CAM_ENTRY_T) / camScalePx(camLandT));
      c.phase = 'idle';
      ROBot.camNote = '鏡頭在最遠：視野 ' + view.toFixed(2) + '×（t≈' + (c.tBest || 0).toFixed(2) + '，站方地板 t=' + CAM_T_FAR + '）' +
        (p ? '，實測 ' + camFmtPx(p) + ' px/單位' : '，站方沒給像素讀數（倍率是曲線推算）') +
        (c.pushes > 1 ? '｜站方抬回來 ' + (c.pushes - 1) + ' 次，已重推' : '');
      return;
    }
    // idle＝守住最遠。站方六處會寫這顆單例（過場／shot／pan／大廳釘值），抬回來是常態 → 一直重推，不設上限；
    //   讀得到單例就用站方的 targetZoom 判（這一輪就發現），讀不到才退而看實測漂移（比記錄窄 3% 且撐過 600ms）。
    const farIntent = !!(c.farWheelAt && c.farWheelAt >= (c.nearWheelAt || 0) && t - c.farWheelAt < CAM_RESPECT_MS);
    if (c.nearWheelAt && c.nearWheelAt >= (c.farWheelAt || 0) && t - c.nearWheelAt < CAM_RESPECT_MS) {
      c.holdsUntil = t + CAM_RESPECT_MS; c.nearWheelAt = 0;   // 他主動拉近 → 讓路一段時間（不是這一區永久交棒）
    }
    if (t < c.holdsUntil && !farIntent) { ROBot.camNote = '你手動拉近了 → 讓路 ' + Math.ceil((c.holdsUntil - t) / 1000) + ' 秒，時間到自動回最遠（要立刻回：把鏡頭開關關掉再打開）'; return; }
    if (farIntent) c.holdsUntil = 0;                          // 他往拉遠滾＝跟我們同向，讓路旗標作廢
    const siteT = camSiteT();
    // 機會性再武裝：他往拉遠滾而站方真的到了比我們落點更遠的一格 → 先前「這區釘住」的退讓是誤判，落點改回地板
    if (farIntent && siteT >= 0 && siteT < c.tBest - 0.02) { camLandT = CAM_T_FAR; c.tBest = CAM_T_FAR; c.fights = 0; if (p > 0) c.pBest = Math.min(c.pBest || p, p); }
    let need = false, why = '';
    if (siteT >= 0) {
      if (siteT > c.tBest + 0.02) { need = true; why = farIntent ? '你往拉遠滾（往下滾才是 t 變小）→ 順手幫你推到底' : '站方（過場／特寫／滾輪）把鏡頭抬回來了'; }
    } else if (p > 0 && c.pBest > 0) {
      if (p < c.pBest * 0.995) c.pBest = p;                   // 讀到更遠的實測就照單全收（倍率基準跟著更新）
      if (p > c.pBest * (1 + CAM_WORSE)) { if (!c.driftAt) c.driftAt = t; if (t - c.driftAt >= 600) { need = true; why = '實測變近（比記錄窄 ' + Math.round((p / c.pBest - 1) * 100) + '%）'; } } else c.driftAt = 0;
    }
    if (farIntent && !need && siteT >= 0 && siteT <= CAM_T_FAR + 0.02) { ROBot.camNote = '你往拉遠滾：站方 t 已經在地板（' + siteT.toFixed(2) + '），這一輪不必再動鏡頭'; return; }
    if (farIntent && !need) { need = true; why = '你往拉遠滾（往下滾才是 t 變小）→ 順手幫你推到底'; }
    if (!need) return;
    if (!push(c.tBest, 'keep')) return;
    c.driftAt = 0;
    ROBot.camNote = (why || '站方把鏡頭抬回來了') + ' → 重推回最遠 t≈' + c.tBest.toFixed(2) + '（第 ' + (c.pushes - 1) + ' 次）';
  }

  // 7. 職業屬性分析與自動選卡 (技能、寶箱、劇情輪盤與獎勵)
  // =========================================================================
  const DROP_RATE_CHEST_ITEMS = new Set(['e_surprise', 'b_plenty', 'g_avarice', 'g_wisdom']);
  const SUB_LOOT_CHEST_ITEMS  = new Set(['p_greed', 'p_pickup', 'd_luk']);
  const DROP_RATE_SKILLS      = new Set(['steal', 'zeny_rain', 'discount', 'overcharge']);
  const DROP_RATE_KEYWORDS    = /尋寶|掉寶|掉落|發現|discovery|descubrimiento|botín|drop|steal|偷竊/i;

  function getJobProfile(s) {
    const cd = (s && s.classDef) || (ROBot.lobby && ROBot.lobby.classDef) || {};
    const scaling = cd.scaling || 'melee'; // 'melee' | 'ranged' | 'magic'
    const weapons = (s && s.weapons) || [];
    const hasCast = scaling === 'magic' || weapons.some((w) => (w.castTime || 0) > 0 || (w.has && w.has('cast')));
    const hasProj = scaling === 'ranged' || weapons.some((w) => w.type === 'projectile' || (w.has && w.has('projectile')));
    const hasDot = cd.id === 'thief' || cd.id === 'assassin' || cd.id === 'mage' || cd.id === 'alchemist' ||
      weapons.some((w) => w.id === 'envenom' || w.id === 'poison_bomb' || w.id === 'fire_wall');
    return { id: cd.id || '', scaling, hasCast, hasProj, hasDot };
  }

  const ASPECT_WEIGHTS = {
    dmg: 28, count: 26, targets: 24, cd: 22, effect: 20,
    area: 15, pierce: 14, reach: 12, duration: 10, speed: 6,
  };

  function scoreUpgradeAspect(up, prof) {
    if (!up) return 0;
    const parts = up.parts || [up];
    let bonus = 0;
    for (const p of parts) {
      bonus += ASPECT_WEIGHTS[p.aspect] ?? 10;
      if (p.aspect === 'reach' && prof.scaling !== 'melee') bonus -= 20;
      if (p.aspect === 'pierce' && !prof.hasProj) bonus -= 20;
    }
    return bonus;
  }

  function scorePassiveForJob(id, prof, s) {
    const hpR = s && s.stats && s.stats.maxHp ? s.hp / s.stats.maxHp : 1;
    switch (id) {
      case 'sword_mastery': case 'kihop': case 'ninja_soul': case 'single_action':
      case 'mild_wind': case 'owls_eye': case 'double_attack': case 'chain_action':
      case 'sp_recovery': case 'madness_canceller': case 'increase_agi': case 'demon_bane':
        return 25;
      case 'making_arrow': case 'vultures_eye': case 'snake_eye': case 'dagger_throwing':
        return prof.hasProj ? 26 : -120;
      case 'peaceful_break':
        return -150;
      case 'auto_berserk':
        return hpR < 0.5 ? 18 : -15;
      case 'energy_coat': case 'divine_protection': case 'improve_dodge':
      case 'cicada': case 'angelus': case 'pushcart':
        return hpR < 0.6 ? 20 : 8;
      default:
        return 10;
    }
  }

  function scoreChestItemForJob(itemId, prof) {
    if (itemId === 'd_str') return prof.scaling === 'melee' ? 45 : prof.scaling === 'ranged' ? -20 : -150;
    if (itemId === 'd_int') return prof.scaling === 'magic' ? 45 : -150;
    if (itemId === 'd_dex') return prof.scaling === 'ranged' ? 45 : prof.hasCast ? 25 : 5;
    if (itemId === 'd_agi') return 25;
    if (itemId === 'd_luk') return 20;
    if (itemId === 'd_vit') return 18;
    if (itemId === 'g_might') return prof.scaling === 'melee' ? 50 : -150;
    if (itemId === 'g_thought') return prof.scaling === 'magic' ? 50 : -150;
    if (itemId === 'g_memory') return prof.hasCast || prof.scaling === 'ranged' ? 38 : -90;
    if (itemId === 'p_cast' || itemId === 'e_cast' || itemId === 'b_cast') return prof.hasCast ? 30 : -140;
    if (itemId === 'p_reach' || itemId === 'b_reach') return prof.scaling === 'melee' ? 32 : -140;
    if (itemId === 'e_dot' || itemId === 'g_torment') return prof.hasDot ? 35 : -120;
    if (['p_dmg', 'e_dmg', 'b_dmg', 'g_war', 'g_executioner', 'g_binding', 'p_cd', 'b_cd', 'b_double', 'e_crit', 'e_critdmg'].includes(itemId)) {
      return 35;
    }
    if (['p_area', 'e_area', 'b_area'].includes(itemId)) return 22;
    return 10;
  }

  function getPriorityRankForSkill(id, slotEl) {
    const cardText = slotEl ? (slotEl.textContent || '').toLowerCase() : '';
    const meta = id ? getSkillMeta(id) : { name: '' };

    // 1. 自訂逗號分隔優先技能名稱
    if (cfg.customSkillNames && cfg.customSkillNames.trim()) {
      const names = cfg.customSkillNames.split(/[,，、\n]/).map(x => x.trim().toLowerCase()).filter(Boolean);
      for (let i = 0; i < names.length; i++) {
        const n = names[i];
        if ((id && id.toLowerCase() === n) || (meta.name && meta.name.toLowerCase().includes(n)) || (cardText && cardText.includes(n))) {
          return i + 1;
        }
      }
    }

    // 2. 視覺化技能配置清單順位
    const { list } = getJobSkillPriorityList();
    if (id) {
      const idx = list.indexOf(id);
      if (idx >= 0) return idx + 1;
    }
    // 3. 若無 id (DOM fallback)，比對卡片標題與技能名稱
    if (slotEl) {
      const titleEl = slotEl.querySelector('.pk-name');
      const cardTitle = titleEl ? titleEl.textContent.trim().toLowerCase() : '';
      if (cardTitle) {
        for (let i = 0; i < list.length; i++) {
          const m = getSkillMeta(list[i]);
          if (m.name && m.name.toLowerCase() === cardTitle) return i + 1;
        }
      }
    }
    return 999;
  }

  function scoreSkill(s, c, slotEl) {
    const hpR = s && s.stats && s.stats.maxHp ? s.hp / s.stats.maxHp : 1;
    if (c.id === 'potion') return { score: hpR < 0.5 ? 60 : -80, reason: '恢復藥水' };

    let sc = 0;
    const reasons = [];

    if (cfg.useSkillPriority) {
      const rank = getPriorityRankForSkill(c.id, slotEl);
      if (rank < 999) {
        sc += Math.max(10, 180 - rank * 12);
        reasons.push(`技能順位 ${rank}`);
      }
    }

    if (cfg.chestPrioritizeDropRate) {
      const cardText = slotEl ? slotEl.textContent : '';
      if (DROP_RATE_SKILLS.has(c.id) || DROP_RATE_KEYWORDS.test(cardText)) {
        sc += 150;
        reasons.push('掉寶優先');
      }
    }

    const prof = getJobProfile(s);
    let def = {};
    try { def = (s && s.skillDef && s.skillDef(c.id)) || (ROBot.gameData.skills && ROBot.gameData.skills[c.id]) || {}; } catch (_) {}
    const kind = def.kind || '';
    const isWeapon = (s && s.weapons || []).some((w) => w.id === c.id) || kind === 'weapon' || kind === 'active';
    const isStartSkill = s && s.classDef && c.id === s.classDef.start;

    if (c.isNew) {
      const hasFreeSlot = s && s.slots && s.slots.length < (s.maxSkills || 4);
      sc += hasFreeSlot ? 32 : 0;
      if (isStartSkill && !cfg.useSkillPriority) sc += 35;
      if (isWeapon) {
        sc += 18;
        if (def.type === 'aoe' || def.type === 'zone' || def.type === 'multi' || def.type === 'orbit') {
          sc += 10;
          reasons.push('清群');
        } else if (def.type === 'buff' || def.type === 'control') {
          sc -= 6;
        }
      } else if (cfg.smartJobPick) {
        sc += scorePassiveForJob(c.id, prof, s);
      }
      reasons.push('新技能');
    } else {
      sc += 20 + (c.rarity || 0) * 10;
      if (isWeapon) {
        sc += 12;
        if (cfg.smartJobPick && c.upgrade) {
          sc += scoreUpgradeAspect(c.upgrade, prof);
          reasons.push('威力強化');
        }
      } else if (cfg.smartJobPick) {
        sc += scorePassiveForJob(c.id, prof, s);
      }
    }

    return { score: Math.round(sc), reason: reasons.slice(0, 2).join('、') || '升級' };
  }

  function scoreChest(c, slotEl) {
    const s = ROBot.scene;
    const prof = getJobProfile(s);
    let sc = (c.quality || 0) * 12 + (c.value || 0) * 0.01;
    const hasReplace = !!(slotEl && slotEl.querySelector('.pk-back'));
    const reasons = [];

    if (cfg.smartJobPick) {
      if (c.slot === 'deity' && s && Array.isArray(s.weapons) && s.weapons.some((w) => w.id === c.item)) {
        sc += 65;
        reasons.push('專屬神格');
      } else {
        const jobSc = scoreChestItemForJob(c.item, prof);
        sc += jobSc;
        if (jobSc >= 30) reasons.push('職業契合');
      }
    }

    if (cfg.chestPrioritizeDropRate) {
      const cardText = slotEl ? slotEl.textContent : '';
      const isDropItem = DROP_RATE_CHEST_ITEMS.has(c.item) || DROP_RATE_KEYWORDS.test(cardText);
      const isSubLoot = SUB_LOOT_CHEST_ITEMS.has(c.item);
      if (isDropItem) {
        sc += 200;
        reasons.push('掉寶率優先');
      } else if (isSubLoot) {
        sc += 60;
        reasons.push('打寶資源');
      }
      if (hasReplace && !isDropItem) {
        const cur = s && s.runItems && s.runItems.slots && s.runItems.slots.get(c.slot);
        if (cur && DROP_RATE_CHEST_ITEMS.has(cur.item)) sc -= 300;
        else sc -= 8;
      }
    } else if (hasReplace) {
      sc -= 8;
    }

    return { score: Math.round(sc), reason: reasons.slice(0, 2).join('、') || '寶箱道具' };
  }

  // 當 state.pending 未攔截到時（如中途開啟腳本或劇情選卡），直接由 DOM 結構評分
  function scoreSlotFromDOM(s, slotEl) {
    if (!slotEl) return { score: 0, reason: '預設' };
    const text = (slotEl.textContent || '').toLowerCase();
    let sc = 10;
    const reasons = [];

    if (cfg.useSkillPriority) {
      const rank = getPriorityRankForSkill('', slotEl);
      if (rank < 999) {
        sc += Math.max(10, 180 - rank * 12);
        reasons.push(`技能順位 ${rank}`);
      }
    }
    if (cfg.chestPrioritizeDropRate && DROP_RATE_KEYWORDS.test(text)) {
      sc += 150;
      reasons.push('掉寶優先');
    }
    if (slotEl.querySelector('.pk-ribbon')) {
      sc += 25;
      reasons.push('新技能');
    }
    const prof = getJobProfile(s);
    if (/str\b|fuerza|力量/.test(text))       sc += prof.scaling === 'melee' ? 35 : -80;
    if (/int\b|inteligencia|智力/.test(text)) sc += prof.scaling === 'magic' ? 35 : -80;
    if (/dex\b|destreza|靈巧/.test(text))     sc += prof.scaling === 'ranged' ? 35 : 10;
    if (/daño|damage|傷害/.test(text))        sc += 24;
    return { score: Math.round(sc), reason: reasons.slice(0, 2).join('、') || '自動評估' };
  }

  // ═════════ 舊線牌面次數操作（專注／放逐／整組重抽／單卡重抽）═════════
  // 站方事實（build hz3513b907 逐條覆核：main-BNOcv2PN @419921／430663／430757／430836／431046／431342／
  // 433087／433423／433795／433953／434048／434097／434397／434677、soul_linker @2173909）：
  //   · 次數只有一桶：升級牌面與寶箱牌面都從同一份 scene.perksLeft 扣，買過的次數則記在 scene.perksMax。
  //   · 專注（站方 Focus）＝加權、不是保證：takeChoice@433795 給 focused 的卡 OP=3（常數@408699）的權重，
  //     站方按鈕說明寫「el resto de la partida」＝本局剩餘每次開牌都比較容易出現；同一張卡只能點一次（focused Set），
  //     成就那邊 focus 只賣兩級（cost:[4,7]）⇒ 一局最多 2 次，要花在清單最前面那張。
  //   · 放逐不分新舊：banishCard@434397 只擋 potion（補血肉），並把該卡從 focused 移掉；upgradeChoices@433087 與
  //     freshChoices@433423 都跳過 banished ⇒ 已學會技能的升級卡也放得掉（本局不再推這張，不可逆）。
  //   · 單卡重抽只給升級卡：canRerollCard@434048 ＝ !isNew 且不是 potion；寶箱那側改成
  //     canRerollChestCard@430757（站方認識這道具、或還有 deity、或 refine=0），比對的是道具名。
  //   · 技能槽依轉職等階：maxSkills@419921 → soul_linker@2173909 的 4／5／6，不是固定 6；
  //     槽滿了 freshChoices 直接回傳空陣列 ⇒ 牌面清一色是升級卡，這時唯一還能換血的動作是「放逐」。
  //   · 藥水那張（站方 id=potion，回 50 HP）cardActions@229873 直接回傳空陣列＝半顆鈕都沒有，
  //     所以四個動作都要跳過它，不要對著不存在的按鈕一直重試。
  const PERK_ACTS = {
    focus: { label: '專注', full: '專注：站方給這張卡 ×3 權重，本局有效，一張只能點一次（一局最多 2 次）', sw: 'autoFocus', budget: 'focusBudget', key: 'focus' },
    banish: { label: '放逐', full: '放逐：本局不再出現（已學會技能的升級卡也放得掉，不可逆）', sw: 'autoBanish', budget: 'banishBudget', key: 'banish' },
    reroll: { label: '重抽', full: '整組重抽：三張全換，已專注的卡站方自己保留', sw: 'autoRerollDeck', budget: 'rerollDeckBudget', key: 'reroll' },
    reroll_card: { label: '單張', full: '單卡重抽：只換這一張（限已學會技能的升級卡）', sw: 'autoRerollCard', budget: 'rerollBudget', key: 'reroll_card' },
  };
  const PERK_ORDER_DEFAULT = ['focus', 'banish', 'reroll', 'reroll_card'];

  function normPerkOrder(list) {
    const out = [];
    for (const k of (Array.isArray(list) ? list : [])) if (PERK_ACTS[k] && out.indexOf(k) < 0) out.push(k);
    for (const k of PERK_ORDER_DEFAULT) if (out.indexOf(k) < 0) out.push(k);
    return out;
  }
  // 「0 ＝ 不另設上限」：真正能不能按還是由站方 perksMax／perksLeft 決定，這裡只是使用者自己踩煞車。
  function perkBudgetCap(act) {
    const n = Number(cfg[PERK_ACTS[act].budget] || 0);
    return Math.max(0, Math.min(20, isFinite(n) ? Math.round(n) : 0));
  }
  function perkBudgetLeft(act) {
    const cap = perkBudgetCap(act);
    if (!cap) return Infinity;
    return Math.max(0, cap - (((state.opUsed || {})[act]) || 0));
  }
  const bestRank = (arr) => arr.slice().sort((a, b) => (a.rank - b.rank) || (b.score - a.score))[0] || null;
  const worstRank = (arr) => arr.slice().sort((a, b) => (b.rank - a.rank) || (a.score - b.score))[0] || null;

  // 舊線升級翻牌上限的監控段（沒設上限就回空字串，不多佔一行）
  function pickLimitUsageText() {
    const n = pickLimitN();
    if (!n) return '';
    const c = state.runPickCount || 0;
    if (c < n) return '升級翻牌 ' + c + '/' + n;
    return '升級翻牌 ' + c + '/' + n + ' 已達上限' + (state.pickLimitNote ? '（' + state.pickLimitNote + '）' : '');
  }

  // 監控列用的本局次數（只在任一開關打開時出現；沒進場景就只列上限，不會出現假數字）
  function perkUsageText(s) {
    const on = PERK_ORDER_DEFAULT.filter((a) => cfg[PERK_ACTS[a].sw]);
    const limitTxt = pickLimitUsageText();
    if (!on.length) return limitTxt;
    const mx = (s && s.perksMax) || {};
    const left = (s && s.perksLeft) || {};
    const parts = on.map((a) => {
      const label = PERK_ACTS[a].label;
      const mxN = Number(mx[a] || 0);
      if (!s) return label + ' 等待進入場景';
      if (!mxN) return label + ' 站方未買次數';
      const cap = perkBudgetCap(a);
      return cap ? label + ' ' + (((state.opUsed || {})[a]) || 0) + '/' + cap : label + ' 剩 ' + Number(left[a] || 0);
    });
    return '牌面次數：' + parts.join(' · ') + (limitTxt ? ' · ' + limitTxt : '');
  }

  // 面板用：數量下拉的 option 字串（0＝不另限）。刻意用字串串接，不在外層模板裡嵌嵌套字串佔位符。
  function pickLimitOptions(cur) {
    const n = Math.max(0, Math.min(99, Math.round(Number(cur) || 0)));
    const opts = [0, 5, 10, 15, 20, 25, 30, 40, 50, 99];
    if (opts.indexOf(n) < 0) opts.push(n);
    opts.sort((a, b) => a - b);
    return opts.map((v) => '<option value="' + v + '"' + (v === n ? ' selected' : '') + '>' + (v === 0 ? '不設限' : v + ' 張') + '</option>').join('');
  }

  function perkBudgetOptions(cur, zeroLabel) {
    const n = Math.max(0, Math.min(20, Math.round(Number(cur) || 0)));
    const opts = [0, 1, 2, 3, 5, 8];
    if (opts.indexOf(n) < 0) opts.push(n);
    opts.sort((a, b) => a - b);
    return opts.map((v) => '<option value="' + v + '"' + (v === n ? ' selected' : '') + '>' + (v === 0 ? zeroLabel : v + ' 次') + '</option>').join('');
  }
  // 面板用：把目前排列畫成 chips（例：1 專注 ◀▶）；chips 在 shadow DOM 裡，節點自己建
  function renderPerkOrder(root) {
    const box = root && root.getElementById ? root.getElementById('perk-order') : null;
    if (!box) return;
    box.textContent = '';
    const list = normPerkOrder(cfg.perkOrder);
    list.forEach((k, i) => {
      const chip = document.createElement('span');
      chip.className = 'po-chip';
      const name = document.createElement('b');
      name.textContent = (i + 1) + ' ' + PERK_ACTS[k].label;
      name.title = PERK_ACTS[k].full;
      chip.appendChild(name);
      [['up', '◀', '往前挪'], ['down', '▶', '往後挪']].forEach((d) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'po-mv';
        b.dataset.act = k;
        b.dataset.dir = d[0];
        b.textContent = d[1];
        b.title = d[2];
        b.disabled = d[0] === 'up' ? i === 0 : i === list.length - 1;
        chip.appendChild(b);
      });
      box.appendChild(chip);
    });
  }
  // 站方 Zy()@176821 把每張卡的動作渲染成 .pk-act[data-act="<cardIdx>:<actionIdx>"]，整組重抽在 bar:0。
  // 技能牌 QT.cardActions@229873、寶箱牌 ZT.cardActions@232739，兩邊順序都是 reroll → focus → banish，
  // 技能那側 potion 直接回傳空陣列。標籤是站方 i18n（Reroll/Focus/Banish 會跟語言變），所以只照「位置」對；
  // 位置跟站方條件推出來的數量不一致時回 null（寧可不做，也不誤點成選卡）。
  function cardActionsOf(s, pk, i, card, kind) {
    if (card && card.id === 'potion') return null;
    const btns = [...pk.querySelectorAll('.pk-act[data-act^="' + i + ':"]')];
    if (!btns.length) return null;
    const mx = (s && s.perksMax) || {};
    const exp = [];
    if ((mx.reroll_card || 0) > 0 && card) {
      const can = kind === 'chest' ? s.canRerollChestCard : s.canRerollCard;
      if (typeof can === 'function') { try { if (can.call(s, card)) exp.push('reroll'); } catch (_) { return null; } }
    }
    if ((mx.focus || 0) > 0) exp.push('focus');
    if ((mx.banish || 0) > 0) exp.push('banish');
    if (!exp.length || exp.length !== btns.length) return null;
    const out = {};
    exp.forEach((k, idx) => { out[k] = btns[idx]; });
    return out;
  }

  function perkSkillTargets(s, list, cards, slots) {
    const prio = getJobSkillPriorityList().list.filter((id) => !String(id).startsWith('atk_'));
    const topN = Math.max(1, Math.min(12, Number(cfg.banishTopN) || 4));
    const prioSet = new Set(prio.slice(0, topN));
    const info = getCurrentJobInfo();
    const owned = new Set([...(info.currentSlots || []), ...(info.learned || [])]);
    const full = !!(s && Array.isArray(s.slots) && typeof s.maxSkills === 'number' && s.slots.length >= s.maxSkills);
    const evals = cards.map((cardEl, i) => {
      const it = list ? list[i] : null;
      let id = it ? String(it.id || '') : '';
      let isNew = it && typeof it.isNew === 'boolean' ? it.isNew : null;
      const disp = (((slots[i] || cardEl).querySelector('.pk-name') || {}).textContent || '').trim();
      if (!id) id = prio.find((sid) => getSkillMeta(sid).name.toLowerCase() === disp.toLowerCase()) || '';
      if (isNew === null) isNew = id ? !owned.has(id) : false;
      const rank = id ? prio.indexOf(id) : -1;
      const ev = it ? scoreSkill(s, it, slots[i]) : scoreSlotFromDOM(s, slots[i]);
      return {
        i, id, it, isNew,
        name: (id ? getSkillMeta(id).name : disp) || '卡片',
        rank: rank < 0 ? 999 : rank,
        score: ev.score,
        focused: !!(id && s.focused && typeof s.focused.has === 'function' && s.focused.has(id)),
      };
    }).filter((e) => e.id && e.id !== 'potion');
    const listed = evals.filter((e) => e.rank < 999);
    return {
      kind: 'skill',
      full,
      onBoard: !!listed.find((e) => prioSet.has(e.id)),
      // 專注一局有 2 次 → 目標放寬到清單前兩名（rank 0／1）：第一張已專注過就輪到第二張；
      // 前兩名都不在牌面上就整個不按，把次數留給後面真的用得到。
      focusTarget: bestRank(listed.filter((e) => !e.focused && e.rank < 2)),
      // 槽滿時牌面全是升級卡（isNew=false），此時只有另外勾「槽滿後放逐」才允許放升級卡。
      banishPool: evals.filter((e) => !prioSet.has(e.id) && (e.isNew || (full && cfg.banishWhenFull))),
      rerollPool: evals.filter((e) => !e.isNew),
    };
  }

  // 寶箱自選清單「有哪些東西可以點」不在腳本裡寫死。站方的池表就在它自己的遊戲 chunk 內：
  //   ht({id:"p_regen",slot:"potion",name:"…"}) 一筆一筆註冊（實測 hz73d536e1@2237081，31 筆：potion／elixir／blessing）、
  //   Nd=(t,e)=>ht({ id: 前綴 d_ 接屬性名, slot:"dish", … }) 用模板字串合成料理（@2241884，str／agi／vit／int／dex／luk，
  //     所以 bundle 裡搜不到 "d_agi" 這種整串）、
  //   Qs("g_avarice","…") 註冊神祇（@2243194，13 筆）。
  //   這份表是模組內部變數、沒有 export，所以執行期把同一支 chunk 的來源文字抓下來解析一次：
  //   瀏覽器本來就載過它，多數是 HTTP cache 命中，而且只在使用者真的打開寶箱頁時才做（記憶體留檔，不另開 storage 鍵）。
  //   站方一改版、內容 hash 進檔名，URL 就跟著變 → 解析到的永遠是「正在跑的這版」，不會留一張過期的表。
  //   站方的 name 是它自己的語系（本版實測是西語），中文只當顯示別名：別名表不決定有哪些 id，
  //   查不到的 id 就用站方原始 name，仍然點得到。站方新增道具不會從清單上消失，這才是重點。
  const CHEST_ALIAS = {
    p_regen: '再生藥水', p_cd: '冷卻藥水', p_hp: '生命藥水', p_armor: '護甲藥水', p_area: '範圍藥水',
    p_pickup: '撿取藥水', p_greed: '貪婪藥水', p_speed: '加速藥水', p_cast: '詠唱藥水', p_reach: '距離藥水', p_dmg: '傷害藥水',
    e_crit: '暴擊靈藥', e_dmg: '傷害靈藥', e_hp: '生命靈藥', e_critdmg: '暴傷靈藥', e_surprise: '驚喜靈藥',
    e_dot: '毒傷靈藥', e_dodge: '閃避靈藥', e_cast: '詠唱靈藥', e_area: '範圍靈藥', e_armor: '護甲靈藥',
    b_dmg: '傷害祝福', b_regen: '再生祝福', b_cd: '冷卻祝福', b_lifesteal: '吸血祝福', b_double: '雙重祝福',
    b_plenty: '豐收祝福', b_cast: '詠唱祝福', b_area: '範圍祝福', b_reach: '距離祝福', b_wisdom: '智慧祝福',
    d_str: '力量料理', d_agi: '敏捷料理', d_vit: '體質料理', d_int: '智力料理', d_dex: '靈巧料理', d_luk: '幸運料理',
    g_avarice: '貪婪神祇', g_war: '戰爭神祇', g_executioner: '處決神祇', g_might: '力量神祇', g_thought: '思維神祇',
    g_memory: '記憶神祇', g_bulwark: '壁壘神祇', g_wind: '風神祇', g_life: '生命神祇', g_wisdom: '智慧神祇',
    g_binding: '束縛神祇', g_trickery: '詭計神祇', g_torment: '折磨神祇'
  };
  const CHEST_SLOTS = [['potion', '藥水'], ['elixir', '靈藥'], ['blessing', '祝福'], ['dish', '料理'], ['deity', '神祇']];
  // 點標籤要塞進自選清單的是使用者看得到的字，不是 id ⇒ 別名優先（中文），沿用舊線的顯示鏈
  //   CHEST_ALIAS → 站方名稱 → id，三者都吃得進比對端（hay 裡 id／別名／顯示名都有）。
  function chestChipLabel(r) { return CHEST_ALIAS[r.id] || r.name || r.id; }
  const chestPool = { url: '', rows: [], note: '', busy: false };
  // 面板重畫的函式在 buildPanel 裡面（要吃那裡的 shadow 引用），模組層只能透過這顆掛鉤叫它
  let paintChestChipsHook = null;
  function refreshChestChips() { try { if (paintChestChipsHook) paintChestChipsHook(); } catch (_) {} }

  // 站方模組 URL 優先取 script／link 資源紀錄，其次取頁面引用。
  function soulChunkUrl() {
    try {
      for (const r of performance.getEntriesByType('resource') || []) {
        if (!['script', 'link'].includes(r.initiatorType)) continue;
        if (r.name && /\/(?:assets|build)\/(?:[\w.-]+\/)*soul_linker-[^/]+\.js/.test(r.name)) { const u0 = sameOriginUrl(r.name); if (u0) return u0; }
      }
    } catch (_) {}
    try {
      for (const el of document.querySelectorAll('script[src], link[rel="modulepreload"][href]')) {
        const src = el.src || el.href || '';
        if (/soul_linker-[^/]+\.js/.test(src)) { const u0 = sameOriginUrl(src); if (u0) return u0; }
      }
    } catch (_) {}
    return '';
  }

  // 只認站方這三種註冊寫法；解析不到就老實說，不猜、也不用舊表充數
  function parseChestPool(text) {
    const t = String(text || '');
    const out = [];
    const seen = new Set();
    const push = (id, slot, name) => {
      if (!id || seen.has(id) || !CHEST_SLOTS.some((s) => s[0] === slot)) return;
      seen.add(id);
      out.push({ id: String(id), slot: String(slot), name: String(name || '').slice(0, 60) });
    };
    for (const m of t.matchAll(/ht\(\s*\{\s*id\s*:\s*"([a-z0-9_]+)"\s*,\s*slot\s*:\s*"([a-z]+)"\s*,\s*name\s*:\s*"([^"]{0,60})"/g)) push(m[1], m[2], m[3]);
    for (const m of t.matchAll(/Nd\(\s*"([a-z]+)"\s*,\s*\d+\s*\)/g)) push('d_' + m[1], 'dish', 'Plato de ' + String(m[1]).toUpperCase());
    for (const m of t.matchAll(/Qs\(\s*"([a-z0-9_]+)"\s*,\s*"([^"]{0,60})"/g)) push(m[1], 'deity', m[2]);
    return out;
  }

  async function loadChestPool(force) {
    if (chestPool.rows.length && !force) return true;
    if (chestPool.busy) return false;
    const url = soulChunkUrl();
    if (!url) { chestPool.note = '找不到站方的遊戲模組，自選清單請直接打關鍵字。'; return false; }
    chestPool.busy = true;
    chestPool.note = '正在讀站方這版自己的寶箱池表…';
    refreshChestChips();
    try {
      const res = await fetch(url, { credentials: 'omit' });
      if (!res || !res.ok) {
        chestPool.note = '站方這支模組抓不到（HTTP ' + (res && res.status ? res.status : '?') + '）→ 自選清單請直接打關鍵字。';
      } else {
        const rows = parseChestPool(await res.text());
        if (rows.length) {
          chestPool.rows = rows;
          chestPool.url = url;
          const missing = CHEST_SLOTS.filter(([slot]) => !rows.some((row) => row.slot === slot)).map(([, label]) => label);
          chestPool.note = missing.length ? '尚未讀到：' + missing.join('、') + '；如需這些項目，請直接輸入關鍵字。' : '';
        } else {
          chestPool.note = '站方這版的池表寫法跟實測的三種註冊呼叫都不一樣（解析到 0 筆）→ 清單先收起來，自選直接打關鍵字。';
        }
      }
    } catch (e) {
      chestPool.note = '讀站方池表失敗（' + String(e && e.message || e).slice(0, 40) + '）→ 自選清單請直接打關鍵字。';
    }
    chestPool.busy = false;
    refreshChestChips();
    return !!chestPool.rows.length;
  }

  // 寶箱牌面：自選清單比對的是站方 roll 裡的 item id、它的中文別名（CHEST_ALIAS）與卡片顯示名（不分大小寫、含精煉 +N 前後都行）。
  // 上面那張池表就是給使用者直接點的（不用自己打字）；清單是空的時候自選照樣能用，只是要手打。沒填＝整個寶箱牌面不動。
  // 舊線自選優先：普通自動選卡（沒開「寶箱牌面次數」也一樣）見到自選清單命中的卡就優先選它（要「寶箱偏好＝自訂優先」才走這條）。
  //   rank＝關鍵字在清單裡的位置（排最前＝最優先），同 rank 比原本的分數。
  function deityPendingList(s, p, cards, slots) {
    if (!p || p.kind !== 'chest' || !Array.isArray(p.list) || p.list.length !== cards.length ||
        !p.at || p.at <= (state.deityPickerClosedAt || 0) || !s || typeof s.runItemName !== 'function') return null;
    const same = p.list.every((it, i) => {
      if (!it || typeof it.slot !== 'string' || typeof it.item !== 'string') return false;
      const el = (slots[i] || cards[i]).querySelector('.pk-name');
      const visible = String(el && el.textContent || '').trim().replace(/\s+\+\d+$/, '');
      try { return !!visible && visible === String(s.runItemName(it.slot, it.item)); } catch (_) { return false; }
    });
    return same ? p.list : null;
  }

  function deityRank(it) {
    if (!cfg.chestWishFirst || !it || it.slot !== 'deity' || typeof it.item !== 'string') return -1;
    return cfg.deityPriority.indexOf(it.item);
  }

  function chestWishPickIdx(s, p, cards, slots) {
    const wish = String(cfg.chestWishFirst ? (cfg.chestWishList || '') : '').split(/[,，、\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const deityList = deityPendingList(s, p, cards, slots);
    const list = p && Array.isArray(p.list) && p.list.length === cards.length &&
      (!cfg.chestWishFirst || !cfg.deityPriority.length || deityList) ? p.list : null;
    if (deityList) {
      let bestDeity = null;
      deityList.forEach((it, i) => {
        const rank = deityRank(it);
        if (rank < 0) return;
        const sc = scoreChest(it, slots[i]);
        if (!bestDeity || rank < bestDeity.rank || (rank === bestDeity.rank && sc.score > bestDeity.score)) {
          bestDeity = { i, rank, score: sc.score, name: DEITY_NAMES[it.item] || it.item, deity: true };
        }
      });
      if (bestDeity) return bestDeity;
    }
    if (!wish.length) return null;
    let best = null;
    cards.forEach((cardEl, i) => {
      const it = list ? list[i] : null;
      const raw = it ? String(it.item || '') : '';
      const disp = (((slots[i] || cardEl).querySelector('.pk-name') || {}).textContent || '').trim();
      const hay = raw.toLowerCase() + '|' + String(CHEST_ALIAS[raw] || '').toLowerCase() + '|' + disp.toLowerCase();
      let rank = 999;
      for (let w = 0; w < wish.length; w++) { if (hay.indexOf(wish[w]) >= 0) { rank = w; break; } }
      if (rank === 999) return;
      const sc = it ? scoreChest(it, slots[i]) : scoreSlotFromDOM(s, slots[i]);
      if (!best || rank < best.rank || (rank === best.rank && sc.score > best.score)) {
        best = { i, rank, score: sc.score, name: disp || raw || '物品' };
      }
    });
    return best;
  }

  function perkChestTargets(s, list, cards, slots, p) {
    const wish = String(cfg.chestWishFirst ? (cfg.chestWishList || '') : '').split(/[,，、\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const deityList = deityPendingList(s, p, cards, slots);
    if (cfg.chestWishFirst && cfg.deityPriority.length && !deityList) return null;
    const deityCount = cfg.chestWishFirst && deityList ? cfg.deityPriority.length : 0;
    if (!wish.length && !deityCount) return null;
    const evals = cards.map((cardEl, i) => {
      const it = list ? list[i] : null;
      const raw = it ? String(it.item || '') : '';
      const disp = (((slots[i] || cardEl).querySelector('.pk-name') || {}).textContent || '').trim();
      const hay = raw.toLowerCase() + '|' + String(CHEST_ALIAS[raw] || '').toLowerCase() + '|' + disp.toLowerCase();
      const dRank = deityList ? deityRank(deityList[i]) : -1;
      let rank = dRank >= 0 ? dRank : Infinity;
      if (dRank < 0) for (let w = 0; w < wish.length; w++) { if (hay.indexOf(wish[w]) >= 0) { rank = deityCount + w; break; } }
      const ev = it ? scoreChest(it, slots[i]) : scoreSlotFromDOM(s, slots[i]);
      return {
        i, id: raw || disp, it, name: disp || raw || '物品', rank, score: ev.score,
        focused: !!(raw && s.focusedItems && typeof s.focusedItems.has === 'function' && s.focusedItems.has(raw)),
        banished: !!(raw && s.banishedItems && typeof s.banishedItems.has === 'function' && s.banishedItems.has(raw)),
      };
    }).filter((e) => e.id);
    const wanted = evals.filter((e) => e.rank < Infinity);
    return {
      kind: 'chest',
      full: false,
      onBoard: !!wanted.length,
      focusTarget: bestRank(wanted.filter((e) => !e.focused)),
      banishPool: evals.filter((e) => e.rank === Infinity && !e.banished),
      rerollPool: evals.filter((e) => e.rank === Infinity),
    };
  }

  function tryPerkOps(s, pk, p, cards, slots, t, kind) {
    if (kind !== 'skill' && kind !== 'chest') return false;
    if (kind === 'chest' && !cfg.chestPerkOps) return false;
    // 換一局＝換一個 scene 物件（captureScene 只在新場景時換掉 ROBot.scene），次數與節流一起歸零
    if (state.perkScene !== s) { state.perkScene = s; state.opUsed = {}; state.perkOps = 0; state.perkOpsAt = 0; }
    if ((state.perkOpsAt || 0) && t - state.perkOpsAt < ((cfg.fastLock && !state.fastLockFail) ? 140 : Math.min(700, siteFlipLock(cards.length, s) + 60))) return false;   // 跟著站方鎖走，不再固定 700ms
    if ((state.perkOps || 0) >= 8) return false;
    const left = (s && s.perksLeft) || {};
    const mx = (s && s.perksMax) || {};
    if (!Object.keys(mx).length) return false;
    const list = (p && Array.isArray(p.list) && p.list.length === cards.length) ? p.list : null;
    const tg = kind === 'chest' ? perkChestTargets(s, list, cards, slots, p) : perkSkillTargets(s, list, cards, slots);
    if (!tg) return false;
    const tag = kind === 'chest' ? '寶箱' : '技能';

    const click = (act, btn, msg) => {
      if (!btn || btn.disabled) return false;
      state.perkOps = (state.perkOps || 0) + 1;
      state.perkOpsAt = t;
      state.pickerSeen = t;
      state.pickedAt = t;
      if (!state.opUsed) state.opUsed = {};
      state.opUsed[act] = (state.opUsed[act] || 0) + 1;
      ROBot.lastPick = msg;
      pickClick(btn);
      return true;
    };
    const tail = (act) => {
      const key = PERK_ACTS[act].key;
      const cap = perkBudgetCap(act);
      return '（站方剩 ' + Number(left[key] || 0) + (cap ? '／本局自限 ' + perkBudgetLeft(act) + '／' + cap : '') + '）';
    };

    // 照使用者排的順序做，第一個「開著＋站方有次數＋自限還沒用盡＋有合法目標＋站方按鈕真的在」的動作就動手。
    for (const act of normPerkOrder(cfg.perkOrder)) {
      const A = PERK_ACTS[act];
      if (!cfg[A.sw]) continue;
      if ((mx[A.key] || 0) <= 0 || (left[A.key] || 0) <= 0) continue;   // 站方這一桶沒買／已用罄
      if (perkBudgetLeft(act) <= 0) continue;                           // 使用者設的本局數量上限
      if (act === 'focus') {
        const e = tg.focusTarget;
        if (!e) continue;
        const a = cardActionsOf(s, pk, e.i, e.it, kind);
        if (click(act, a && a.focus, tag + '專注：' + e.name + tail(act))) return true;
        continue;
      }
      if (tg.onBoard) continue;   // 牌面已有想要的卡 → 放逐／重抽只是在浪費次數，直接進到選卡
      if (act === 'banish') {
        const e = worstRank(tg.banishPool);
        if (!e) continue;
        const a = cardActionsOf(s, pk, e.i, e.it, kind);
        const extra = kind === 'skill' && !e.isNew ? '（槽滿放逐：本局不再推這張）' : '';
        if (click(act, a && a.banish, tag + '放逐：' + e.name + tail(act) + extra)) return true;
        continue;
      }
      if (act === 'reroll') {
        if (click(act, pk.querySelector('.pk-act[data-act="bar:0"]'), tag + '整組重抽' + tail(act))) return true;
        continue;
      }
      if (act === 'reroll_card') {
        const e = worstRank(tg.rerollPool);
        if (!e) continue;
        const a = cardActionsOf(s, pk, e.i, e.it, kind);
        if (click(act, a && a.reroll, tag + '單卡重抽：' + e.name + tail(act))) return true;
      }
    }

    return false;
  }

  function handlePicker(s) {
    const pk = document.getElementById('picker');
    const visible = pk && !pk.classList.contains('hidden') && !pk.classList.contains('closing');
    const t = now();
    // 舊線升級翻牌上限（0＝不設限）：達上限後不再翻升級牌，改請站方自己存著
    const pickLimit = pickLimitN();
    const pickLimitReached = pickLimit > 0 && (state.runPickCount || 0) >= pickLimit;
    if (!visible) {
      if (state.pickerSeen) state.deityPickerClosedAt = t;
      state.pickerSeen = 0;
      state.perkOps = 0;
      if (state.pickerHiding) {
        // 這裡「不能」放遮罩——站方 q() 的退場（closing→pk-out 要 820ms）才會把 hidden 加回來，
        //   之前在 closing 一出現就拆 ro-hide，使用者看到的就是「選完卡又閃出整排卡片」。
        //   遮罩歸還只交給 MutationObserver（hidden 加回來那一刻）與 F8／關開關時的 releasePickerMask()。
        state.pickerHiding = false;
      }
      // 站方把升級／寶箱待選存進 RO_SAVEUP（#sv-hud 上的 #sv-open），
      //          舊版的 bankedChests／pressBank／#bank-btn 在現行 bundle 已不存在，改成點站方按鈕。
      //          計數照抄站方 RO_SAVEUP：存的升級 = min(roLvSaved, pendingLevelUps)、存的寶箱 = roChests + roChestKeep
      if (s && s.state === 'playing' && !s.player?.dead && t >= ROBot.manualPauseUntil &&
          t - (state.bankPressedAt || 0) > PICK_THROTTLE.bankGap && t - state.pickedAt > 400) {
        const lvSaved = Math.min(Number(s.roLvSaved || 0), Number(s.pendingLevelUps || 0));
        const chestSaved = Number(s.roChests || 0) + (s.roChestKeep ? 1 : 0);
        applyPickLimit(s);
        // 站方 S.openNow() 是 openLv() || openChest()（main@1360100）——按「開啟」一定先跳升級牌。
        // 所以待選裡還有升級牌時整顆先不按（寶箱等一手），否則上限形同虛設；面板調回不設限就照舊。
        const holdForLimit = pickLimitReached && lvSaved > 0;
        const wantLv = cfg.autoPick && lvSaved > 0 && !pickLimitReached;
        const wantCh = (cfg.autoChestAndDrops || cfg.autoStory) && chestSaved > 0 && !holdForLimit;
        const sv = document.getElementById('sv-open');
        if ((wantLv || wantCh) && sv && isVis(sv)) {
          state.bankPressedAt = t;
          sv.click();
          ROBot.lastPick = `自動開啟站方待選（升級 ${lvSaved}／寶箱 ${chestSaved}）…`;
          return true;
        }
      }
      return false;
    }

    // 隱藏選卡時牌面看不到也點不到，手動移動的暫停不擋自動選卡（擋＝凍住看不見的畫面）
    if (t < ROBot.manualPauseUntil && !pickerShouldHide()) return false;
    if (!state.pickerSeen) state.pickerSeen = t;

    const cards = [...pk.querySelectorAll('.pk-card')];
    const slots = [...pk.querySelectorAll('.pk-slot')];
    if (!cards.length) return false;

    // 2. 選卡類型與對應開關（提前算：隱藏選卡要在開卡動畫期間就把視窗壓住）
    //    舊線先把二轉窗拆出來：站方把「Job Lv 50 → 普隆德拉城」結尾的轉職選擇做成同一個 #picker
    //    （dx() 直接呼叫開牌共用的 kr()），兩張 .pk-card、圖示是 assets/icons/job_<id>.png。
    //    從站方資料判（卡片圖示全部對得上二轉 id），不靠標題字串；只認出兩張才當二轉。
    const p = state.pending;
    const isSocketMode = !document.getElementById('lu-sockets')?.classList.contains('hidden');
    const promo = promotionPickerInfo(pk, cards);
    const pkTitle = ((document.getElementById('pk-title') || {}).textContent || '');
    const kindByTitle = /level\s*up|升級|技能/i.test(pkTitle) ? 'skill' : (/寶箱|chest|treasure/i.test(pkTitle) ? 'chest' : '');
    const kindSure = !!(p && p.list && p.list.length === cards.length);
    const kind = promo.all && (promo.hint || cards.length === 2)
      ? 'job'
      : kindSure
        ? p.kind
        : (kindByTitle || (isSocketMode ? 'skill' : 'chest'));
    // 抓不準是升級還是寶箱（例如從站方存放區開出來的待選）時，有任何一項自動選卡開著就照樣壓住
    const autoable = kind === 'job' ? !!jobPrefForFirst(getCurrentJobInfo().baseJob)
      : (kindSure || kindByTitle)
        ? (kind === 'skill' ? cfg.autoPick : (cfg.autoChestAndDrops || cfg.autoStory))
        : (cfg.autoPick || cfg.autoChestAndDrops || cfg.autoStory);

    // 3-3 隱藏選卡：不彈卡、直接依評分選。整層 display:none（站方的 click 與計時照跑），
    //     超過 2.6 秒還沒選成功就還原讓玩家自己選；關閉時完全不碰 #picker。
    //     本線行為：已經點下去了就一路壓到站方加回 hidden 為止（否則會看到 closing／pk-out 退場尾巴），
    //     有在做牌面次數操作（專注、重抽）時多給到 6 秒，避免中途露出來。
    //     注意：這行原本寫「F8 停止就立刻還原牌面」是錯的：停止態根本走不到這段，而遮罩是 display:none，
    //     一旦停在遮住的狀態就整層看不見。真的負責還原的是 loop() 每 tick 的 releasePickerMask()（在 cfg.enabled 判斷之外）。
    const pickedThisRound = state.pickedAt >= state.pickerSeen;
    const hideWindow = 12000;   // 原本 2.6／6 秒選不成功就把牌面還給玩家＝「又跳出來」；改成 12 秒才當作選不下去
    const hideNow = pickerShouldHide() && autoable && (pickedThisRound || t - state.pickerSeen < hideWindow);
    if (hideNow) ensureHideStyle();
    if (pk.classList.contains('ro-hide') !== hideNow) pk.classList.toggle('ro-hide', hideNow);
    state.pickerHiding = hideNow;

    // 舊線升級翻牌上限：畫面已經跳出（玩家自己按 B 拿出來的、或達上限前自然彈的）→
    //    有站方自己那顆「繼續保存」就按它：站方 S.keep() 把整組牌 park 回待選、回到戰鬥，不算腳本翻的牌。
    //    站方只在「另外還有存的」才顯示這列（show = roOpening || st>0），找不到時照原本選掉，
    //    硬把牌面藏起來只會讓玩家對著一張看不見的牌發呆。遮罩要先還原再收，否則會留下牌面不見的狀態。
    if (kind === 'skill' && pickLimitReached) {
      const keepBtn = pk.querySelector('.sv-keep') || (document.getElementById('sv-bar') || pk).querySelector('.sv-keep');
      if (keepBtn && isVis(keepBtn)) {
        if (state.pickerHiding) releasePickerMask();
        keepBtn.click();
        state.pickedAt = t;
        ROBot.lastPick = `升級已達翻牌上限 ${state.runPickCount}/${pickLimit}：按站方「繼續保存」留著`;
        return true;
      }
    }

    // 必須等站方自己的開卡鎖結束，點下去才不會被站方吞掉。
    // 本站鎖的真相＝站方原式 `RO_FP.lock(380 + cards*120)`（main@235029）：
    //   偏好沒開 → 380+120n；開了且不是無盡／locked → min(…, 150)。
    // hidePick 開著＝牌面整層已不在排版裡，等到鎖結束＋16ms 就點，不多等一秒；
    // 沒開＝玩家要看牌，走原本的 460 + 140n + pickDelay。
    // 跳過開卡鎖時不必等；點了 450ms 站方還沒開始收牌＝沒吃，連兩次就自動退回等鎖
    if (state.earlyClickAt && performance.now() - state.earlyClickAt > 450) {
      state.earlyClickAt = 0;
      state.fastLockFailN = (state.fastLockFailN || 0) + 1;
      if (state.fastLockFailN >= 2) state.fastLockFail = true;
    }
    const earlyOk = cfg.hidePick && cfg.fastLock && !state.fastLockFail && kind !== 'job';
    const waitMs = cfg.hidePick
      ? (earlyOk ? 0 : siteFlipLock(cards.length, s) + 16)
      : 460 + cards.length * 140 + (cfg.pickDelay || 200);
    if (t - state.pickerSeen < waitMs) return true;

    // 1. 若裝備替換詢問面 (.pk-slot.asking [data-yes]) 已經翻面出現，點擊確認替換
    const yes = pk.querySelector('.pk-slot.asking [data-yes]');
    if (yes) {
      if (t - state.pickedAt > PICK_THROTTLE.confirmGap) {
        yes.click();
        state.pickedAt = t;
      }
      return true;
    }
    {
      // 同一組牌被換了一批新的 .pk-card（站方開了下一張牌，而輪詢沒看到中間的 hidden）⇒ 新的一輪
      const first = cards[0];
      if (state.pickerCardEl !== first) {
        if (state.pickerCardEl && (state.cardPickedAt || 0) >= state.pickerSeen) { state.pickerSeen = t; state.perkOps = 0; }
        state.pickerCardEl = first;
      }
      const rg = PICK_THROTTLE.retryGap;
      if (!isFinite(rg)) return true;
      if (state.pickedAt >= state.pickerSeen && t - state.pickedAt < rg) return true;
    }

    // 二轉窗單獨處理：只點「[職業] 有偏好而且站方牌面上真的有那張卡」的一張，
    // 比不到就回 false 留在牌面給玩家自己選。絕對不能掉進下面的寶箱／技能評分器——
    // 那是會寫進站方存檔的職業選擇（基底及之前會把它當成 'chest' 亂點其中一張）。
    if (kind === 'job') return tryPromotionPick(s, pk, cards, t);
    if (kind === 'skill' && !cfg.autoPick) return false;
    if (kind === 'chest' && !cfg.autoChestAndDrops && !cfg.autoStory) return false;

    // 2.6 牌面次數操作（舊線升級牌面與寶箱牌面共用一條引擎，照面板排的動作順序走）
    if (tryPerkOps(s, pk, p, cards, slots, t, kind)) return true;

    // 舊線自選優先：自選清單有命中 → 直接選它，不再比分數（牌面次數引擎 tryPerkOps 用的也是同一份清單）
    //   舊線後半這條改成「寶箱偏好＝自訂優先」才走；選 DPS／掉寶率時清單只當牌面次數的目標
    if (kind === 'chest' && cfg.chestWishFirst) {
      const wp = chestWishPickIdx(s, p, cards, slots);
      if (wp) {
        ROBot.lastPick = wp.deity ? '神格優先：' + wp.name + '（第 ' + (wp.rank + 1) + ' 位）' : '自選優先：' + wp.name + '（自選清單第 ' + (wp.rank + 1) + ' 位，' + wp.score + ' 分）';
        pickClick(cards[wp.i]);
        state.pickedAt = t;
        return true;
      }
    }

    let idx = 0;
    let bestEval = { score: -Infinity, reason: '預設' };

    if (p && p.list && p.list.length === cards.length &&
        !(kind === 'chest' && cfg.chestWishFirst && cfg.deityPriority.length && !deityPendingList(s, p, cards, slots))) {
      p.list.forEach((c, i) => {
        const ev = p.kind === 'skill' ? scoreSkill(s, c, slots[i]) : scoreChest(c, slots[i]);
        if (ev.score > bestEval.score) {
          bestEval = ev;
          idx = i;
        }
      });
    } else {
      // Fallback: 直接從 DOM 卡片內容與技能順位清單評分，絕不卡死
      slots.forEach((slotEl, i) => {
        const ev = scoreSlotFromDOM(s, slotEl);
        if (ev.score > bestEval.score) {
          bestEval = ev;
          idx = i;
        }
      });
    }

    const chosenSlot = slots[idx] || cards[idx];
    const nameEl = chosenSlot?.querySelector('.pk-name') || cards[idx];
    const cardName = (nameEl?.textContent || '卡片').trim().slice(0, 18);
    ROBot.lastPick = `${cardName}：${bestEval.score} 分 (${bestEval.reason})`;

    pickClick(cards[idx]);
    if (kind === 'skill') state.runPickCount = (state.runPickCount || 0) + 1;   // 舊線升級翻牌上限：寶箱牌不算（站方寶箱另扣錢）
    state.pickedAt = t;
    return true;
  }

  // =========================================================================
  // 8.5 自動賣物 (透過礦石商人內建「一鍵販賣」，依品質層級販賣；排除插卡、精煉、穿著中與保護中裝備)
  // =========================================================================
  const SELL_QUALITY_LABELS = ['普通', '優良', '稀有', '史詩', '傳說'];
  let tradeStopEpoch = 0;
  const TRADE_STOP = Symbol('trade-stop');
  const interruptedTradeDialogs = new WeakSet();
  let interruptedTradeDialogPending = false;

  function interruptedTradeDialogBlocked(dlg) {
    if (!isVis(dlg)) return false;
    if (interruptedTradeDialogPending) return true;
    const primary = dlg.querySelector('.ro-btn.primary');
    return !!primary && interruptedTradeDialogs.has(primary);
  }

  function beginTradeRun() {
    const epoch = tradeStopEpoch;
    const run = ROBot.scenes;
    const seal = ROBot.seal;
    let awaitingDialog = false;
    let dialogButton = null;
    let confirmationSent = false;
    const cancelled = () => tradeStopEpoch !== epoch || ROBot.seal !== seal || !licSealed();
    const sameRun = () => ROBot.scenes === run;
    const check = () => { if (cancelled()) throw TRADE_STOP; };
    const wait = async (ms) => { await sleep(ms); check(); };
    const rememberDialog = () => {
      const dlg = document.getElementById('npc-dialog');
      const button = isVis(dlg) && dlg.querySelector('.ro-btn.primary');
      if (button) dialogButton = button;
    };
    return {
      cancelled, sameRun, check, wait,
      expectDialog() { awaitingDialog = true; dialogButton = null; },
      rememberDialog,
      finishedDialog() { awaitingDialog = false; },
      confirmationSent() { awaitingDialog = false; confirmationSent = true; },
      interrupted(label) {
        if (!cancelled()) return;
        if (awaitingDialog) {
          rememberDialog();
          if (dialogButton) interruptedTradeDialogs.add(dialogButton);
          else interruptedTradeDialogPending = true;
        }
        if (sameRun()) {
          ROBot.autoSellDoneForRun = true;
          ROBot.autoStoreDoneForRun = true;
          ROBot.equipStatus = confirmationSent
            ? label + '：已停止；先前確認可能已送出，請手動檢查結果'
            : label + '：已停止；請手動檢查畫面，本次略過賣物及存倉';
        }
      },
    };
  }

  // ── 販售階級上限（圖三）───────────────────────────────────────────
  //   站方「一鍵販賣」只有品質勾選與插卡／精煉排除，沒有階級這一欄；有階級篩選的是站方 assistant
  //   那顆「商店販售上限」，它的做法是逐格讀站方自己的 tooltip 拿 Tier，再點格子讓站方標 .picked，
  //   最後按站方 #shop-sell-btn 與確認框 ⇒ 這裡沿用同一條路：只點站方自己渲染的控件，不讀也不改站方記憶體。
  //   讀不到 Tier（站方改版、初始裝不掛 Tier、tooltip 沒清乾淨）就保留不賣 ⇒ 設了上限只會賣得更少，不會更多。
  //
  //   插卡（.36 起這條也排除）：站方 shop 的格子本身不畫卡（站方模版只有 .qs-up 精煉／升星徽章），
  //   只有 hover 後的 tooltip 會多出「卡片: …」那一列：有卡孔才輸出，值是卡片名稱或「空的卡片插槽：N 個」，
  //   完全沒卡孔就整列不出現。「Cartas」這個鍵站方字典有三語（卡片／Cards／Cartas），空插槽語也逐語抄齊；
  //   加上點擊後站方自己印在 #shop-info 的那句（判準是它自己的 cards.some(Boolean)）與一鍵販賣面板上的
  //   「包含已插卡 N」計數 ⇒ 三套字串各自獨立，任一過期最多讓我們多保留裝備（讀不懂就當成有卡），不會把插卡的賣掉。
  const CARD_LINE_RE = /^\s*(?:卡片|Cartas|Cards)\s*[:：]/;                        // 站方 `${c("Cartas")}: …`
  const CARD_EMPTY_RE = [/huecos para cartas libres/i, /free card sockets?/i, /espa[cç]os? livres para cartas/i, /空的卡片插槽/];
  const CARD_TOKEN_RE = /huecos|cartas libres|card socket|卡片插槽|encajad|插卡|卡牌/i;   // 值裡的重複字彙：哪天站方改標籤，值還有牙
  const CARD_NOTE_RE = [/cartas encajadas vuelven a tu [áa]lbum/i, /slotted cards go back to your album/i,
    /cartas inseridas voltam/i, /販賣時，鑲嵌的卡片會回到你的卡冊/];

  function shopCellQuality(cell) {
    const tags = [...cell.classList].filter((n) => /^q\d+$/.test(n));
    if (!tags.length) return 0;                                  // 站方普通裝備不掛 q class
    return tags.length === 1 && /^q[0-4]$/.test(tags[0]) ? Number(tags[0].slice(1)) : null;
  }

  // 一次 hover 同時拿階級與插卡狀態；card＝no-line（站方說這件沒卡孔）／empty（有孔沒卡）／carded／unknown
  function shopCellProbe(cell, grid) {
    try {
      grid.dispatchEvent(new MouseEvent('mouseleave'));          // 先收掉上一格殘留的 tooltip，才不會讀錯裝備
      if (document.querySelector('.tooltip.item-tip:not(.hidden)')) return { tier: null, card: 'unknown' };
      cell.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      const tip = document.querySelector('.tooltip.item-tip:not(.hidden)');
      if (!tip) return { tier: null, card: 'unknown' };
      const head = tip.querySelector('.tip-item .muted');
      const m = head ? String(head.textContent).match(/\bTier\s+(10|[1-9])\b/i) : null;
      const anyLine = (re) => [...tip.querySelectorAll('.muted')].find((el) => re.test(String(el.textContent)));
      const line = anyLine(CARD_LINE_RE) || anyLine(CARD_TOKEN_RE);   // 標籤認得、或值認得，都算卡片行
      const card = !line ? 'no-line' : (CARD_EMPTY_RE.some((re) => re.test(String(line.textContent))) ? 'empty' : 'carded');
      return { tier: m ? Number(m[1]) : null, card };
    } catch (_) {
      return { tier: null, card: 'unknown' };
    } finally {
      try { grid.dispatchEvent(new MouseEvent('mouseleave')); } catch (_) {}
    }
  }

  // 站方一鍵販賣面板自己報的「包含已插卡 N」（它算的是排除初始裝後的池子，只會比我們的小）
  function siteCardedCount() {
    const box = document.getElementById('shop-quick');
    const label = box && [...box.querySelectorAll('label')].find((l) => l.querySelector('[data-qo="cards"]'));
    const small = label && label.querySelector('small');
    const digits = small ? String(small.textContent).replace(/[^0-9]/g, '') : '';
    const n = digits ? Number(digits) : NaN;   // 站方改印「—」這類佔位符時當作讀不到，不會誤讀成 0
    return Number.isFinite(n) ? n : null;
  }

  async function runTierSell(trade, shop, wantQ, qLabel, tierMax) {
    const grid = document.getElementById('shop-items');
    if (!grid || !isVis(shop()) || !document.getElementById('shop-sell-btn')) {
      ROBot.equipStatus = `自動賣物：站方沒有階級販售介面 (T${tierMax} 以下)`;
      return;
    }
    // 站方每點一次格子就把 #shop-items 整區重繪（r() 重排 innerHTML）⇒ 舊元素會脫離文件，一律靠 data-uid 現查
    const cellMap = () => {
      const m = new Map();
      for (const c of grid.querySelectorAll('.shop-cell[data-uid]')) m.set(c.dataset.uid, c);
      return m;
    };
    const clearPicks = () => {
      const chip = document.querySelector('#shop-quality [data-q="none"]');   // 站方自己的「取消全選」
      if (chip) { try { chip.click(); } catch (_) {} }
    };
    const abortWith = (msg) => { clearPicks(); ROBot.equipStatus = msg; updateMonitorUI(); };

    const pool = [...grid.querySelectorAll('.shop-cell[data-uid]:not(.worn):not(.safe)')];
    const scan = pool.slice(0, 200);                                          // 護欄：一趟最多探 200 格
    const picks = [];
    let noTier = 0, hasCard = 0, noInfo = 0, refined = 0, capped = false;
    for (const cell of scan) {
      trade.check();
      const pr = shopCellProbe(cell, grid);                                   // 先探再篩：插卡計數要涵蓋整池才比得過站方報的 N
      if (pr.card === 'carded') { hasCard++; continue; }                      // 站方 tooltip 說有卡 ⇒ 保留
      if (pr.card === 'unknown') { noInfo++; continue; }                       // tooltip 沒起來 ⇒ 當成有卡，不賣
      const q = shopCellQuality(cell);
      if (q === null || !wantQ[q]) continue;
      const uid = cell.dataset.uid;
      if (!uid) continue;
      if (pr.tier === null) { noTier++; continue; }                           // 讀不到階級 ⇒ 保留不賣
      if (pr.tier > tierMax) continue;
      if (cell.querySelector('.qs-up')) { refined++; continue; }              // 站方自己貼的 +精煉／★升星徽章（語言無關）
      if (picks.length >= 120) { capped = true; continue; }                    // 單趟護欄：一次最多選 120 格
      picks.push(uid);
    }

    const siteN = siteCardedCount();
    if (siteN !== null && scan.length === pool.length && hasCard + noInfo < siteN) {
      abortWith(`自動賣物：站方報 ${siteN} 件已插卡、腳本只認到 ${hasCard + noInfo} 件 ⇒ 插卡字彙可能過期，本次整批不賣`);
      return;
    }
    const tail = (hasCard ? `；${hasCard} 件已插卡保留` : '') + (noTier ? `；${noTier} 件讀不到階級已保留` : '') +
      (noInfo ? `；${noInfo} 件讀不到插卡狀態已保留` : '') + (refined ? `；${refined} 件已精煉保留` : '') +
      (capped ? '；已達單趟 120 件選取上限' : '') +
      (pool.length > scan.length ? `；池子 ${pool.length} 格、本趟只探前 ${scan.length} 格` : '');
    if (!picks.length) {
      ROBot.equipStatus = `自動賣物：T${tierMax} 以下 (${qLabel}) 沒有符合的裝備` + tail;
      updateMonitorUI();
      return;
    }
    ROBot.equipStatus = `自動賣物：T${tierMax} 以下 (${qLabel}) 選取 ${picks.length} 件…`;
    updateMonitorUI();
    let picked = 0, backstop = 0;
    for (let i = 0; i < picks.length; i++) {
      trade.check();
      const uid = picks[i];
      let cell = cellMap().get(uid);
      if (!cell) { abortWith(`自動賣物：選取過程中站方重新整理，格子已不見（本次未賣出）`); return; }
      if (cell.classList.contains('picked')) { picked++; continue; }
      cell.click();
      cell = cellMap().get(uid);
      if (!cell) { abortWith(`自動賣物：選取過程中站方重新整理，格子已不見（本次未賣出）`); return; }
      if (!cell.classList.contains('picked')) { abortWith(`自動賣物：站方不接受選取，已停止 (T${tierMax} 以下)`); return; }
      const info = document.getElementById('shop-info');
      if (info && CARD_NOTE_RE.some((re) => re.test(String(info.textContent)))) {
        cell.click();                                                          // 站方自己說這件有插卡 ⇒ 反選回來
        cell = cellMap().get(uid);
        if (cell && cell.classList.contains('picked')) { abortWith('自動賣物：插卡裝備反選失敗，整批暫停'); return; }
        backstop++;
      } else picked++;
      if (i % 10 === 9) await trade.wait(30);                                   // 每十格讓站方重繪歸位，也才查得到停止旗
    }
    if (!picked) {
      abortWith(`自動賣物：T${tierMax} 以下 (${qLabel}) 的 ${backstop} 件經站方確認都有插卡，全部保留`);
      return;
    }
    await trade.wait(150);
    const sellBtn = document.getElementById('shop-sell-btn');
    if (!sellBtn || sellBtn.disabled) { abortWith('自動賣物：選取後站方未開放賣出鈕'); return; }
    trade.expectDialog();
    sellBtn.click();
    trade.rememberDialog();
    await trade.wait(250);
    const dlg = document.getElementById('npc-dialog');
    const okBtn = isVis(dlg) ? dlg.querySelector('#npc-options .ro-btn.primary') : null;
    if (!okBtn) { abortWith('自動賣物：未出現確認視窗'); return; }
    trade.confirmationSent();
    okBtn.click();
    await trade.wait(900);
    ROBot.equipStatus = `自動賣物：已販賣 ${picked} 件 T${tierMax} 以下 (${qLabel})` +
      (backstop ? `；${backstop} 件經站方確認有插卡已保留` : '') + tail;
  }

  async function runAutoSell(manualTrigger = false) {
    if (!licSealed()) return;
    if (equipmentTradeBlocked()) return;
    if (ROBot.autoSellRunning) return;
    if (interruptedTradeDialogPending || interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) {
      ROBot.equipStatus = '賣物或存倉已中斷，請手動處理對話框；若後續仍被攔住，重新整理頁面可解除保護';
      updateMonitorUI();
      return;
    }
    if (!(document.body && document.body.classList.contains('in-lobby'))) {
      if (manualTrigger) {
        ROBot.equipStatus = '請先回到普隆德拉大廳再執行賣物';
        updateMonitorUI();
      }
      return;
    }
    const trade = beginTradeRun();
    ROBot.autoSellRunning = true;
    ROBot.equipStatus = '自動賣物：開啟礦石商人...';
    updateMonitorUI();

    let openedByUs = false;
    const shop = () => document.getElementById('shop');
    try {
      if (!isVis(shop())) {
        const vendor = ROBot.lobby && Array.isArray(ROBot.lobby.npcs)
          ? ROBot.lobby.npcs.find((n) => n.id === 'vendor')
          : null;
        if (!vendor || typeof vendor.onTalk !== 'function') {
          ROBot.equipStatus = '自動賣物：找不到礦石商人';
          return;
        }
        vendor.onTalk();
        openedByUs = true;
        for (let i = 0; i < 25 && !isVis(shop()); i++) await trade.wait(100);
      }
      if (!isVis(shop())) {
        ROBot.equipStatus = '自動賣物：礦石商人視窗未開啟';
        return;
      }

      const sellTab = shop().querySelector('.tab-btn[data-shop="sell"]');
      if (sellTab && !sellTab.classList.contains('active')) {
        sellTab.click();
        await trade.wait(200);
      }
      const allChip = document.querySelector('#shop-filters [data-f="all"]');
      if (allChip && !allChip.classList.contains('active')) {
        allChip.click();
        await trade.wait(200);
      }

      // 每次勾選都會重繪 #shop-quick，因此每一步都重新查詢
      const setCb = async (sel, want) => {
        trade.check();
        const box = document.getElementById('shop-quick');
        const cb = box && box.querySelector(sel);
        if (cb && cb.checked !== want) {
          cb.checked = want;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
          await trade.wait(80);
        }
      };
      if (!document.getElementById('shop-quick')) {
        ROBot.equipStatus = '自動賣物：找不到一鍵販賣功能';
        return;
      }
      const wantQ = [0, 1, 2, 3, 4].map((q) => !!(cfg.sellQualities && cfg.sellQualities[q]));
      const qLabel = SELL_QUALITY_LABELS.filter((_, q) => wantQ[q]).join('/') || '未勾選';
      if (!wantQ.some(Boolean)) {
        ROBot.equipStatus = '自動賣物：尚未勾選任何要販賣的品質';
        return;
      }
      for (let q = 0; q <= 4; q++) await setCb(`[data-qs="${q}"]`, wantQ[q]);
      await setCb('[data-qo="cards"]', false);
      await setCb('[data-qo="ref"]', false);
      trade.check();

      const tierMax = Math.max(0, Math.min(10, Math.round(Number(cfg.sellTierMax) || 0)));
      if (tierMax > 0) {
        await runTierSell(trade, shop, wantQ, qLabel, tierMax);
        return;
      }
      const btn = document.getElementById('shop-quick-btn');
      if (!btn || btn.disabled) {
        ROBot.equipStatus = `自動賣物：沒有符合條件的裝備 (${qLabel})`;
        return;
      }
      const m = (btn.textContent || '').match(/（(\d+)\s*件\s*·\s*([\d,]+)\s*點）/);
      trade.expectDialog();
      btn.click();
      trade.rememberDialog();
      await trade.wait(250);
      const dlg = document.getElementById('npc-dialog');
      const okBtn = isVis(dlg) ? dlg.querySelector('#npc-options .ro-btn.primary') : null;
      if (!okBtn) {
        ROBot.equipStatus = '自動賣物：未出現確認視窗';
        return;
      }
      trade.confirmationSent();
      okBtn.click();
      await trade.wait(900);
      ROBot.equipStatus = m
        ? `自動賣物：已販賣 ${m[1]} 件 (${qLabel})，獲得 ${m[2]} 卡普拉點數`
        : `自動賣物：已販賣 ${qLabel} 裝備`;
    } catch (err) {
      if (err !== TRADE_STOP) ROBot.equipStatus = '自動賣物：執行失敗，請手動檢查';
    } finally {
      // 只收我們自己開起來的視窗；使用者手動開的商人窗留著，別把人家的畫面搶走。
      if (!trade.cancelled() && openedByUs && isVis(shop())) {
        ROBot.equipStatus += ' · 商人：關閉';
        await closeSiteWindow(() => isVis(shop()), 'shop-close', '商人', trade.cancelled);
      }
      trade.interrupted('自動賣物');
      if (trade.sameRun()) ROBot.autoSellDoneForRun = true;
      ROBot.autoSellRunning = false;
      updateMonitorUI();
    }
  }

  // =========================================================================
  // 7.6 舊線自動存倉
  // =========================================================================
  // 只點站方卡普拉倉庫 (RO_KS) 自己的按鈕：站方本身就排除「穿在身上／初始裝／已設保護」的裝備，
  // 而且提供 #ks-undo（最多 20 步）復原，所以這一步是可逆的，不碰公會倉庫（有每日額度與管理員鎖定）。
  const KAFRA_NPC = (lobby) => {
    if (!lobby || !Array.isArray(lobby.npcs)) return null;
    return lobby.npcs.find((n) => n && typeof n.onTalk === 'function' &&
      /^(kafra|kafr|warehouse|store|kstorage)$/i.test(String(n.id || ''))) ||
      lobby.npcs.find((n) => n && typeof n.onTalk === 'function' &&
        /kafra|倉庫|卡普拉/i.test(`${n.id || ''} ${n.name || ''} ${n.look || ''}`)) || null;
  };

  // 站方的視窗都是 overlay + .hidden，關閉鈕是站方自己綁的 onclick（#shop-close／#ks-close）。
  // 點一次沒關就再點（站方重繪會換掉按鈕），三次還在就講明要玩家自己關，不要在背後硬拆 DOM。
  async function closeSiteWindow(visible, closeId, label, cancelled = () => false) {
    for (let i = 0; i < 3 && visible() && !cancelled(); i++) {
      const btn = document.getElementById(closeId);
      if (!btn) break;
      btn.click();
      await sleep(160);
    }
    if (cancelled()) return false;
    if (visible()) {
      ROBot.equipStatus = `${label}視窗關不掉，請按 Esc 或手動關閉`;
      return false;
    }
    return true;
  }

  async function runAutoStore(manualTrigger = false) {
    if (!licSealed()) return;
    if (equipmentTradeBlocked()) return;
    if (ROBot.autoStoreRunning) return;
    if (interruptedTradeDialogPending || interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) {
      ROBot.equipStatus = '賣物或存倉已中斷，請手動處理對話框；若後續仍被攔住，重新整理頁面可解除保護';
      updateMonitorUI();
      return;
    }
    if (!(document.body && document.body.classList.contains('in-lobby'))) {
      if (manualTrigger) {
        ROBot.equipStatus = '請先回到普隆德拉大廳再執行存倉';
        updateMonitorUI();
      }
      return;
    }
    const trade = beginTradeRun();
    ROBot.autoStoreRunning = true;
    ROBot.equipStatus = '自動存倉：開啟卡普拉倉庫…';
    updateMonitorUI();

    const ks = () => document.getElementById('kstorage');
    let openedByUs = false;
    try {
      if (!isVis(ks())) {
        const npc = KAFRA_NPC(ROBot.lobby);
        if (!npc) {
          ROBot.equipStatus = '自動存倉：找不到卡普拉倉庫 NPC（請先開一次倉庫讓腳本認得）';
          return;
        }
        trade.expectDialog();
        npc.onTalk();
        trade.rememberDialog();
        openedByUs = true;
        for (let i = 0; i < 25 && !isVis(ks()); i++) {
          // 站方 NPC 對話需要先確認選項：倉庫是對話框的主按鈕
          const dlg = document.getElementById('npc-dialog');
          if (isVis(dlg)) {
            const go = dlg.querySelector('#npc-options .ro-btn.primary') || dlg.querySelector('.ro-btn.primary');
            if (go && !go.disabled) {
              trade.expectDialog();
              go.click();
              trade.rememberDialog();
            }
          }
          await trade.wait(100);
        }
      }
      trade.finishedDialog();
      if (!isVis(ks())) {
        ROBot.equipStatus = '自動存倉：倉庫視窗未開啟';
        return;
      }
      // 站方只在「有可存且未設保護」時啟用按鈕；分類不是全部時會多出一顆「存入全部沒穿的」
      const allChip = ks().querySelector('[data-f="all"]');
      if (allChip && !allChip.classList.contains('active')) {
        allChip.click();
        await trade.wait(200);
      }
      // 站方的批次存入一律先開確認窗（M.confirm → Ae() 寫進 #npc-dialog，主鈕＝.ro-btn.primary）；
      // 舊線以前只按按鈕再 sleep，確認窗留在那裡 ⇒ 一件都沒存，卻回報「倉庫共 N 件」（那是 #ks-status 的固定文字）。
      const pickPutBtn = () => { const all = ks().querySelector('#ks-put-all'); return (all && !all.disabled ? all : ks().querySelector('#ks-put-f')) || null; };
      // 分類不是全部、或搜尋框有字時，#ks-put-f 只代表「存入目前分類」；這種情況站方才多渲染 #ks-put-all（走 bagAll）⇒ 優先它。
      const firstBtn = pickPutBtn();
      if (!firstBtn || firstBtn.disabled) {
        ROBot.equipStatus = '自動存倉：背包沒有可存的裝備（穿著／初始／受保護不存）';
        return;
      }
      const putYes = () => {
        const dlg = document.getElementById('npc-dialog');
        if (!isVis(dlg)) return null;
        if (!/存進|存入/.test((dlg.querySelector('#npc-text')?.textContent || ''))) return null;  // 只點站方那張存入確認，別亂按別的 NPC 對話
        return dlg.querySelector('#npc-options .ro-btn.primary') || dlg.querySelector('.ro-btn.primary');
      };
      const readNote = () => {
        const el = document.getElementById('ks-note');
        const txt = ((el && el.textContent) || '').trim();
        return /點背包的裝備＝存進/.test(txt) ? '' : txt;   // 站方沒動作時這裡是教學文案，不是結果
      };
      const pressPut = async () => {
        trade.check();
        const btn = pickPutBtn();
        if (!btn || btn.disabled) return '';
        trade.expectDialog();
        btn.click();
        trade.rememberDialog();
        await trade.wait(260);
        const yes = putYes();
        if (!yes) return 'confirm-missing';
        trade.confirmationSent();
        yes.click();
        await trade.wait(700);
        return readNote();
      };
      const numOf = (re, s) => Number((String(s).match(re) || [])[1] || 0);
      let note = await pressPut();
      trade.check();
      let stored = numOf(/存入\s*(\d+)\s*件/, note);
      let left = numOf(/剩下\s*(\d+)\s*件/, note);
      // 倉庫是一頁一頁算的：站方 batchPut 只往「目前這一頁」放，滿了就把剩下的留在背包（實測訊息「『頁名』滿了，剩下 N 件留在背包」）
      // ⇒ 換一頁再按一次。最多再跳兩頁，避免倉庫被腳本一路開新的。
      // 站方點頁鈕會重繪整個 #ks-pages，所以「已試過的頁」只能記 data-p（元素參考會失效），也不能回頭再按同一頁。
      const maxHops = 2;
      const pageKeyOf = (b) => String(b.dataset?.p ?? b.getAttribute?.('data-p') ?? b.textContent ?? '').trim();
      const pageBtns = () => [...document.querySelectorAll('#ks-pages [data-p]:not(.lock)')];
      const triedPages = new Set();
      for (let hop = 0; hop < maxHops && left > 0; hop++) {
        const btns = pageBtns();
        const here = btns.find((b) => b.classList.contains('active'));
        if (here) triedPages.add(pageKeyOf(here));
        const next = btns.find((b) => !b.classList.contains('active') && !triedPages.has(pageKeyOf(b)));
        if (!next) break;
        triedPages.add(pageKeyOf(next));
        next.click();
        await trade.wait(320);
        const again = await pressPut();
        trade.check();
        if (!again || again === 'confirm-missing') break;
        stored += numOf(/存入\s*(\d+)\s*件/, again);
        left = numOf(/剩下\s*(\d+)\s*件/, again);
        note = again;
      }
      const untried = pageBtns().filter((b) => !b.classList.contains('active') && !triedPages.has(pageKeyOf(b))).length;
      const undoBtn = document.getElementById('ks-undo');
      const detail = note && note !== 'confirm-missing' ? note : '';
      ROBot.equipStatus = detail
        ? `自動存倉：${detail}${left ? (untried ? ` · 還有 ${untried} 頁沒換（腳本最多換 ${maxHops} 頁），${left} 件留在背包` : ` · 沒有更多頁可換，${left} 件留在背包`) : ''}`
        : (note === 'confirm-missing'
          ? '自動存倉：按了存入但站方的確認窗沒出現（怕亂按別的對話，腳本沒有自己亂點）'
          : (undoBtn && !undoBtn.disabled ? `自動存倉：已存入${stored ? ` ${stored} 件` : ''}（可點倉庫「復原」取消）` : '自動存倉：背包沒有可存的裝備'));
      if (openedByUs) {
        const closeBtn = document.getElementById('ks-close');
        if (closeBtn) closeBtn.click();
        await trade.wait(150);
      }
    } catch (err) {
      if (err !== TRADE_STOP) ROBot.equipStatus = '自動存倉：執行失敗，請手動檢查';
    } finally {
      // 關窗一律寫在 finally：走早退（找不到 NPC／視窗沒開／背包沒有可存的裝備）時，
      // 視窗往往是我們自己才剛開起來的，留著就是「倉庫不會關閉」。
      if (!trade.cancelled() && (openedByUs || manualTrigger) && isVis(ks())) {
        ROBot.equipStatus += ' · 倉庫：關閉';
        await closeSiteWindow(() => isVis(ks()), 'ks-close', '倉庫', trade.cancelled);
      }
      trade.interrupted('自動存倉');
      if (trade.sameRun()) ROBot.autoStoreDoneForRun = true;
      ROBot.autoStoreRunning = false;
      updateMonitorUI();
    }
  }

  // =========================================================================
  // 7.65 0.18.9.38 自動卡片回收（廣場 NPC「卡片回收員」#cardrecycle）
  //   站方契約（站方快照 main-hzjm14／main-hzjm15 現讀，char 偏移）：
  //     addNpc("cardrecycle", …) → ROBot.lobby.npcs 每顆都帶 onTalk，叫它就等同玩家自己點回收員（不造窗、不打站方任何 API）
  //     #cardrecycle 視窗 → .cr-tabs[data-tab="recycle"] 分頁、#cr-keep「每種保留 __ 張」、#cr-all「全部選取」、#cr-go「回收」、#cr-sum「已選 N 張」、#cr-close
  //     #cr-all 的 onclick 直接讀那顆 input 的 value（不是讀站方設定）⇒ 填數字再按站方那顆就好，不用派事件
  //     站方 batch() 自己會：每種留 keep 張、跳過上鎖的卡 🔒、沒勾「包含小王／MVP」時也不選那兩類 ⇒ 腳本不重算卡冊
  //     沒有可回收的卡時站方把 #cr-go 設成 disabled；按下後站方先彈自己的確認窗（#npc-dialog）
  //   回收不可逆 ⇒ 只代按站方那幾顆鈕，確認窗只認「要回收 N 張卡片」那張對話，別的 NPC 對話一概不點；
  //   按了〔停止〕（tradeStopEpoch++）⇒ 只幫站方的確認窗點取消，一張卡都不回收。
  // =========================================================================
  async function runAutoRecycle() {
    if (!licSealed()) return;
    if (ROBot.autoRecycleRunning) return;
    if (equipmentTradeBlocked()) return;
    if (interruptedTradeDialogPending || interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) {
      ROBot.equipStatus = '賣物或存倉已中斷，請手動處理對話框；若後續仍被攔住，重新整理頁面可解除保護';
      updateMonitorUI();
      return;
    }
    if (!(document.body && document.body.classList.contains('in-lobby'))) return;
    const epoch = tradeStopEpoch;
    const run = ROBot.scenes;
    const seal = ROBot.seal;
    const cancelled = () => tradeStopEpoch !== epoch || ROBot.seal !== seal || !licSealed();
    const wait = async (ms) => { await sleep(ms); if (cancelled()) throw TRADE_STOP; };
    // 站方 M.confirm 會把焦點丟到最後一顆（＝確定）：bundle 原文 s.lastElementChild?.focus() ⇒ 自己按出來的確認窗一定要收掉；
    //   但「停止」常常落在 wait() 的 throw，根本走不到下面那條取消分支 ⇒ 收窗寫成一顆工具，讓兩條路徑共用。
    const dismissRecycleConfirm = () => {
      const d = document.getElementById('npc-dialog');
      if (!isVis(d) || !/要回收/.test(String((d.querySelector('#npc-text') || {}).textContent || ''))) return false;
      const nb = d.querySelector('#npc-options button:not(.primary)');
      if (!nb) return false;
      nb.click();
      return true;
    };
    ROBot.autoRecycleRunning = true;
    ROBot.equipStatus = '自動卡片回收：開啟卡片回收員…';
    updateMonitorUI();

    const cr = () => document.getElementById('cardrecycle');
    let openedByUs = false;
    try {
      const keep = Math.min(10, Math.max(0, Math.floor(Number(cfg.recycleKeep) || 0)));
      if (!isVis(cr())) {
        const rec = ROBot.lobby && Array.isArray(ROBot.lobby.npcs)
          ? ROBot.lobby.npcs.find((n) => n && n.id === 'cardrecycle' && typeof n.onTalk === 'function')
          : null;
        if (!rec) {
          ROBot.equipStatus = '自動卡片回收：這一開的廣場沒有卡片回收員（站方還沒掛這顆 NPC）';
          return;
        }
        rec.onTalk();
        openedByUs = true;
        for (let i = 0; i < 25 && !isVis(cr()); i++) await wait(100);
      }
      if (!isVis(cr())) {
        ROBot.equipStatus = '自動卡片回收：卡片回收員視窗未開啟';
        return;
      }
      const crTab = cr().querySelector('.cr-tabs [data-tab="recycle"]');
      if (crTab && !crTab.classList.contains('active')) { crTab.click(); await wait(200); }
      const keepInp = document.getElementById('cr-keep');
      const allBtn = document.getElementById('cr-all');
      if (!keepInp || !allBtn) {
        ROBot.equipStatus = '自動卡片回收：站方視窗裡找不到「每種保留／全部選取」（站方版次不同，腳本沒有自己算卡冊）';
        return;
      }
      if (keepInp.value !== String(keep)) { keepInp.value = String(keep); await wait(60); }
      allBtn.click();
      await wait(220);
      // 「全部選取」會整區重繪 ⇒ 下面的節點要重新查，舊節點已經從 DOM 上摘掉了
      const goBtn = document.getElementById('cr-go');
      const sumTxt = String((document.getElementById('cr-sum') || {}).textContent || '');
      const picked = (sumTxt.match(/已選\s*([\d,]+)\s*張/) || [])[1] || '';
      if (!goBtn) {
        ROBot.equipStatus = `自動卡片回收：選了${picked ? ` ${picked} 張` : '卡'}但看不到站方的「回收」鈕`;
        return;
      }
      if (goBtn.disabled) {
        ROBot.equipStatus = `自動卡片回收：每種保留 ${keep} 張之下沒有可回收的卡（上鎖的與沒勾的種類，站方自己跳過）`;
        return;
      }
      goBtn.click();
      await wait(260);
      const dlg = document.getElementById('npc-dialog');
      const isRecycleConfirm = isVis(dlg) && /要回收/.test(String((dlg.querySelector('#npc-text') || {}).textContent || ''));
      if (cancelled() || !cfg.enabled) {
        // 「停止」只擋代按：站方的確認窗是我們自己按出來的，所以只幫它點「取消」，一張卡都不回收
        const dismissed = dismissRecycleConfirm();
        ROBot.equipStatus = `自動卡片回收：${cfg.enabled ? '已按「停止」' : '主開關已關'}⇒ ${dismissed ? '只點站方的取消' : '確認窗本來就沒出現'}，${picked ? `那 ${picked} 張` : '卡'}沒有回收`;
        return;
      }
      const yes = isRecycleConfirm
        ? dlg.querySelector('#npc-options .ro-btn.primary') || dlg.querySelector('.ro-btn.primary')
        : null;
      if (!yes) {
        ROBot.equipStatus = `自動卡片回收：選了${picked ? ` ${picked} 張` : '卡'}但站方的確認窗沒出現（怕亂按別的對話，腳本沒有自己按確定）`;
        return;
      }
      yes.click();
      await wait(900);
      ROBot.equipStatus = `自動卡片回收：已回收${picked ? ` ${picked} 張` : ''}（每種保留 ${keep} 張）`;
    } catch (err) {
      if (err === TRADE_STOP) {
        const dismissed = dismissRecycleConfirm();
        if (ROBot.scenes === run) ROBot.equipStatus = dismissed
          ? '自動卡片回收：已停止；只點站方的取消關掉確認窗，卡片沒有回收'
          : '自動卡片回收：已停止；腳本沒有自己按確定，卡片沒有回收';
      } else ROBot.equipStatus = '自動卡片回收：執行失敗，請手動檢查';
    } finally {
      // 關窗一律寫在 finally：早退（找不到 NPC／視窗沒開／沒有可回收的卡）時，視窗往往是我們自己才剛開起來的。
      if (!cancelled() && openedByUs && isVis(cr())) {
        ROBot.equipStatus += ' · 回收員：關閉';
        await closeSiteWindow(() => isVis(cr()), 'cr-close', '卡片回收員', cancelled);
      }
      if (ROBot.scenes === run) ROBot.autoRecycleDoneForRun = true;
      ROBot.autoRecycleRunning = false;
      updateMonitorUI();
    }
  }

  // =========================================================================
  // 7.6b 信箱代按（V0.17.0.6：站在原地直接領，先領取、才刪除；V0.17.0.7：每輪留一筆紀錄）
  //   站方信箱窗原本只能走到郵差面前點開；本節改成呼叫站方自己那顆 NPC 的 onTalk()，
  //   等同玩家自己點郵差（不造窗、不打站方任何 API），窗開了以後照舊只「代按」站方那兩顆批次鈕。
  //   順序寫死：領取（等站方 in-flight 結束）→ 一鍵刪除（三重閘）→ 自己開的窗自己關（#mb-close）。
  //   實數（站方快照 ch3-nolock-r23back／main-BNOcv2PN.hz3513b907.js）：
  //     addNpc("postman","npc_postman",…,211,910,0,()=>Gq(...)) → npcs 陣列每顆都帶 onTalk
  //     RO_MAILALL @2020830 → #mb-claimall「全部領取（N）」，onclick 走 G.uc({ op: 'mailAll' })
  //     RO_MAILDEL @2023993 → #mb-delall「一鍵刪除」，確認窗寫死 G.ask('郵差','確定要刪除 <b>N</b> 封信嗎？…')
  //     sync(e,busy) @1481916 → 兩顆鈕處理中 disabled、沒料時 hidden，結果寫進 #mb-note
  //   口徑：以上三個 @數字是站方快照字串的 char 偏移（String.indexOf），不是位元組（同一位置：char 2,020,830 → byte 2,317,168）
  // =========================================================================
  const MAIL_RETRY_MS = 20000;   // 站方背包裝備已滿時「全部領取」會一直留料，20 秒才補一次
  const MAIL_MAX_PASS = 3;       // 同一扇開著的信箱最多補三輪，之後要關窗再開才算新一輪
  const MAIL_LOG_KEEP = 10;      // 每輪紀錄只留最近 10 筆（記憶體，重新整理就清）
  function mailNote() {
    const el = document.getElementById('mb-note');
    return ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  }
  // 站方那層包裝會先 n=true → sync(disabled) → await → n=false → sync，等它自己放回可按狀態就好
  async function waitMailIdle(btn) {
    for (let i = 0; i < 24; i++) {
      await sleep(250);
      if (!isVis(btn) || !btn.disabled) return true;
    }
    return false;
  }
  // 站在原地開窗：只叫站方自己的 NPC onTalk()（等同玩家點郵差）。未登入／未選角、局內、別的對話開著、或二轉牌面在場時一律不碰。
  function openMailboxByNpc() {
    if (isSceneActive(ROBot.scene)) return false;
    if (!(ROBot.lobby && ROBot.lobby.classDef)) return false;   // 大廳裡還沒有角色（登入／選角畫面）就不叫 NPC
    const pk = document.getElementById('picker');
    if (pk && !pk.classList.contains('hidden')) return false;
    if (isVis(document.getElementById('npc-dialog'))) return false;
    const lb = ROBot.lobby;
    const npcs = (lb && Array.isArray(lb.npcs)) ? lb.npcs : [];
    const post = npcs.find((n) => n && n.id === 'postman');
    if (!post || typeof post.onTalk !== 'function') return false;
    try { post.onTalk(); } catch (_) { return false; }
    return true;
  }
  async function runMailBox(manualTrigger = false) {
    if (!licSealed()) return;
    const taskSeal = ROBot.seal;
    if (gearBusy()) return;
    if (ROBot.mailRunning) return;
    const box = document.getElementById('mailbox');
    let opened = false;
    if (!isVis(box)) {
      if (!openMailboxByNpc()) {
        if (manualTrigger) { ROBot.equipStatus = '信箱：大廳抓不到郵差 NPC（請先自己開一次信箱讓腳本認得）'; updateMonitorUI(); }
        return;
      }
      opened = true;
      for (let i = 0; i < 10; i++) {
        await sleep(150);
        if (ROBot.seal !== taskSeal || !licSealed()) {
          const close = document.getElementById('mb-close');
          if (opened && close && isVis(close)) close.click();
          return;
        }
        if (isVis(document.getElementById('mailbox'))) break;
      }
      if (!isVis(document.getElementById('mailbox'))) {
        ROBot.equipStatus = '信箱：叫了郵差，但站方的信箱窗沒開（可能正在別的對話）';
        updateMonitorUI();
        return;
      }
    }
    ROBot.mailRunning = true;
    const done = [];
    let claimed = false;
    try {
      const claim = document.getElementById('mb-claimall');
      const del = document.getElementById('mb-delall');
      if (!claim && !del) {
        ROBot.equipStatus = '信箱：站方這版的信箱窗沒有批次鈕（站方換版或已領完）';
        return;
      }
      if (cfg.autoMail && claim && isVis(claim) && !claim.disabled) {
        if (ROBot.seal !== taskSeal || !licSealed()) return;
        const before = mailNote();
        ROBot.equipStatus = `信箱：代按站方的「${(claim.textContent || '全部領取').replace(/\s+/g, ' ').trim()}」…`;
        updateMonitorUI();
        claim.click();
        await waitMailIdle(claim);
        claimed = true;
        const after = mailNote();
        done.push(after && after !== before ? after : '站方沒回報新結果（可能已被領完）');
      }
      // 一定要領取後才刪除：領取鈕還在（代表還有沒領完的信）就只走領取那一輪，不進刪信
      const nothingToClaim = !claim || !isVis(claim);
      if (claimed && !nothingToClaim) done.push('還有沒領完的信 ⇒ 這輪先不刪，下一輪再領');
      const claimEnd = done.length;   // 到這裡為止都算「領取」那一半，之後才是刪信
      if (cfg.autoMailDel && nothingToClaim && del && isVis(del) && !del.disabled) {
        if (ROBot.seal !== taskSeal || !licSealed()) return;
        del.click();
        await sleep(320);
        const dlg = document.getElementById('npc-dialog');
        const who = (((document.getElementById('npc-name') || {}).textContent) || '').trim();
        const txt = (((document.getElementById('npc-text') || {}).textContent) || '').replace(/\s+/g, ' ').trim();
        const btns = isVis(dlg) ? [...dlg.querySelectorAll('#npc-options .ro-btn')] : [];
        const primary = (label) => btns.find((b) => b.classList.contains('primary') && (b.textContent || '').replace(/\s+/g, ' ').trim() === label);
        if (!isVis(dlg)) done.push('按了「一鍵刪除」但站方的確認窗沒出現（沒有亂點別的對話）');
        else if (who !== '郵差') done.push(`確認窗抬頭是「${who}」不是「郵差」⇒ 沒按，留給你確認`);
        else if (/確定要刪除/.test(txt) && /刪除後無法復原/.test(txt)) {
          const ok = primary('刪除');
          if (!ok) done.push('確認窗裡沒有那顆主要的「刪除」鈕 ⇒ 沒按，留給你處理');
          else {
            if (ROBot.seal !== taskSeal || !licSealed()) return;
            const before = mailNote();
            ok.click();
            await sleep(900);
            const after = mailNote();
            done.push(after && after !== before ? after : '已按「刪除」，站方沒回報刪除數量');
          }
        } else if (/沒有可以刪除的信/.test(txt)) {
          const fine = primary('知道了');
          if (fine) { fine.click(); await sleep(200); }
          done.push('站方說「沒有可以刪除的信」（附件還沒領完的信本來就會留著）');
        } else {
          done.push('確認窗文字對不上站方的刪信句式 ⇒ 沒按，留給你處理');
        }
      }
      // 每輪留下「領取→刪除」各半的結果；只放記憶體，不進 localStorage（不改任何儲存鍵）
      const rec = {
        t: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        open: opened,
        claim: done.slice(0, claimEnd).join('；'),
        del: done.slice(claimEnd).join('；'),
      };
      ROBot.mailLog = (ROBot.mailLog || []).concat([rec]).slice(-MAIL_LOG_KEEP);
      console.log('[ROBot][信箱] ' + rec.t + (opened ? '（腳本自己開窗）' : '') + ' 領取：' + (rec.claim || '未執行') + ' → 刪除：' + (rec.del || '未執行'));
      ROBot.equipStatus = done.length ? `信箱：${done.join('；').slice(0, 150)}` : '信箱：站方的批次鈕現在不可按（已領完或站方處理中）';
    } catch (_) {
      ROBot.equipStatus = '信箱：執行完成';
    } finally {
      ROBot.mailRunning = false;
      if (opened) {
        const close = document.getElementById('mb-close');
        if (close && isVis(close)) { close.click(); await sleep(150); }
        ROBot.mailNextAt = now() + MAIL_RETRY_MS * 3;   // 自己開的窗關掉後 60 秒再補一次，不要每 20 秒開開關關
      }
      updateMonitorUI();
    }
  }

  // =========================================================================
  // 7.7 舊線保留頭目裝備（自動上鎖 🔒）
  //   站方的「保護」不是我們自己造的旗標：inventory record 上的 item.safe，
  //   一鍵販賣（RO_QS 的 base()）與卡普拉存倉（#ks-put-f／#ks-put-all）都明確跳過 item.safe，
  //   鎖定後站方還會把「Tirar」（丟棄鈕）藏起來。證據：main @569356（runLoot push 帶 src）、
  //   @655600（#cp-safe 的 onclick＝E.safe ? delete : true 存檔重繪）、@595600（.safe-tag 🔒）。
  //   所以這裡只代按站方自己那顆 #cp-safe，不去改站方記憶體、也不碰旁邊那顆「丟棄」鈕（上鎖後站方自己會把它藏起來）。
  // =========================================================================
  const BOSS_TIER_LABEL = { mvp: 'MVP', mini: 'Mini' };
  const LEGENDARY_GEAR_QUALITY = 4;

  // Mini／MVP 的權威來源是站方怪物表的 def.boss（be(t){TN[t.id]=t}，soul 匯出 bj）。
  // 場上 scene.bosses 在怪死後會被站方過濾掉（@554910 this.bosses=filter(…)），所以以查表為主、場上為準備。
  function bossTierOf(srcId) {
    if (!srcId || typeof srcId !== 'string') return '';
    const def = ROBot.gameData.mobs && ROBot.gameData.mobs[srcId];
    if (def && (def.boss === 'mvp' || def.boss === 'mini')) return def.boss;
    try {
      const s = ROBot.scene;
      if (s) {
        const live = (s.bosses || []).find((b) => b && b.def && b.def.id === srcId && (b.def.boss === 'mvp' || b.def.boss === 'mini'));
        if (live) return live.def.boss;
        const scripted = ((s.script && s.script.bosses) || []).find((b) => b && (b.id === srcId || (b.def && b.def.id === srcId)));
        if (scripted) return scripted.boss === 'mvp' ? 'mvp' : 'mini';
      }
    } catch (_) {}
    return '';
  }

  // 覆寫式同步：延遲Injection、讀檔重進、coop 複本都會走同一條路，所以每次都從 runLoot 重算，不做增量累加
  function syncBossLoot(s) {
    if (!s || !Array.isArray(s.runLoot)) return;
    const out = [];
    for (const it of s.runLoot) {
      if (!it) continue;
      const itemId = Number(it.id);
      if (!itemId || !it.src || Number(it.quality) !== LEGENDARY_GEAR_QUALITY) continue;
      const tier = bossTierOf(it.src);
      if (!tier) continue;
      out.push({ itemId, quality: LEGENDARY_GEAR_QUALITY, src: String(it.src), tier });
    }
    const same = out.length === state.bossLoot.length && JSON.stringify(out) === JSON.stringify(state.bossLoot);
    if (!same) state.bossLoot = out;
  }

  // 站方格子圖示＝Os + manifest.items[itemId].icon（soul N7）；多數是 items/<id>.png，但存在 1409→items/1408.png 這種別名，
  // 所以兩邊都取檔名比對，而不是把數字 id 硬拼成圖示網址。
  function iconFileOf(itemId) {
    try {
      const man = ROBot.gameData.asset && ROBot.gameData.asset.manifest;
      const icon = man && man.items && man.items[String(itemId)] && man.items[String(itemId)].icon;
      return icon ? String(icon).split('/').pop().toLowerCase() : '';
    } catch (_) { return ''; }
  }
  function cellIconFile(el) {
    const img = el.querySelector('img');
    if (!img) return '';
    const src = img.getAttribute('src') || '';
    return (src.split('?')[0].split('/').pop() || '').toLowerCase();
  }

  async function runAutoLockBossGear() {
    if (!licSealed()) return;
    const taskSeal = ROBot.seal;
    if (gearBusy()) return;
    if (ROBot.autoLockRunning) return;
    if (!(document.body && document.body.classList.contains('in-lobby'))) return;
    const queue = state.bossLoot.slice();
    if (!queue.length) {
      ROBot.autoLockDoneForRun = true;
      return;
    }
    ROBot.autoLockRunning = true;
    ROBot.equipStatus = `保留頭目裝備：本場頭目掉落 ${queue.length} 件傳說裝備，上鎖中…`;
    updateMonitorUI();

    let openedByUs = false;
    let prevOnlyMine = false;
    let locked = 0;
    let skipped = 0;
    const names = [];
    try {
      if (!ROBot.gameData.mobs) await loadGameModuleData(true); // 分不出 Mini／MVP 就強制重掃一次站方表
      const isVisible = () => {
        const cp = document.getElementById('charpanel');
        return !!cp && !cp.classList.contains('hidden');
      };
      if (!isVisible()) {
        const btn = document.getElementById('lobby-char');
        if (!btn) {
          ROBot.equipStatus = '保留頭目裝備：找不到角色面板鈕，請手動開一次背包';
          return;
        }
        btn.click();
        await sleep(200);
        if (!isVisible()) {
          ROBot.equipStatus = '保留頭目裝備：角色面板沒開起來';
          return;
        }
        openedByUs = true;
      }

      const invTab = document.querySelector('#charpanel .tab-btn[data-tab="inv"]');
      if (invTab) { invTab.click(); await sleep(160); }
      const allChip = document.querySelector('#cp-inv-filters [data-f="all"]');
      if (allChip && !allChip.classList.contains('active')) { allChip.click(); await sleep(140); }
      const mineCb = document.getElementById('cp-only-mine');
      if (mineCb && mineCb.checked) {
        prevOnlyMine = true;
        mineCb.checked = false;
        mineCb.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(140);
      }

      // 一次收齊快照再逐件處理：點格子與點「保護」都會讓站方重繪，邊點邊找會錯位
      const legendaryClass = `q${LEGENDARY_GEAR_QUALITY}`;
      const snap = [...document.querySelectorAll('#cp-inventory .item-cell[data-uid]')]
        .filter((el) => el.classList.contains(legendaryClass) && el.querySelector('.new-tag'))
        .map((el) => ({
          uid: el.dataset.uid,
          safe: !!el.querySelector('.safe-tag'),
          icon: cellIconFile(el),
          used: false,
        }));

      for (const drop of queue) {
        if (ROBot.seal !== taskSeal || !licSealed()) throw LIC_TASK_CANCEL;
        const wantIcon = iconFileOf(drop.itemId);
        const hit = wantIcon ? snap.find((c) => !c.used && c.icon === wantIcon) : null;
        if (!hit) { skipped++; continue; }
        hit.used = true;
        if (hit.safe) { skipped++; continue; }
        const cell = document.querySelector(`#cp-inventory .item-cell[data-uid="${CSS.escape(hit.uid)}"]`);
        if (!cell || !cell.classList.contains(legendaryClass) || cellIconFile(cell) !== wantIcon) {
          skipped++;
          continue;
        }
        cell.click();
        let panelInteracted = false;
        const onPanelClick = (event) => {
          if (event.target?.closest?.('#charpanel')) panelInteracted = true;
        };
        document.addEventListener('click', onPanelClick, true);
        try {
          await sleep(140);
        } finally {
          document.removeEventListener('click', onPanelClick, true);
        }
        if (panelInteracted || !isVisible()) { skipped++; continue; }
        const safeBtn = document.getElementById('cp-safe');
        const btnText = ((safeBtn && safeBtn.textContent) || '').trim();
        if (!safeBtn || /quitar|取消|解除|移除/i.test(btnText)) {
          // 已經是保護態（鈕顯示「Quitar protección」）→ 再點會解鎖，所以跳過，不亂按
          skipped++;
          continue;
        }
        const detailName = (document.querySelector('#cp-inv-detail .eq-name')?.textContent || '').trim();
        if (ROBot.seal !== taskSeal || !licSealed()) throw LIC_TASK_CANCEL;
        safeBtn.click();
        await sleep(160);
        const after = document.querySelector(`#cp-inventory .item-cell[data-uid="${CSS.escape(hit.uid)}"]`);
        if (after && after.querySelector('.safe-tag')) {
          locked++;
          const nm = detailName || BOSS_TIER_LABEL[drop.tier] || '';
          if (nm) names.push(nm);
        } else skipped++;
      }

      state.lockNote = locked ? `已上鎖 ${locked} 件傳說裝備` : (skipped ? '本場頭目傳說裝備已保護或找不到對應格子' : '');
      ROBot.equipStatus = locked
        ? `保留頭目裝備：已上鎖 ${locked} 件${names.length ? `（${names.slice(0, 3).join('、')}${names.length > 3 ? '…' : ''}）` : ''} · 站方販賣與存倉都會跳過🔒`
        : '保留頭目裝備：本場頭目傳說裝備皆已保護，或找不到對應背包格子';
    } catch (_) {
      ROBot.equipStatus = _ === LIC_TASK_CANCEL
        ? '序號已失效：已停止，已送出的操作請至遊戲確認'
        : '保留頭目裝備：檢查完成';
    } finally {
      if (prevOnlyMine) {
        const cb = document.getElementById('cp-only-mine');
        if (cb && !cb.checked) {
          cb.checked = true;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
          await sleep(100);
        }
      }
      const stillVisible = () => {
        const cp = document.getElementById('charpanel');
        return !!cp && !cp.classList.contains('hidden');
      };
      if (openedByUs && stillVisible()) {
        ROBot.equipStatus += ' · 角色面板：關閉';
        await closeSiteWindow(stillVisible, 'cp-back', '角色面板');
      }
      state.bossLoot = [];       // 一場只處理一次，留著會讓下一場開場就誤判「有頭目掉裝」
      ROBot.autoLockDoneForRun = true;
      ROBot.autoLockRunning = false;
      updateMonitorUI();
    }
  }

  // =========================================================================
  // 8. 戰後自動換裝 (GS（插卡不計）或攻擊（ATK／MATK）上升才換；合格就換、卡片一起轉移)
  // =========================================================================
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const transferredDialogs = new WeakSet();

  let gearWork = null;
  let gearPreview = null;
  let gearStopCounter = 0;
  let gearMessage = '尚未掃描；只處理站方目前載入的背包範圍。';
  let gearReport = [];
  let lockMessage = '尚未檢查；背包「全部」只列裝備，材料另頁。';
  let lockReport = '';
  let weaponChoices = { key: '', types: [], current: '' };

  function sanitizeEquipmentCfg() {
    cfg.autoCleanCards = cfg.autoCleanCards === true;
    cfg.equipmentTradeHold = cfg.equipmentTradeHold === true;
    if (!cfg.weaponPrefs || typeof cfg.weaponPrefs !== 'object' || Array.isArray(cfg.weaponPrefs)) cfg.weaponPrefs = {};
    if (cfg.activeTab === 'native') cfg.activeTab = 'risk';
  }

  function equipmentIdentity() {
    const name = currentRoleName();
    const lobby = ROBot.lobby;
    const job = lobby && (lobby.promotion || lobby.look?.promotion || lobby.classDef?.id);
    if (!document.body?.classList.contains('in-lobby') || !name || !job || !lobby?.classDef ||
        name !== ROBot.roleName || !ROBot.roleKey || roleKeyOf(name) !== ROBot.roleKey) return null;
    return { key: JSON.stringify([ROBot.roleKey, job]), role: ROBot.roleKey, name, job, lobby, scene: ROBot.scene, run: ROBot.scenes };
  }

  function equipmentSameIdentity(a) {
    const b = equipmentIdentity();
    return !!a && !!b && a.key === b.key && a.lobby === b.lobby && a.scene === b.scene && a.run === b.run;
  }

  function weaponPreference() {
    const who = equipmentIdentity();
    if (!who) return { mode: 'blocked', type: '' };
    const p = cfg.weaponPrefs[who.key];
    if (p === undefined) return { mode: 'any', type: '' };
    if (!p || !['any', 'keep', 'fixed'].includes(p.mode) || typeof p.type !== 'string' || p.type.length > 80) return { mode: 'blocked', type: '' };
    return p;
  }

  function weaponLabel(type) {
    return ({ '검': '單手劍', '양손검': '雙手劍', '단검': '短劍', '창': '單手矛', '양손창': '雙手矛',
      '도끼': '單手斧', '양손도끼': '雙手斧', '클럽': '鈍器', '롯드': '杖', '활': '弓', '카타르': '拳刃',
      '너클': '武道家拳套', '책': '書／石碑', '악기': '樂器', '채찍': '鞭', '수리검': '風魔手裏劍',
      '권총': '手槍', '라이플': '步槍', '샷건': '霰彈槍', '개틀링건': '機關槍', '그레네이드건': '榴彈槍',
      taekwon_glove: '跆拳拳套' })[type] || '未辨識種類';
  }

  function weaponTypeFromImage(image) {
    const file = String(image || '').split('?')[0].split('/').pop().toLowerCase();
    if (!file || !ROBot.slMod || !ROBot.gameData.asset?.manifest?.items) return '';
    const tables = Object.values(ROBot.slMod).filter((table) => table && typeof table === 'object' && !Array.isArray(table) &&
      Object.values(table).filter((d) => d && d.slot === 'weapon' && Number.isFinite(d.id)).length > 20);
    if (tables.length !== 1) return '';
    const types = new Set();
    for (const d of Object.values(tables[0])) {
      if (!d || d.slot !== 'weapon' || iconFileOf(d.id) !== file) continue;
      const type = typeof d.wtype === 'string' && d.wtype ? d.wtype :
        Array.isArray(d.jobs) && d.jobs.length === 1 && d.jobs[0] === 'taekwon' ? 'taekwon_glove' : '';
      types.add(type);
    }
    return types.size === 1 && !types.has('') ? [...types][0] : '';
  }

  function currentWeaponType() {
    return weaponTypeFromImage(document.querySelector('#charpanel .equip-slot[data-slot="weapon"] .ico img')?.getAttribute('src'));
  }

  function weaponRuleForSlot(slotName) {
    if (slotName !== 'weapon') return { allow: () => true, force: false };
    const p = weaponPreference();
    if (p.mode === 'any') return { allow: () => true, force: false };
    const current = currentWeaponType();
    const type = p.mode === 'keep' ? current : p.mode === 'fixed' ? p.type : '';
    const force = p.mode === 'fixed' && !!type && current !== type;
    return { force, allow: (cand) => !!type && weaponTypeFromImage(cand.querySelector('.ico img')?.getAttribute('src')) === type };
  }

  function weaponBlocksShield() {
    return ['양손검', '양손창', '양손도끼', '활', '권총', '라이플', '샷건', '수리검', '카타르', '악기', '채찍'].includes(currentWeaponType());
  }

  function gearBusy() { return !!gearWork || !!gearPreview; }

  function equipmentTradeBlocked() {
    if (!gearBusy() && !cfg.equipmentTradeHold) return false;
    ROBot.equipStatus = gearBusy() ? '裝備作業或預覽中，暫停交易' : '拆插卡後交易已暫停；請到〔裝備〕檢查結果並解除';
    return true;
  }

  function cancelEquipmentWork(reason = '已取消；已完成的操作不會撤回。') {
    gearStopCounter++;
    gearPreview = null;
    const lockTask = !!gearWork && /^lock/.test(String(gearWork.mode));
    if (gearWork) gearWork.cancelled = true;
    if (lockTask) lockMessage = reason;
    else gearMessage = reason;
    renderEquipmentUI();
  }

  function equipmentHoldTrades() {
    cfg.equipmentTradeHold = true;
    ROBot.autoSellDoneForRun = true;
    ROBot.autoStoreDoneForRun = true;
    ROBot.autoRecycleDoneForRun = true;   // 0.18.9.38：交易已暫停 ⇒ 這一場也不碰回收員
    saveCfg();
    if (JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')?.equipmentTradeHold !== true) throw new Error('交易暫停未能儲存，未執行拆插卡');
  }

  function gearNumber(text) {
    const s = String(text ?? '').trim();
    return /^\d+$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : null;
  }

  function gearSocketState() {
    const overlay = document.getElementById('cp-sock');
    if (!isVis(overlay)) throw new Error('鑲卡視窗未開啟');
    const sockets = [...overlay.querySelectorAll('.sock[data-i]')].map((el) => {
      const index = gearNumber(el.dataset.i), filled = el.classList.contains('filled');
      const match = String(el.querySelector('small')?.textContent || '').match(/^\s*GS\s+(\d+)\s*$/i);
      return { index, filled, value: filled ? (match ? gearNumber(match[1]) : null) : 0,
        name: filled ? String(el.querySelector('span')?.textContent || '').trim() : '',
        image: filled ? el.querySelector('img')?.getAttribute('src') || '' : '' };
    });
    if (!sockets.length || sockets.some((s) => s.index === null || s.value === null || (s.filled && (!s.name || !s.image))) ||
        new Set(sockets.map((s) => s.index)).size !== sockets.length) throw new Error('無法辨識孔位或站方 GS');
    const cards = [...overlay.querySelectorAll('.sock-card[data-id]')].map((el) => {
      const qty = String(el.querySelector('.qty-tag')?.textContent || '').match(/^\s*×\s*(\d+)\s*$/);
      return { id: gearNumber(el.dataset.id), value: gearNumber(el.querySelector('.gs b')?.textContent),
        qty: qty ? gearNumber(qty[1]) : null, name: String(el.querySelector('.cand-info b')?.textContent || '').trim(),
        image: el.querySelector('img')?.getAttribute('src') || '' };
    });
    if (cards.some((c) => !c.id || c.value === null || !c.qty || !c.name || !c.image) ||
        new Set(cards.map((c) => c.id)).size !== cards.length) throw new Error('無法辨識卡冊數量或卡片身分');
    return { sockets: sockets.sort((a, b) => a.index - b.index), cards: cards.sort((a, b) => a.id - b.id) };
  }

  function gearSelected(uid) {
    const selected = [...document.querySelectorAll('#cp-inventory .item-cell.sel[data-uid]')];
    const detail = document.getElementById('cp-inv-detail');
    if (selected.length !== 1 || selected[0].dataset.uid !== uid || !isVis(detail)) throw new Error('裝備識別碼已變更');
    const cell = selected[0];
    const name = String(detail.querySelector('.eq-name b')?.textContent || '').trim();
    const image = detail.querySelector('img.big')?.getAttribute('src') || '';
    if (!name || !image || image !== cell.querySelector('img')?.getAttribute('src')) throw new Error('裝備細節無法核對');
    return { uid, name, image, equipped: cell.classList.contains('equipped'), worn: cell.classList.contains('worn'),
      safe: !!cell.querySelector('.safe-tag') || !!detail.querySelector('.safe-note'),
      signature: JSON.stringify([uid, name, image, String(detail.querySelector('span.muted')?.textContent || ''),
        String(detail.querySelector('.base-stats')?.textContent || '')]),
      holes: detail.querySelectorAll('.card-slot').length };
  }

  function gearRequireTarget(actual, expected, mode) {
    if (actual.uid !== expected.uid || actual.signature !== expected.signature || actual.safe || actual.worn ||
        actual.equipped !== expected.equipped || (mode === 'insert' && !actual.equipped)) throw new Error('裝備身分、穿戴狀態或保護鎖已變更');
  }

  function beginEquipmentWork(mode, automatic = false) {
    if (gearWork || ROBot.autoEquipRunning || ROBot.autoCardRunning || ROBot.autoLockRunning || ROBot.autoSellRunning ||
        ROBot.autoStoreRunning || ROBot.mailRunning || state.lobbyRecoveryPending || interruptedTradeDialogPending) throw new Error('其他作業尚未完成');
    const identity = equipmentIdentity();
    if (!identity) throw new Error('請先回到大廳並等待角色與職業辨識');
    const panel = document.getElementById('charpanel');
    if (!panel || isVis(document.getElementById('cp-sock'))) throw new Error('請先關閉原有鑲卡視窗');
    const epoch = gearStopCounter;
    const work = { mode, identity, automatic, panel, opened: !isVis(panel), cancelled: false, ownClick: false };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'click', 'change'];
    const onInput = (event) => { if (!work.ownClick && (event.isTrusted || event.type === 'click' || event.type === 'change')) work.cancelled = true; };
    work.check = () => {
      if (!licSealed() || work.cancelled || gearStopCounter !== epoch || !equipmentSameIdentity(identity) || cardGamepadConnected() ||
          (automatic && (!cfg.enabled || (mode === 'strip' ? !cfg.autoCleanCards : !cfg.autoCardAfterRun)))) throw new Error('操作已中止，或角色／職業／場景已改變');
      if (document.getElementById('charpanel') !== panel ||
          [...document.querySelectorAll('.overlay:not(.hidden)')].some((el) => el !== panel && el !== document.getElementById('cp-sock')) ||
          ['npc-dialog', 'picker', 'loading', 'stages', 'gameover', 'charselect'].some((id) => isVis(document.getElementById(id)))) throw new Error('站方畫面已改變，請自行檢查');
    };
    work.act = (el, change) => {
      work.check();
      if (!el || !el.isConnected || !isVis(el) || el.disabled) throw new Error('站方控制項不可操作');
      work.ownClick = true;
      try { if (change) change(el); else el.click(); } finally { work.ownClick = false; }
    };
    work.wait = async () => { await sleep(90); work.check(); };
    work.finish = () => { events.forEach((e) => document.removeEventListener(e, onInput, true)); if (gearWork === work) gearWork = null; };
    work.check();
    gearWork = work;
    events.forEach((e) => document.addEventListener(e, onInput, true));
    return work;
  }

  async function gearOpenInventory(work) {
    work.check();
    if (!isVis(work.panel)) { work.act(document.getElementById('lobby-char')); await work.wait(); }
    if (!isVis(work.panel)) throw new Error('角色面板未開啟');
    const tab = work.panel.querySelector('.tab-btn[data-tab="inv"]');
    const pane = document.getElementById('cp-tab-inv');
    if (!isVis(pane)) { work.act(tab); await work.wait(); }
    if (!isVis(pane)) throw new Error('背包頁未開啟');
    const all = document.querySelector('#cp-inv-filters [data-f="all"]');
    if (!all) throw new Error('找不到背包全部分類');
    if (!all.classList.contains('active')) { work.act(all); await work.wait(); }
    const mine = document.getElementById('cp-only-mine');
    if (!mine) throw new Error('無法確認背包職業篩選');
    if (mine.checked) { work.act(mine, (el) => { el.checked = false; el.dispatchEvent(new Event('change', { bubbles: true })); }); await work.wait(); }
    if (!isVis(document.getElementById('cp-inventory'))) throw new Error('背包清單未顯示');
  }

  async function gearSelect(work, uid) {
    work.act(document.querySelector('#cp-inventory .item-cell[data-uid="' + CSS.escape(uid) + '"]'));
    await work.wait();
    return gearSelected(uid);
  }

  function gearOpenSockets(work, expected, mode) {
    const item = gearSelected(expected.uid);
    gearRequireTarget(item, expected, mode);
    work.act(document.getElementById('cp-inv-cards'));
    const overlay = document.getElementById('cp-sock');
    if (String(overlay?.querySelector('.eq-name b')?.textContent || '').trim() !== item.name ||
        overlay?.querySelector('img.big')?.getAttribute('src') !== item.image) throw new Error('鑲卡視窗與選取裝備不一致');
    return gearSocketState();
  }

  async function gearCloseSockets(work) {
    work.act(document.getElementById('cp-sock-done'));
    await work.wait();
    if (isVis(document.getElementById('cp-sock'))) throw new Error('鑲卡視窗未關閉');
  }

  async function gearCollect(work, mode, onlyUids, scope = 'unworn') {
    await gearOpenInventory(work);
    const cells = [...document.querySelectorAll('#cp-inventory .item-cell[data-uid]')];
    const ids = cells.map((el) => el.dataset.uid);
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) throw new Error('背包識別碼不完整或重複');
    const targets = [], skipped = [];
    for (const uid of ids) {
      if (onlyUids && !onlyUids.includes(uid)) continue;
      const cell = document.querySelector('#cp-inventory .item-cell[data-uid="' + CSS.escape(uid) + '"]');
      if (!cell) throw new Error('背包清單已改變');
      const used = cell.classList.contains('equipped'), worn = cell.classList.contains('worn');
      const matchesScope = scope === 'selected' || used === (mode === 'insert' || scope === 'worn');
      if (worn || !matchesScope || cell.querySelector('.safe-tag')) {
        skipped.push(uid + '：' + (worn ? '其他角色穿戴中' : cell.querySelector('.safe-tag') ? '保護中' : used ? '目前穿戴中' : '未穿戴'));
        continue;
      }
      const item = await gearSelect(work, uid);
      if (item.safe || item.worn || item.equipped !== used) throw new Error('掃描期間裝備狀態改變');
      if (!item.holes) { skipped.push(item.name + '：沒有孔位'); continue; }
      const sockets = gearOpenSockets(work, item, mode);
      if (sockets.sockets.length !== item.holes) throw new Error('孔位數量不一致');
      targets.push({ ...item, ...sockets });
      await gearCloseSockets(work);
      gearMessage = '掃描中：已檢查 ' + targets.length + ' 件；不更動卡片。';
      renderEquipmentUI();
    }
    if (onlyUids) for (const uid of onlyUids) if (!ids.includes(uid)) skipped.push(uid + '：不在目前背包範圍');
    return { targets, skipped, visible: ids.length, scope };
  }

  function gearSameCard(a, b) { return a.name === b.name && a.image === b.image && a.value === b.value; }

  function gearBuildPlan(collection, mode) {
    const stock = new Map();
    for (const gear of collection.targets) for (const card of gear.cards) {
      const previous = stock.get(card.id);
      if (previous && JSON.stringify(previous) !== JSON.stringify(card)) throw new Error('卡冊在掃描期間改變，請重新預覽');
      stock.set(card.id, { ...card });
    }
    const actions = [];
    for (const gear of collection.targets) {
      const sockets = gear.sockets.map((s) => ({ ...s }));
      if (mode === 'strip') {
        for (const slot of sockets) if (slot.filled) actions.push({ uid: gear.uid, index: slot.index, old: { ...slot } });
        continue;
      }
      const compatible = new Set(gear.cards.map((card) => card.id));
      for (let n = 0; n < sockets.length; n++) {
        const target = sockets.slice().sort((a, b) => Number(a.filled) - Number(b.filled) || a.value - b.value || a.index - b.index)[0];
        const best = [...stock.values()].filter((c) => compatible.has(c.id) && c.qty > 0).sort((a, b) => b.value - a.value || a.id - b.id)[0];
        if (!best || best.value <= target.value) break;
        actions.push({ uid: gear.uid, index: target.index, old: { ...target }, card: { ...best } });
        best.qty--;
        if (target.filled) {
          const returned = [...stock.values()].filter((c) => gearSameCard(c, target));
          if (returned.length === 1) returned[0].qty++;
        }
        Object.assign(target, { filled: true, name: best.name, image: best.image, value: best.value });
      }
    }
    return { ...collection, mode, actions };
  }

  function gearPlanFingerprint(plan) {
    return JSON.stringify({ scope: plan.scope, targets: plan.targets, actions: plan.actions, skipped: plan.skipped, visible: plan.visible });
  }

  async function gearApplyPlan(work, plan) {
    let done = 0;
    for (const gear of plan.targets) {
      const actions = plan.actions.filter((a) => a.uid === gear.uid);
      if (!actions.length) continue;
      const actual = await gearSelect(work, gear.uid);
      gearRequireTarget(actual, gear, plan.mode);
      const initial = gearOpenSockets(work, gear, plan.mode);
      if (JSON.stringify(initial.sockets) !== JSON.stringify(gear.sockets)) throw new Error('卡片已變更，未繼續操作');
      for (const action of actions) {
        work.check();
        // 重新由帶 UID 的背包入口開窗，再同步選孔與執行，避免沿用其他物品的鑲卡閉包。
        const before = gearOpenSockets(work, gear, plan.mode);
        const slot = before.sockets.find((s) => s.index === action.index);
        if (JSON.stringify(slot) !== JSON.stringify(action.old)) throw new Error('目標孔位已變更');
        work.act(document.querySelector('#cp-sock .sock[data-i="' + action.index + '"]'));
        const selected = document.querySelector('#cp-sock .sock.sel');
        if (selected?.dataset.i !== String(action.index)) throw new Error('孔位選取未生效');
        const ready = gearSocketState();
        if (JSON.stringify(ready.sockets) !== JSON.stringify(before.sockets)) throw new Error('孔位內容已變更');
        const oldMatches = action.old.filled ? ready.cards.filter((card) => gearSameCard(card, action.old)) : [];
        if (oldMatches.length > 1) throw new Error('同名卡片無法唯一辨識');
        const previousQty = oldMatches[0]?.qty || 0;
        if (plan.mode === 'strip') {
          equipmentHoldTrades();
          work.act(document.getElementById('cp-sock-remove'));
        } else {
          const candidate = ready.cards.find((card) => card.id === action.card.id);
          if (!candidate || JSON.stringify(candidate) !== JSON.stringify(action.card)) throw new Error('候選卡片或數量已變更');
          equipmentHoldTrades();
          work.act(document.querySelector('#cp-sock .sock-card[data-id="' + action.card.id + '"]'));
        }
        const after = gearSocketState();
        const result = after.sockets.find((s) => s.index === action.index);
        const expected = before.sockets.map((s) => s.index !== action.index ? s : plan.mode === 'strip'
          ? { index: s.index, filled: false, value: 0, name: '', image: '' }
          : { index: s.index, filled: true, value: action.card.value, name: action.card.name, image: action.card.image });
        if (!result || JSON.stringify(after.sockets) !== JSON.stringify(expected)) throw new Error('站方孔位結果未能核對');
        if (action.old.filled) {
          const returned = after.cards.filter((card) => gearSameCard(card, action.old));
          if (returned.length !== 1 || returned[0].qty !== previousQty + 1) throw new Error('取回卡片數量未能核對');
        }
        if (plan.mode === 'insert') {
          const left = after.cards.find((card) => card.id === action.card.id);
          if ((left?.qty || 0) !== action.card.qty - 1) throw new Error('插入卡片數量未能核對');
        }
        gearRequireTarget(gearSelected(gear.uid), gear, plan.mode);
        done++;
        gearMessage = '已核對 ' + done + '／' + plan.actions.length + ' 張；交易已暫停。';
        renderEquipmentUI();
        await work.wait();
      }
      await gearCloseSockets(work);
    }
    return done;
  }

  async function runEquipmentBatch(mode, options = {}) {
    if (!licSealed()) { gearMessage = '序號未生效：裝備作業已停用'; renderEquipmentUI(); return; }
    let work = null, changed = 0, receipt = { ok: false };
    const oldPreview = options.confirm ? gearPreview : null;
    if (gearWork) return;
    if (options.confirm && (!oldPreview || oldPreview.mode !== mode || !equipmentSameIdentity(oldPreview.identity))) {
      gearPreview = null; gearMessage = '預覽已失效，請重新掃描。'; renderEquipmentUI(); return;
    }
    if (!options.confirm && gearPreview) { gearMessage = '請先確認或取消現有預覽。'; renderEquipmentUI(); return; }
    try {
      const scope = oldPreview?.scope || options.scope || (mode === 'insert' ? 'worn' : 'unworn');
      if (!['worn', 'unworn', 'selected'].includes(scope) || !['strip', 'insert'].includes(mode) ||
          (options.auto && mode === 'strip' && (!options.onlyUids?.length || scope !== 'unworn'))) throw new Error('裝備操作範圍不明');
      let onlyUids = oldPreview?.onlyUids || options.onlyUids;
      if (scope === 'selected' && !oldPreview) {
        const selected = [...document.querySelectorAll('#cp-inventory .item-cell.sel[data-uid]')];
        if (!isVis(document.getElementById('cp-tab-inv')) || selected.length !== 1) throw new Error('請在遊戲背包選取要處理的單件裝備');
        onlyUids = [selected[0].dataset.uid];
      }
      work = beginEquipmentWork(mode, options.auto === true);
      if (oldPreview && oldPreview.epoch !== gearStopCounter) throw new Error('預覽已取消');
      gearMessage = '正在核對裝備識別碼與站方卡片分數…'; renderEquipmentUI();
      const collection = await gearCollect(work, mode, onlyUids, scope);
      const plan = gearBuildPlan(collection, mode);
      if (oldPreview && oldPreview.fingerprint !== gearPlanFingerprint(plan)) throw new Error('裝備或卡冊與預覽不同，請重新預覽');
      gearReport = plan.targets.filter((g) => mode === 'insert' || g.sockets.some((s) => s.filled)).map((g) => {
        const steps = plan.actions.filter((a) => a.uid === g.uid);
        return g.name + '：' + (steps.length ? steps.map((a) => mode === 'strip' ? '取下 ' + a.old.name :
          (a.old.filled ? a.old.name + ' → ' : '空孔 → ') + a.card.name + '（GS ' + a.card.value + '）').join('；') : '沒有更高 GS 的可用卡片');
      }).concat(plan.skipped);
      if (options.scan) {
        gearMessage = '已檢查目前背包範圍 ' + plan.visible + ' 件；發現可清理殘卡 ' + plan.actions.length + ' 張。尚未拆卡。';
      } else if (options.auto || options.confirm) {
        gearPreview = null;
        changed = await gearApplyPlan(work, plan);
        gearMessage = '已依站方介面核對 ' + changed + ' 張' + (mode === 'strip' ? '卡片取回' : '插卡／換卡') + '；請在遊戲確認結果。';
        if (options.auto && work.opened) { work.check(); work.act(document.getElementById('cp-back')); await work.wait(); }
        receipt = { ok: true, changed, skipped: plan.skipped.length };
      } else if (plan.actions.length) {
        gearPreview = { mode, scope, identity: work.identity, fingerprint: gearPlanFingerprint(plan), epoch: gearStopCounter, onlyUids };
        const label = scope === 'worn' ? '目前穿戴全身裝備' : scope === 'selected' ? '背包選取的單件裝備' : '未穿戴裝備';
        gearMessage = label + '：預覽 ' + plan.actions.length + ' 張；請核對下方清單，再按「確認執行」。';
      } else gearMessage = '目前範圍沒有可執行項目；略過原因見清單。';
    } catch (error) {
      gearPreview = null;
      gearMessage = '裝備作業停止：' + String(error?.message || error) + '；已完成的操作不會撤回，請手動確認。';
      if (work && equipmentSameIdentity(work.identity)) { ROBot.autoSellDoneForRun = true; ROBot.autoStoreDoneForRun = true; }
    } finally {
      if (work) work.finish();
      if (options.auto && mode === 'insert' && work && equipmentSameIdentity(work.identity)) ROBot.autoCardDoneForRun = true;
      ROBot.cardStatus = gearMessage;
      renderEquipmentUI(); updateMonitorUI();
    }
    return receipt;
  }

  // ── 背包鎖定：檢查與全解鎖 ─────────────────────────────────────────
  //   站方契約（main-BNOcv2PN.hzjm21.js 實讀）：背包「全部」只列裝備（材料是另一顆 chip 的另一條分支），
  //   已鎖裝備在格子上掛 .safe-tag；詳情面板顯示 .safe-note（「已上鎖：商人我不收購…」）與
  //   #cp-safe＝「🔓 解鎖」／「🔒 上鎖」，onclick 只切 item.safe 後存檔重繪。腳本只點站方這顆鈕。
  const BAG_LOCK_NAME_CAP = 24;

  function bagEquipmentUids() {
    const ids = [...document.querySelectorAll('#cp-inventory .item-cell[data-uid]')].map((el) => el.dataset.uid);
    if (!ids.length) return [];
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) throw new Error('背包識別碼不完整或重複');
    return ids;
  }

  function bagLockTaskFatal(error) {
    return error === LIC_TASK_CANCEL || /操作已中止|畫面已改變|控制項不可操作|序號/.test(String(error?.message || error));
  }

  function bagLockRowsText(rows, unreadable) {
    const group = (names) => {
      const count = new Map();
      for (const name of names) count.set(name, (count.get(name) || 0) + 1);
      return [...count.entries()].map(([name, n]) => n > 1 ? name + ' ×' + n : name);
    };
    const line = (label, names) => {
      if (!names.length) return label + '（0）：無';
      const grouped = group(names);
      return label + '（' + names.length + '）：' + grouped.slice(0, BAG_LOCK_NAME_CAP).join('、') +
        (grouped.length > BAG_LOCK_NAME_CAP ? '…' : '');
    };
    return [
      line('🔒 已鎖定', rows.filter((r) => r.safe).map((r) => r.name)),
      line('🔓 未鎖定', rows.filter((r) => !r.safe).map((r) => r.name)),
      unreadable ? '⚠ 讀不到細節：' + unreadable + ' 件（未計入上面兩列）' : '',
    ].filter(Boolean).join('\n');
  }

  async function runBagLockInspect() {
    if (!licSealed()) { lockMessage = '序號未生效：背包檢查已停用'; renderEquipmentUI(); return; }
    if (gearBusy()) return;
    let work = null;
    try {
      work = beginEquipmentWork('lock-inspect');
      await gearOpenInventory(work);
      const ids = bagEquipmentUids();
      if (!ids.length) { lockReport = ''; lockMessage = '背包目前沒有裝備（材料不列入）。'; return; }
      const rows = [];
      let unreadable = 0;
      for (let i = 0; i < ids.length; i++) {
        work.check();
        try {
          const item = await gearSelect(work, ids[i]);
          rows.push({ name: item.name, safe: item.safe });
        } catch (error) {
          if (bagLockTaskFatal(error) || work.cancelled) throw error;
          unreadable++;      // 單件讀不到不中斷，最後在結果裡明講
        }
        if (i % 8 === 7) { lockMessage = '檢查中：' + (i + 1) + '／' + ids.length + ' 件…'; renderEquipmentUI(); }
        await sleep(35);
      }
      lockReport = bagLockRowsText(rows, unreadable);
      if (!rows.length && unreadable) lockMessage = '檢查失敗：' + unreadable + ' 件都讀不到裝備細節；請確認背包已載入。';
      else lockMessage = '檢查完成：已鎖定 ' + rows.filter((r) => r.safe).length + ' 件、未鎖定 ' +
        rows.filter((r) => !r.safe).length + ' 件（共 ' + rows.length + ' 件' + (unreadable ? '，另 ' + unreadable + ' 件讀不到' : '') + '）。';
    } catch (error) {
      lockMessage = '背包檢查停止：' + String(error?.message || error) + (lockReport ? '；上次結果保留。' : '');
    } finally {
      if (work) work.finish();
      renderEquipmentUI();
    }
  }

  async function runBagUnlockAll() {
    if (!licSealed()) { lockMessage = '序號未生效：裝備解鎖已停用'; renderEquipmentUI(); return; }
    if (gearBusy()) return;
    let work = null, success = 0, failed = 0, skipped = 0, total = 0;
    const failedNames = [];
    try {
      work = beginEquipmentWork('lock-unlock');
      await gearOpenInventory(work);
      const locked = bagEquipmentUids().filter((uid) => {
        const cell = document.querySelector('#cp-inventory .item-cell[data-uid="' + CSS.escape(uid) + '"]');
        return !!cell?.querySelector('.safe-tag');
      });
      total = locked.length;
      if (!total) { lockReport = ''; lockMessage = '沒有已上鎖的裝備；未變更。'; return; }
      lockMessage = '全解鎖：' + total + ' 件已上鎖，逐件處理中…';
      renderEquipmentUI();
      for (let i = 0; i < locked.length; i++) {
        work.check();
        const uid = locked[i];
        try {
          const item = await gearSelect(work, uid);
          if (!item.safe) skipped++;
          else {
            const safeBtn = document.getElementById('cp-safe');
            const label = String(safeBtn?.textContent || '').trim();
            if (!safeBtn || !isVis(safeBtn) || safeBtn.disabled || !/解鎖|unlock|desbloq/i.test(label)) skipped++;
            else {
              work.act(safeBtn);
              await sleep(150);
              work.check();
              const after = document.querySelector('#cp-inventory .item-cell[data-uid="' + CSS.escape(uid) + '"]');
              if (after && !after.querySelector('.safe-tag')) success++;
              else { failed++; if (item.name) failedNames.push(item.name); }
            }
          }
        } catch (error) {
          if (bagLockTaskFatal(error) || work.cancelled) throw error;
          failed++;      // 讀不到或站方拒絕這一顆 ⇒ 計失敗，最後對帳
        }
        if (i % 5 === 4) { lockMessage = '全解鎖：' + (i + 1) + '／' + total + ' 件…'; renderEquipmentUI(); }
        await sleep(120);      // 節流：每件之間留時間給站方存檔重繪
      }
      const tail = failedNames.length ? '；失敗：' + failedNames.slice(0, 3).join('、') + (failedNames.length > 3 ? '…' : '') : '';
      lockReport = '全解鎖逐件結果：成功 ' + success + '、失敗 ' + failed + '、跳過 ' + skipped + '（共 ' + total + ' 件已上鎖）' + tail;
      lockMessage = '全解鎖完成：成功 ' + success + '、失敗 ' + failed + '、跳過 ' + skipped + '。';
    } catch (error) {
      const why = error === LIC_TASK_CANCEL ? '序號已失效' : String(error?.message || error);
      lockMessage = '全解鎖停止：' + why + '；成功 ' + success + '、失敗 ' + failed + '、跳過 ' + skipped +
        (total ? '（共 ' + total + ' 件）' : '') + '。';
      lockReport = '已停止；完成的操作不會撤回，請在遊戲確認。';
    } finally {
      if (work) work.finish();
      renderEquipmentUI();
    }
  }

  async function refreshWeaponChoices() {
    let work;
    try {
      if (gearPreview) throw new Error('請先取消裝備預覽');
      work = beginEquipmentWork('weapon');
      if (!ROBot.slMod || !ROBot.gameData.asset) { await loadGameModuleData(true); work.check(); }
      if (!isVis(work.panel)) { work.act(document.getElementById('lobby-char')); await work.wait(); }
      if (!isVis(work.panel)) throw new Error('角色面板未開啟');
      if (!isVis(document.getElementById('cp-tab-equip'))) { work.act(work.panel.querySelector('.tab-btn[data-tab="equip"]')); await work.wait(); }
      work.act(work.panel.querySelector('.equip-slot[data-slot="weapon"]')); await work.wait();
      const types = [...new Set([...document.querySelectorAll('#cp-eq-list .cand:not(.worn)')]
        .filter((el) => el.querySelector('.cand-eq')).map((el) => weaponTypeFromImage(el.querySelector('.ico img')?.getAttribute('src'))).filter(Boolean))];
      const current = currentWeaponType();
      if (current && !types.includes(current)) types.unshift(current);
      weaponChoices = { key: work.identity.key, types, current };
      gearMessage = types.length ? '已讀取目前背包可用的武器種類；不更換裝備。' : '沒有可唯一辨識的武器種類，固定模式不會改用其他種類。';
    } catch (error) { gearMessage = '武器種類：' + String(error?.message || error); }
    finally { if (work) work.finish(); renderEquipmentUI(); }
  }

  async function equipmentEquippedUIDs(check, click) {
    check();
    click(document.querySelector('#charpanel .tab-btn[data-tab="inv"]'));
    await sleep(80); check();
    const all = document.querySelector('#cp-inv-filters [data-f="all"]');
    if (!all) throw new Error('無法確認背包範圍');
    if (!all.classList.contains('active')) { click(all); await sleep(80); check(); }
    const mine = document.getElementById('cp-only-mine');
    if (!mine) throw new Error('無法確認背包職業篩選');
    if (mine.checked) {
      mine.checked = false; mine.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(80); check();
    }
    const ids = [...document.querySelectorAll('#cp-inventory .item-cell.equipped[data-uid]')].map((el) => el.dataset.uid);
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) throw new Error('穿戴識別碼重複或缺漏');
    click(document.querySelector('#charpanel .tab-btn[data-tab="equip"]'));
    await sleep(80); check();
    return ids;
  }

  function bindEquipmentUI(shadow) {
    shadow.getElementById('gear-scan').addEventListener('click', () => runEquipmentBatch('strip', { scan: true }));
    shadow.getElementById('gear-strip').addEventListener('click', () => runEquipmentBatch('strip'));
    shadow.getElementById('gear-strip-worn').addEventListener('click', () => runEquipmentBatch('strip', { scope: 'worn' }));
    shadow.getElementById('gear-strip-one').addEventListener('click', () => runEquipmentBatch('strip', { scope: 'selected' }));
    shadow.getElementById('gear-insert').addEventListener('click', () => runEquipmentBatch('insert'));
    shadow.getElementById('gear-confirm').addEventListener('click', () => { if (gearPreview) runEquipmentBatch(gearPreview.mode, { confirm: true }); });
    shadow.getElementById('gear-cancel').addEventListener('click', () => cancelEquipmentWork());
    shadow.getElementById('gear-release').addEventListener('click', () => {
      if (gearBusy() || !equipmentIdentity()) return;
      cfg.equipmentTradeHold = false; saveCfg();
      gearMessage = '已解除交易暫停；本輪已略過的自動交易不會立即補跑。'; renderEquipmentUI();
    });
    shadow.getElementById('gear-inspect').addEventListener('click', runBagLockInspect);
    shadow.getElementById('gear-unlock-all').addEventListener('click', runBagUnlockAll);
    shadow.getElementById('gear-lock-cancel').addEventListener('click', () => {
      if (gearWork && /^lock/.test(String(gearWork.mode))) cancelEquipmentWork('已中止；完成的操作不會撤回。');
    });
    shadow.getElementById('weapon-refresh').addEventListener('click', refreshWeaponChoices);
    const saveWeapon = () => {
      const who = equipmentIdentity();
      if (!who || gearBusy()) return;
      const mode = shadow.getElementById('weapon-mode').value;
      const type = shadow.getElementById('weapon-type').value;
      if (!['any', 'keep', 'fixed'].includes(mode)) return;
      if (mode === 'fixed' && (!type || weaponChoices.key !== who.key || !weaponChoices.types.includes(type))) {
        shadow.getElementById('weapon-mode').value = weaponPreference().mode;
        gearMessage = '請先讀取可用種類並選擇武器，再切換固定種類。'; renderEquipmentUI(); return;
      }
      cfg.weaponPrefs = { ...cfg.weaponPrefs, [who.key]: { mode, type } };
      saveCfg(); renderEquipmentUI();
    };
    shadow.getElementById('weapon-mode').addEventListener('change', saveWeapon);
    shadow.getElementById('weapon-type').addEventListener('change', saveWeapon);
    renderEquipmentUI();
  }

  function renderEquipmentUI() {
    const root = uiRefs.host?.shadowRoot;
    if (!root?.getElementById('gear-status')) return;
    const who = equipmentIdentity();
    if (gearPreview && !equipmentSameIdentity(gearPreview.identity)) { gearPreview = null; gearMessage = '角色或場景已改變，預覽已作廢。'; }
    root.getElementById('gear-status').textContent = gearMessage + (cfg.equipmentTradeHold ? ' 賣物／存倉暫停中，重新整理後仍保留。' : '');
    const report = root.getElementById('gear-preview');
    const text = gearReport.join('\n');
    if (report.textContent !== text) { report.textContent = text; report.style.whiteSpace = 'pre-wrap'; report.style.overflowWrap = 'anywhere'; }
    root.getElementById('gear-lock-status').textContent = lockMessage;
    const lockOut = root.getElementById('gear-lock-report');
    if (lockOut && lockOut.textContent !== (lockReport || '尚無檢查結果。')) lockOut.textContent = lockReport || '尚無檢查結果。';
    for (const id of ['gear-inspect', 'gear-unlock-all']) root.getElementById(id).disabled = !who || gearBusy();
    root.getElementById('gear-lock-cancel').disabled = !gearWork || !/^lock/.test(String(gearWork.mode));
    for (const id of ['gear-scan', 'gear-strip', 'gear-strip-worn', 'gear-strip-one', 'gear-insert', 'weapon-refresh']) root.getElementById(id).disabled = !who || gearBusy();
    root.getElementById('gear-confirm').disabled = !who || !!gearWork || !gearPreview;
    root.getElementById('gear-cancel').disabled = !gearBusy();
    root.getElementById('gear-release').disabled = !who || gearBusy() || !cfg.equipmentTradeHold;
    const p = weaponPreference(), mode = root.getElementById('weapon-mode'), type = root.getElementById('weapon-type');
    const available = who && weaponChoices.key === who.key ? weaponChoices.types.slice() : [];
    if (p.type && !available.includes(p.type)) available.push(p.type);
    const options = '<option value="">請先讀取可用種類</option>' + available.map((t) => '<option value="' + htmlSafe(t) + '">' + htmlSafe(weaponLabel(t)) + '</option>').join('');
    if (type.innerHTML !== options) type.innerHTML = options;
    if (root.activeElement !== mode) mode.value = p.mode === 'blocked' ? 'any' : p.mode;
    if (root.activeElement !== type) type.value = p.type || '';
    mode.disabled = !who || gearBusy(); type.disabled = !who || gearBusy() || !available.length;
    root.getElementById('weapon-status').textContent = !who ? '等待大廳角色辨識；不以預設職業代替。' :
      (JOB_LABELS_ZH[who.job] || who.job) + '｜' + (p.mode === 'fixed' ? '固定 ' + weaponLabel(p.type) + '；種類優先，可能換成較低 GS。沒有符合候選就不換。' :
        p.mode === 'keep' ? '維持目前武器種類；種類不明就不換。' : p.mode === 'blocked' ? '偏好資料無法辨識，武器換裝已阻擋。' : '武器種類不限制。') +
      ' 可選清單來自本角色目前背包候選；保留種類不等於鎖住單件武器。';
    const risks = [['expGod', '無敵'], ['dmgMultEnabled', '攻擊倍率'], ['dmgRedEnabled', '額外減傷'], ['extraCdrEnabled', '額外冷卻'],
      ['expVacuum', '吸物'], ['autoChestMagnet', '吸寶箱'],
      ['expMobPull', '一般吸怪'], ['expMobCluster', '強制吸怪'], ['hidePick', '隱藏選卡組合']].filter(([k]) => cfg[k]).map(([, label]) => label);
    if (cfg.hidePick && cfg.directPick) risks.push('直選不開牌面');
    if (cfg.hidePick && cfg.fastLock) risks.push('跳過開卡鎖');
    if (Number(cfg.spdBoost) > 2) risks.push(cfg.spdBoost + 'x 倍速');
    const risk = root.getElementById('risk-summary');
    if (risk) risk.textContent = '高風險設定：' + (risks.join('、') || '目前未啟用') + '。' +
      (!cfg.enabled ? '總開關已停止。' : ROBot.riskStatus ? '場景限制：' + ROBot.riskStatus + '；僅部分功能受限。' : '是否生效仍依各功能條件；此處不是防封號判定。');
  }


  function cardTransferButton(dialog) {
    if (!isVis(dialog) || !isVis(document.getElementById('charpanel'))) return null;
    const title = String(dialog.querySelector('#npc-name')?.textContent || '').trim();
    const textEl = dialog.querySelector('#npc-text');
    const text = String(textEl?.textContent || '').replace(/\s+/g, ' ').trim();
    const names = textEl ? [...textEl.querySelectorAll('b')] : [];
    const buttons = [...dialog.querySelectorAll('#npc-options .ro-btn')];
    if (names.length !== 2 || names.some((el) => !String(el.textContent || '').trim()) || buttons.length !== 3) return null;
    const labels = buttons.map((btn) => String(btn.textContent || '').trim());
    const chinese = title === '切換裝備' && labels.join('|') === '取消|不移轉|移轉卡片'
      && /上已插了\s*\d+\s*張卡片[。\.]/.test(text)
      && /要(?:將\s*\d+\s*張)?移轉到.+嗎[？?]/.test(text);
    const spanish = title === 'Cambiar equipo' && labels.join('|') === 'Cancelar|Dejarlas|Pasar cartas'
      && /lleva\s+\d+\s+cartas?\s+encajadas?\./.test(text)
      && /¿(?:Las pasas a|Pasas\s+\d+\s+a)\s+.+\?/.test(text);
    const english = title === 'Change gear' && labels.join('|') === 'Cancel|Leave them|Move cards'
      && /has\s+\d+\s+cards?\s+socketed\./.test(text)
      && /Move\s+(?:them|\d+)\s+to\s+.+\?/.test(text);
    const portuguese = title === 'Trocar equipamento' && labels.join('|') === 'Cancelar|Deixá-las|Mover cartas'
      && /tem\s+\d+\s+cartas?\s+inseridas?\./.test(text)
      && /Passar(?:\s+\d+)?\s+para\s+.+\?/.test(text);
    const button = buttons[2];
    return (chinese || spanish || english || portuguese) && button.classList.contains('primary') && !button.disabled && isVis(button) ? button : null;
  }

  function markLobbyRecoveryManual() {
    state.lobbyRecoveryPending = 'manual';
    ROBot.autoEquipDoneForRun = true;
    ROBot.autoSellDoneForRun = true;
    ROBot.autoStoreDoneForRun = true;
    ROBot.equipStatus = '戰後換裝：大廳復原已中斷，請手動處理；本次略過自動賣物及存倉';
  }

  function clearLobbyRecovery() {
    state.lobbyRecoveryPending = false;
    if (state.lobbyRecoveryCleanup) {
      state.lobbyRecoveryCleanup();
      state.lobbyRecoveryCleanup = null;
    }
  }

  function tickCardTransfer() {
    if (!licSealed()) return;
    if (gearBusy()) return;
    if (!cfg.enabled || !cfg.autoTransferCards || ROBot.autoEquipRunning || ROBot.autoCardRunning || state.lobbyRecoveryPending) return;
    if (interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) return;
    const button = cardTransferButton(document.getElementById('npc-dialog'));
    if (!button || transferredDialogs.has(button)) return;
    if (cfg.roleMemory) {
      const name = currentRoleName();
      if (!name || name !== ROBot.roleName || roleKeyOf(name) !== ROBot.roleKey) return;
    }
    transferredDialogs.add(button);
    button.click();
    state.lastNavAt = now();
  }

  function selectedInventoryCardNotice() {
    // 0.18.9.40 依使用者指示：這行只在「選到的那件未穿戴裝備確實插了卡」時才有字，其餘一律留白（不再印操作說明）。
    const panel = document.getElementById('charpanel');
    if (!isVis(panel)) return '';
    const inventory = document.getElementById('cp-inventory');
    const detail = document.getElementById('cp-inv-detail');
    if (!isVis(inventory) || !isVis(detail)) {
      // 背包細節讀不到時，只借用站方「一鍵穿裝」自己那句話（它講的就是換下來的裝備上還有卡）。
      const quick = document.getElementById('cp-auto-msg');
      if (!isVis(quick)) return '';
      const warning = [...quick.querySelectorAll('.warn')].map((el) => String(el.textContent || '').trim())
        .find((text) => /換下來的裝備上還有\s*\d+\s*張卡片/.test(text));
      return warning || '';
    }
    const selected = [...inventory.querySelectorAll('.item-cell.sel[data-uid]')];
    if (selected.length !== 1 || !selected[0].dataset.uid) return '';
    if (selected[0].classList.contains('equipped') || selected[0].classList.contains('worn')) return '';
    const name = String(detail.querySelector('.eq-name b')?.textContent || '').trim();
    if (!name) return '';
    const cards = [...detail.querySelectorAll('.card-slot.filled')];
    if (!cards.length) return '';
    const labels = cards.map((card) => String(card.getAttribute('title') || '').trim() || '未顯示名稱');
    return `「${name}」已插 ${cards.length} 張卡片：${labels.join('、')}`;
  }
  async function runPostBattleAutoEquip(manualTrigger = false) {
    if (!licSealed()) return;
    if (ROBot.autoEquipRunning) return;
    if (gearBusy() || ROBot.autoCardRunning || ROBot.autoLockRunning || ROBot.autoSellRunning || ROBot.autoStoreRunning || ROBot.mailRunning) {
      ROBot.equipStatus = '戰後換裝：等待其他作業完成';
      return;
    }
    // V0.17.0.12：開關關掉就當場不跑；跑到一半才關也在每個部位前重驗（見下面的迴圈）
    if (!cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) return;
    if (isVis(document.getElementById('npc-dialog'))) {
      ROBot.equipStatus = '戰後換裝：對話框未能安全確認，已停止，請自行處理';
      return;
    }
    if (!(document.body && document.body.classList.contains('in-lobby'))) {
      if (manualTrigger) ROBot.equipStatus = '請先回到普隆德拉大廳再執行換裝';
      return;
    }
    const equipIdentity = equipmentIdentity();
    const equipEpoch = gearStopCounter;
    if (!equipIdentity) {
      ROBot.equipStatus = '戰後換裝：等待大廳角色與職業辨識';
      return;
    }
    const cleanRequested = cfg.autoCleanCards === true;
    let beforeUids = null, removed = [], completed = false, identityIntervened = false;
    let cleanupNotice = '', cleanupUnconfirmed = false;
    ROBot.autoEquipRunning = true;
    ROBot.equipStatus = '戰後換裝：檢查各部位（固定武器種類優先，再比較 GS／攻擊）...';
    updateMonitorUI();

    let upgradedCount = 0, deferredLobby = false, userIntervened = false, gamepadIntervened = false, equipAttempted = false, stopped = false, unresolvedDialog = false, equipError = false;
    const onUserInput = (event) => {
      if (!event.isTrusted) return;
      userIntervened = true;
      if (state.lobbyRecoveryPending) markLobbyRecoveryManual();
    };
    const interrupted = () => {
      identityIntervened = identityIntervened || gearStopCounter !== equipEpoch || !equipmentSameIdentity(equipIdentity) || !licSealed();
      return userIntervened || (gamepadIntervened = gamepadIntervened || cardGamepadConnected()) || identityIntervened;
    };
    const check = () => {
      if (interrupted() || gearBusy() || !cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) {
        stopped = true;
        throw new Error('換裝已中止，或角色／大廳／場景／作業世代已改變');
      }
    };
    const click = (el) => {
      check();
      if (!el || !el.isConnected || !isVis(el) || el.disabled) throw new Error('換裝控制項已失效');
      el.click();
    };
    const userInputEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'click'];
    const cleanupUserInput = () => userInputEvents.forEach((type) => document.removeEventListener(type, onUserInput, true));
    try {
      userInputEvents.forEach((type) => document.addEventListener(type, onUserInput, true));
      if (interrupted()) {
        stopped = true;
        ROBot.equipStatus = '戰後換裝：操作環境已改變或手把已連線，已停止，請自行檢查';
        return;
      }
      const charPanel = document.getElementById('charpanel');
      const wasOpen = charPanel && !charPanel.classList.contains('hidden');
      const inventoryCheck = () => {
        check();
        if (!charPanel || document.getElementById('charpanel') !== charPanel || !isVis(charPanel) ||
            isVis(document.getElementById('npc-dialog')) || isVis(document.getElementById('cp-sock')) ||
            ['picker', 'loading', 'stages', 'gameover', 'charselect'].some((id) => isVis(document.getElementById(id))) ||
            [...document.querySelectorAll('.overlay:not(.hidden)')].some((el) => el !== charPanel)) {
          throw new Error('穿戴識別碼讀取環境已改變');
        }
      };
      const inventoryClick = (el) => { inventoryCheck(); click(el); };
      if (!wasOpen) {
        const lobbyCharBtn = document.getElementById('lobby-char');
        if (!lobbyCharBtn) {
          equipError = true;
          ROBot.equipStatus = '戰後換裝：找不到角色面板，請自行檢查';
          return;
        }
        click(lobbyCharBtn);
        await sleep(180);
        check();
      }

      // 弓手線（弓箭手／獵人／巡林者／詩人／舞孃）站方不給穿盾：連盾槽一起點只會白等重試間隔。
      // 職業一律讀 getCurrentJobInfo()（站方 jobId → BASE_JOB_OF），不寫死角色名單。
      const isArcherLine = getCurrentJobInfo().baseJob === 'archer';
      const slots = isArcherLine
        ? ['head_top', 'head_mid', 'head_low', 'armor', 'weapon', 'garment', 'shoes', 'acc1', 'acc2']
        : ['head_top', 'head_mid', 'head_low', 'armor', 'weapon', 'shield', 'garment', 'shoes', 'acc1', 'acc2'];
      // 大廳分流對話仍交給原有延遲復原流程，不能先開背包或誤判為完成。
      if (!isVis(document.getElementById('npc-dialog'))) {
        if (weaponPreference().mode !== 'any' || slots.includes('shield')) {
          await loadGameModuleData(true);
          check();
          if (!ROBot.slMod || !ROBot.gameData.asset?.manifest?.items) throw new Error('武器種類資料尚未載入');
        }
        if (cleanRequested) beforeUids = await equipmentEquippedUIDs(inventoryCheck, inventoryClick);
        if (!isVis(document.getElementById('cp-tab-equip'))) {
          inventoryClick(charPanel.querySelector('.tab-btn[data-tab="equip"]'));
          await sleep(90);
          inventoryCheck();
          if (!isVis(document.getElementById('cp-tab-equip'))) throw new Error('裝備頁未開啟');
        }
      }
      // 站方每列 .cand 提供兩個「換了會變好」的訊號（全部唯讀站方 DOM，不碰站方記憶體）：
      //   ① GS：`.gs i.up/.down` 的差額（站方 f() 用「候選總分 − 身上總分」算的）。
      //      同分站方不印 <i>（f() 的差額為 0 就整顆省略），此時改讀兩顆 GS 現讀相減，差額 0 是合法結果不是判讀失敗。
      //      身上那件的插卡（#cp-eq-current .ro-gsbrk「插卡 ±N」）不列入比較。
      //      是否移卡另依設定；比較裝備本體時仍排除身上卡片加分。判準＝差額 + 身上插卡加分 > 0。
      //   ② 攻擊：候選小字與 #cp-eq-current 的 .base-stats 都印「+N ATK／+N MATK」（站方 m()／x()），
      //      兩者相加比身上那件高＝攻擊上升；插卡／精煉那種帶 % 或其他字的不是這個格式，不會算進來
      // 固定種類不符時允許較低 GS 的合法候選；其餘仍須提升，多件符合時挑 GS 最高者。
      const offenseOf = (root) => {
        if (!root) return null;
        const hits = [];
        String(root.textContent || '').split('·').forEach((part) => {
          const m = part.trim().match(/^([+\-]?\d+)\s+(ATK|MATK)$/);
          if (m && hits.length < 2) hits.push(Number(m[1]));
        });
        return hits.length ? hits.reduce((a, b) => a + b, 0) : null;
      };
      const gsOf = (cand) => {
        const b = cand.querySelector('.gs b');
        const n = Number(String((b && b.textContent) || '').replace(/[^\d]/g, ''));
        return isFinite(n) && n > 0 ? n : -1;
      };
      // 站方 f() 的差額：▲N／▼N，N＝候選總分 − 身上總分（同分不渲染 i）
      const gsDeltaOf = (cand) => {
        const up = cand.querySelector('.gs i.up');
        const down = cand.querySelector('.gs i.down');
        const el = up || down;
        if (!el) return null;
        const n = Number(String(el.textContent || '').replace(/[^\d]/g, ''));
        return isFinite(n) ? (up ? n : -n) : null;
      };
      // 身上那件的 GS：站方把同一支算分的函式結果也印在 #cp-eq-current 的 .gs b（f(N)），站方沒給差額時拿來自己相減。
      const currentGsOf = () => {
        const cur = document.getElementById('cp-eq-current');
        return cur ? gsOf(cur) : -1;   // gsOf 讀不到回 -1，呼叫端以此區分「真的是同分」與「判讀失敗」
      };
      // 身上那件的插卡加分：站方 RO_GSBRK 印「基礎 b · 插卡 ±N · 精煉／升星 ±N」，第一個帶號數就是插卡
      const cardBonusOf = () => {
        const brk = document.querySelector('#cp-eq-current .ro-gsbrk');
        if (!brk) return 0;
        const m = String(brk.textContent || '').match(/[+\u2212-]\s*\d+/);
        if (!m) return 0;
        const n = Number(m[0].replace(/\s+/g, '').replace('\u2212', '-'));
        return isFinite(n) ? n : 0;
      };
      for (const slotName of slots) {
        if (interrupted()) { stopped = true; break; }
        if (!cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) { stopped = true; break; }
        if (isVis(document.getElementById('npc-dialog'))) { unresolvedDialog = true; break; }
        const cp = document.getElementById('charpanel');
        if (!cp || cp !== charPanel || cp.classList.contains('hidden')) { equipError = true; break; }
        if (slotName === 'shield' && weaponBlocksShield()) continue;
        const slotEl = cp.querySelector(`.equip-slot[data-slot="${slotName}"]`);
        if (!slotEl) continue;

        click(slotEl);
        await sleep(80);
        if (interrupted() || !cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) { stopped = true; break; }
        if (isVis(document.getElementById('npc-dialog'))) { unresolvedDialog = true; break; }

        const eqList = document.getElementById('cp-eq-list');
        if (!eqList) { equipError = true; break; }

        const curAtk = offenseOf(document.querySelector('#cp-eq-current .base-stats'));
        const curCard = cardBonusOf();   // 裝備本體比較不計身上插卡加分
        const curGs = currentGsOf();
        const weaponRule = weaponRuleForSlot(slotName);
        const pool = [...eqList.querySelectorAll('.cand:not(.worn)')]
          .filter((cand) => cand.querySelector('.cand-eq'))
          .filter((cand) => weaponRule.allow(cand))
          .map((cand) => {
            const gs = gsOf(cand);
            // 站方同分時整顆 <i> 不渲染，「沒有 i」不等於判讀失敗：兩顆 GS 都讀到就自己相減，補不到才留 null。
            return {
              cand,
              gs,
              delta: gsDeltaOf(cand) ?? (gs > 0 && curGs > 0 ? gs - curGs : null),
              atk: offenseOf(cand.querySelector('.cand-info small')),
            };
          })
          .filter((e) => weaponRule.force || (e.delta !== null && e.delta + curCard > 0)
            || (curAtk !== null && e.atk !== null && e.atk > curAtk));
        if (!pool.length) continue;   // 沒有符合種類且站方合法的候選，不退回其他種類
        pool.sort((a, b) => (b.gs - a.gs) || ((b.atk || 0) - (a.atk || 0)));
        if (!cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) { stopped = true; break; }
        const eqBtn = pool[0].cand.querySelector('.cand-eq');
        if (eqBtn) {
          equipAttempted = true;
          click(eqBtn);
          const openedDialog = document.getElementById('npc-dialog');
          const hadDialog = isVis(openedDialog);
          const openedButton = hadDialog ? cardTransferButton(openedDialog) : null;
          const openedOptions = openedButton ? [...openedDialog.querySelectorAll('#npc-options .ro-btn')] : [];
          const openedText = openedButton ? String(openedDialog.querySelector('#npc-text')?.textContent || '') : '';
          upgradedCount++;
          await sleep(100);

          const npcDialog = document.getElementById('npc-dialog');
          const dialogVisible = isVis(npcDialog);
          if (dialogVisible || hadDialog) {
            const transferBtn = dialogVisible ? cardTransferButton(npcDialog) : null;
            const options = transferBtn ? [...npcDialog.querySelectorAll('#npc-options .ro-btn')] : [];
            const choice = cfg.autoTransferCards === true ? options[2] : options[1];
            if (!hadDialog || npcDialog !== openedDialog || !openedButton || transferBtn !== openedButton ||
                openedOptions.length !== 3 || options.length !== 3 || options.some((el, index) => el !== openedOptions[index]) ||
                String(npcDialog.querySelector('#npc-text')?.textContent || '') !== openedText ||
                !choice || !choice.isConnected || choice.disabled || !isVis(choice) || interrupted() ||
                !cfg.autoEquipAfterRun || (!manualTrigger && !cfg.enabled)) {
              upgradedCount--;
              unresolvedDialog = true;
              break;
            }
            click(choice);
            await sleep(90);
            check();
          }
        }
      }

      if (isVis(document.getElementById('npc-dialog'))) {
        const transferBtn = cardTransferButton(document.getElementById('npc-dialog'));
        if (transferBtn) transferredDialogs.add(transferBtn);
        unresolvedDialog = true;
      }
      if (!stopped && !unresolvedDialog && !equipError && !interrupted()) {
        check();
        if (cleanRequested) {
          if (!Array.isArray(beforeUids)) throw new Error('缺少換裝前的穿戴識別碼');
          const afterUids = await equipmentEquippedUIDs(inventoryCheck, inventoryClick);
          removed = beforeUids.filter((uid) => !afterUids.includes(uid));
        }
        check();
        completed = true;
      }
      if (!wasOpen && unresolvedDialog && !equipAttempted && !interrupted() && cfg.enabled && cfg.autoEquipAfterRun && isVis(charPanel)) {
        const lobbyDialog = document.getElementById('npc-dialog');
        const backBtn = document.getElementById('cp-back');
        if (isVis(lobbyDialog) && lobbyDialog.querySelector('#npc-text .lb-pick, #npc-text [data-lb]') &&
            backBtn && charPanel.contains(backBtn) && !backBtn.disabled && isVis(backBtn)) {
          state.lobbyRecoveryPending = true;
          click(backBtn);
          await sleep(100);
          if (interrupted() || !cfg.enabled || !cfg.autoEquipAfterRun) markLobbyRecoveryManual();
          deferredLobby = !interrupted() && cfg.enabled && cfg.autoEquipAfterRun && !isVis(charPanel) &&
            document.getElementById('npc-dialog') === lobbyDialog && isVis(lobbyDialog) &&
            !!lobbyDialog.querySelector('#npc-text .lb-pick, #npc-text [data-lb]');
        }
      }
      if (!wasOpen && !unresolvedDialog && !stopped && !equipError && !interrupted() && cfg.autoEquipAfterRun && (manualTrigger || cfg.enabled)) {
        const backBtn = document.getElementById('cp-back');
        if (backBtn) {
          click(backBtn);
          await sleep(100);
          check();
        } else { completed = false; equipError = true; }
      }
      ROBot.equipStatus = deferredLobby
        ? '戰後換裝：等待選擇大廳後重新檢查'
        : unresolvedDialog
        ? '戰後換裝：對話框未能安全確認，已停止，請自行處理'
        : userIntervened || gamepadIntervened || identityIntervened
        ? '戰後換裝：偵測到操作、手把或角色／場景改變，已停止，請自行檢查'
        : equipError
        ? '戰後換裝：畫面未能完整核對，請自行檢查'
        : stopped
        ? '戰後換裝：開關已關閉，停止換裝'
        : (upgradedCount > 0
          ? `戰後換裝：已更換 ${upgradedCount} 件（固定種類優先；其餘比較 GS／攻擊）`
          : '戰後換裝：沒有符合武器種類／提升條件的候選，維持原樣');
    } catch (_) {
      equipError = true;
      ROBot.equipStatus = '戰後換裝：發生錯誤，請自行檢查';
    } finally {
      if (deferredLobby) state.lobbyRecoveryCleanup = cleanupUserInput;
      else cleanupUserInput();
      const wasInterrupted = interrupted();
      if (wasInterrupted && !unresolvedDialog && !equipError) ROBot.equipStatus = '戰後換裝：偵測到操作、手把或角色／場景改變，已停止，請自行檢查';
      const pendingDialog = document.getElementById('npc-dialog');
      if (equipmentSameIdentity(equipIdentity) && !deferredLobby && (unresolvedDialog || wasInterrupted || stopped) && isVis(pendingDialog) &&
          pendingDialog.querySelector('#npc-text .lb-pick, #npc-text [data-lb]')) markLobbyRecoveryManual();
      if (equipmentSameIdentity(equipIdentity) && !deferredLobby && (stopped || unresolvedDialog || wasInterrupted || equipError)) {
        ROBot.autoSellDoneForRun = true;
        ROBot.autoStoreDoneForRun = true;
        if (!ROBot.equipStatus.includes('本次略過自動賣物及存倉')) ROBot.equipStatus += '；本次略過自動賣物及存倉';
      }
      // DoneForRun 是本輪不再重試的排程旗標，不代表殘卡清理成功。
      if (equipmentSameIdentity(equipIdentity) && gearStopCounter === equipEpoch) ROBot.autoEquipDoneForRun = !deferredLobby;
      ROBot.autoEquipRunning = false;
      if (cleanRequested && !deferredLobby) {
        if (!completed || stopped || unresolvedDialog || equipError || wasInterrupted) {
          cleanupNotice = '殘卡清理未執行：換裝未完整成功，請手動檢查';
          cleanupUnconfirmed = equipAttempted;
        } else if (!removed.length) {
          cleanupNotice = '未偵測到本次換下的 UID，未執行殘卡清理';
        } else {
          try {
            // 關閉 autoEquipRunning 後才可取得核心作業鎖；不允許跨身分或停止世代接續。
            check();
            if (!cfg.enabled || !cfg.autoCleanCards || !equipmentSameIdentity(equipIdentity) || gearStopCounter !== equipEpoch) {
              throw new Error('殘卡清理設定或作業世代已改變');
            }
            ROBot.equipStatus += '；正在清理本次換下裝備的殘卡';
            updateMonitorUI();
            const result = await runEquipmentBatch('strip', { auto: true, onlyUids: removed, scope: 'unworn' });
            if (!result || result.ok !== true || !equipmentSameIdentity(equipIdentity) || gearStopCounter !== equipEpoch ||
                !cfg.enabled || !cfg.autoCleanCards) {
              throw new Error('未取得同一作業的完成確認，請檢查〔裝備〕結果');
            }
            cleanupNotice = '本次換下裝備的可處理殘卡已核對；略過 ' + result.skipped + ' 件，詳見〔裝備〕';
          } catch (error) {
            cleanupUnconfirmed = true;
            cleanupNotice = '殘卡清理未確認完成：' + String(error?.message || error);
          }
        }
        if (equipmentSameIdentity(equipIdentity)) {
          if (cleanupUnconfirmed) {
            ROBot.autoSellDoneForRun = true;
            ROBot.autoStoreDoneForRun = true;
            cleanupNotice += '；本次略過自動賣物及存倉';
          }
          ROBot.equipStatus += '；' + cleanupNotice;
        }
      }
      updateMonitorUI();
    }
  }

  function cardGamepadConnected() {
    try {
      return typeof navigator.getGamepads === 'function' && Array.from(navigator.getGamepads()).some((pad) => pad && pad.connected);
    } catch (_) { return true; }
  }

  async function runAutoCards() {
    if (!licSealed()) return;
    if (!cfg.enabled || !cfg.autoCardAfterRun || ROBot.autoCardDoneForRun || gearBusy()) return;
    await runEquipmentBatch('insert', { auto: true });
  }

  // =========================================================================
  // 9. 劇情對話、掉落畫面、死亡回城與自動出征
  // =========================================================================
  // 站方關卡卡片的 data-i 為全章共用索引。
  const CHAPTER_THREE_STAGES = [
    { id: 'c3_amatsu', index: 17, label: '天津' },
    { id: 'c3_gefenia', index: 18, label: '吉芬尼亞' },
    { id: 'c3_thor', index: 19, label: '托爾火山' },
    { id: 'c3_thanatos', index: 20, label: '達納托斯之塔' },   // 0.18.9.38：站方 id 與 index 由 main-hzjm14／hzjm15 現讀（Torre de Thanatos）
  ];
  const STAGE_INDEX = {
    prontera: 0,
    sewer: 1,
    sunken: 2,
    byalan: 3,
    payon: 4,
    payon_cave: 5,
    prt_castle: 6,
    orcs: 7,
    pyramid: 8,
    maze: 9,
    xmas: 10,
    louyang: 11,
    c2_gef: 12,
    c2_clock: 13,
    c2_abyss: 14,
    c2_glast: 15,
    c2_nif: 16,
    ...Object.fromEntries(CHAPTER_THREE_STAGES.map(({ id, index }) => [id, index])),
  };

  const QUEST_CHAPTER_LABELS = ['第一章', '第二章', '第三章'];

  function stageCardAvailable(card) {
    return !!card && !card.disabled && !card.classList.contains('locked') && !card.classList.contains('soon');
  }
  // V0.17.0.10：站方關卡卡片的四大狀態 cleared／open／locked／soon（main 的 Jj）。
  //   walk 只走 open（已解鎖、還沒打過）→ 打完一關站方自己把它變 cleared、下一關變 open，自然往上爬。
  // V0.17.0.11：沒有 open 時不再停手——回上一關（最後一張 cleared）持續打裝備與等級。
  //   open 的定義＝站方 RO_LAPEH／RO_EH0 判 unlocked（戰力 gsMin、Job Lv、上一關 MVP 全過），
  //   所以「達到站方那張卡的出征資訊」與「卡片是 open」是同一件事，不必自己重算需求。
  function stageCardOpen(card) {
    return stageCardAvailable(card) && card.classList.contains('open');
  }
  // locked＝站方判未解鎖（還沒達到出征資訊）。劇情關（站方 lapSkip 印「劇情關」、不靠需求、要打劇情）
  //   與尚未開放（soon）都不是「練得上去」的門檻，不能拿來當回上一關的依據。
  function stageCardLocked(card) {
    if (!card || card.disabled || !card.classList.contains('locked')) return false;
    const st = card.querySelector('.stg-state');
    return !(st && String(st.textContent || '').includes('劇情關'));
  }
  function stageCardCleared(card) {
    return !!card && !card.disabled && card.classList.contains('cleared');
  }
  function walkRoundComplete(cards) {
    return cards.some(stageCardCleared) && cards.every((card) => card.disabled || stageCardCleared(card) ||
      card.classList.contains('soon') ||
      (card.classList.contains('locked') && !stageCardLocked(card)));
  }
  function resetWalkCheck() {
    state.walkChapterChecked = {};
    state.walkLapChecked = {};
    state.walkCheckActive = false;
    deadQuestSlots.clear();   // 0.18.9.40：打完一輪重試原本那一輪，站方剛解鎖新關時不會被當成打不動一直記著
    deadQuestChapters.clear();
  }
  // 狀態列用：卡片的關卡名（站方 .stg-card-info b 的原文，含周目後綴），取不到就退回整張卡的字
  function questCardName(card) {
    const el = card && card.querySelector('.stg-card-info b');
    const txt = String((el && el.textContent) || (card && card.textContent) || '').trim();
    return txt ? txt.slice(0, 24) : '這一關';
  }

  // 0.18.9.40 出征退路：口徑改成「站方自己判能打的關優先，能打就不搬分頁」，退路只在本格完全打不動時才走。
  //   順序＝本章節較低的一輪一輪退（最後打的周目就在頭一顆）→ 換上一章節（從它自己的最高周目）再退。
  //   只點站方自己的分頁與關卡按鈕；出發與否由站方那顆 #stg-go／#stg-story 當場決定，腳本不自己判戰力。
  const deadQuestSlots = new Set();   // 本開窗期內判過「站方完全出征不了」的格子（章節:周目）；關掉選關窗就清
  const deadQuestChapters = new Set();   // 整章每一輪都試過且都打不動 ⇒ 這一輪開窗期內不必再進場
  const questCards = (stg) => [...stg.querySelectorAll('#stg-list .stg-card')];
  const stageGoReady = () => {
    const go = document.getElementById('stg-go');
    const story = document.getElementById('stg-story');
    return (isVis(go) && !go.disabled) || (isVis(story) && !story.disabled);
  };
  const slotHasFarmable = (stg) => questCards(stg).some((card) => stageCardOpen(card) || stageCardCleared(card));
  const questTabText = (btn) => String((btn && btn.textContent) || '').replace(/[\s🔒]+/g, '');
  function questChapterNum(stg) { const ch = stg.querySelector('#ch-tabs [data-chtab].primary'); return ch ? String(ch.dataset.chtab) : '1'; }
  function questLapNum(stg) { const lap = stg.querySelector('#lap-tabs [data-laptab].primary'); return lap ? String(lap.dataset.laptab) : '1'; }
  // 這一格最該打的一張：先站方判 open（已解鎖、還沒打過），再退到最後一張 cleared（打過、站方讓重打練裝）。
  function bestQuestCard(stg) {
    const cards = questCards(stg);
    const fresh = cards.find(stageCardOpen);
    if (fresh) return fresh;
    const done = cards.filter(stageCardCleared);
    return done[done.length - 1] || null;
  }
  function questLapBtns(stg) {
    const bar = stg.querySelector('#lap-tabs');
    if (!bar || bar.classList.contains('hidden')) return [];
    return [...bar.querySelectorAll('[data-laptab]')]
      .filter((b) => !b.disabled && !b.textContent.includes('🔒'))
      .sort((a, b) => Number(b.dataset.laptab) - Number(a.dataset.laptab));   // 高→低：最後打的周目排第一
  }
  function questChapterBtns(stg) {
    const bar = stg.querySelector('#ch-tabs');
    if (!bar) return [];
    return [...bar.querySelectorAll('[data-chtab]')]
      .filter((b) => ['1', '2', '3'].includes(b.dataset.chtab) && !b.disabled && !b.textContent.includes('🔒'))
      .sort((a, b) => Number(b.dataset.chtab) - Number(a.dataset.chtab));      // 高→低：最後打的章節排第一
  }
  // 搬到位之後當場驗站方的鈕；按不下去就不算找到，也不會報「已選好」。
  function questSlotTry(stg, t) {
    const card = bestQuestCard(stg);
    if (!card) return false;
    if (!card.classList.contains('sel')) card.click();
    if (!stageGoReady()) return false;
    state.walkNote = `退到「${questCardName(card)}」（${questTabText(stg.querySelector('#ch-tabs [data-chtab].primary')) || '本章節'}・${questTabText(stg.querySelector('#lap-tabs [data-laptab].primary')) || '本週目'}）持續打裝備與等級…`;
    state.lastNavAt = t;
    return true;
  }
  // 回傳 true＝已選好一個站方讓出發的格子（呼叫端這輪就能按，不要再報卡住）；false＝各章節各周目都打不動。
  function huntQuestSlot(stg, t) {
    const chNow = questChapterNum(stg);
    const fromLap = Number(questLapNum(stg)) || 1;
    const startLaps = questLapBtns(stg);
    deadQuestSlots.add(chNow + ':' + fromLap);
    for (const lapBtn of startLaps.filter((b) => Number(b.dataset.laptab) < fromLap && !deadQuestSlots.has(chNow + ':' + b.dataset.laptab))) {
      lapBtn.click();
      if (!isVis(stg)) return false;
      if (questSlotTry(stg, t)) return true;
      deadQuestSlots.add(chNow + ':' + lapBtn.dataset.laptab);
    }
    if (startLaps.length && startLaps.every((b) => deadQuestSlots.has(chNow + ':' + b.dataset.laptab))) deadQuestChapters.add(chNow);
    for (const chBtn of questChapterBtns(stg).filter((b) => !b.classList.contains('primary') && !deadQuestChapters.has(b.dataset.chtab))) {
      chBtn.click();
      if (!isVis(stg)) return false;
      const ch = questChapterNum(stg);
      const laps = questLapBtns(stg);
      // 站方落點若就是這一章最高的一輪（單周目的章節會直接落在這顆）⇒ 先試它；否則由下面由高而低的迴圈從「最後打的那一輪」開始。
      if (!laps.length || laps[0].dataset.laptab === questLapNum(stg)) {
        if (questSlotTry(stg, t)) return true;
        deadQuestSlots.add(ch + ':' + questLapNum(stg));
      }
      for (const lapBtn of laps.filter((b) => !deadQuestSlots.has(ch + ':' + b.dataset.laptab))) {
        lapBtn.click();
        if (!isVis(stg)) return false;
        if (questSlotTry(stg, t)) return true;
        deadQuestSlots.add(ch + ':' + lapBtn.dataset.laptab);
      }
      // 這一章每一輪都已知打不動 ⇒ 記起來，別每個 tick 重覆進場（關掉選關窗重開會再試一次）
      if (laps.length && laps.every((b) => deadQuestSlots.has(ch + ':' + b.dataset.laptab))) deadQuestChapters.add(chBtn.dataset.chtab);
    }
    return false;
  }
  function pickQuestChapter(stg, target, t, inspectCurrent = true) {
    if (target === 'last') return '';
    const tabs = [...stg.querySelectorAll('#ch-tabs [data-chtab]')]
      .filter((tab) => ['1', '2', '3'].includes(tab.dataset.chtab));
    const active = tabs.find((tab) => tab.classList.contains('primary'));
    const current = Number(active?.dataset.chtab);
    const open = tabs.filter((tab) => !tab.disabled && !tab.textContent.includes('🔒'));
    if (target === 'walk') {
      if (!current || !tabs.length) return '';
      const checked = state.walkChapterChecked;
      const cardsNow = [...stg.querySelectorAll('#stg-list .stg-card')];
      if (!cardsNow.length) return '';
      if (!inspectCurrent) {
        if (slotHasFarmable(stg)) return '';   // 0.18.9.40：這一格還有站方判可出征的關 ⇒ 不提前跳去低章節
        const earlier = open.filter((tab) => Number(tab.dataset.chtab) < current && !checked[tab.dataset.chtab])
          .sort((a, b) => Number(b.dataset.chtab) - Number(a.dataset.chtab))[0];   // 0.18.9.40：退最近的一章（最後打的章節），不一路拖回第一章
        if (!earlier) return '';
        state.lastNavAt = t;
        earlier.click();
        return '切換至' + QUEST_CHAPTER_LABELS[Number(earlier.dataset.chtab) - 1] + '關卡…';
      }
      if (!walkRoundComplete(cardsNow)) {
        delete checked[current];
        return '';
      }
      checked[current] = true;
      const next = open.filter((tab) => Number(tab.dataset.chtab) > current && !checked[tab.dataset.chtab])
        .sort((a, b) => Number(a.dataset.chtab) - Number(b.dataset.chtab))[0];
      if (!next) return '';
      state.lastNavAt = t;
      next.click();
      return '切換至' + QUEST_CHAPTER_LABELS[Number(next.dataset.chtab) - 1] + '關卡…';
    }
    let wanted;
    if (target === 'highest') {
      if (!tabs.length) return '';
      const emptyUntil = state.stageChapterEmptyUntil;
      if (inspectCurrent && current > 1) {
        const cards = [...stg.querySelectorAll('#stg-list .stg-card')];
        if (cards.some(stageCardAvailable)) delete emptyUntil[current];
        else if (cards.length) emptyUntil[current] = t + 120000;
      }
      wanted = open
        .filter((tab) => t >= (emptyUntil[tab.dataset.chtab] || 0))
        .sort((a, b) => Number(b.dataset.chtab) - Number(a.dataset.chtab))[0];
      if (!wanted) return '目前沒有可用的冒險章節';
    } else {
      const chapter = (/^c([23])_/.exec(target) || [])[1] || '1';
      if (chapter === '1' && !tabs.length) return '';
      wanted = open.find((tab) => tab.dataset.chtab === chapter);
      if (!wanted) return `${QUEST_CHAPTER_LABELS[Number(chapter) - 1]}尚未開放，等待選關`;
    }
    if (wanted === active) return '';
    state.lastNavAt = t;
    wanted.click();
    return `切換至${QUEST_CHAPTER_LABELS[Number(wanted.dataset.chtab) - 1]}關卡…`;
  }

  function pickQuestStage(stg, target, t) {
    const cards = [...stg.querySelectorAll('#stg-list .stg-card')];
    if (!cards.length) return '等待遊戲關卡清單…';
    const unlocked = cards.filter(stageCardAvailable);
    let wanted, walkNote = '';
    if (target === 'walk') {
      if (cards.some((card) => !card.disabled && !['open', 'cleared', 'locked', 'soon'].some((status) => card.classList.contains(status)))) return '等待遊戲關卡狀態…';
      // V0.17.0.11：先看下一關——站方把卡片判成 open 代表出征資訊（戰力／Job Lv／上一關 MVP）都過了。
      const openCard = cards.find(stageCardOpen);
      if (openCard) {
        wanted = openCard;
      } else {
        // 沒有 open＝下一關還沒達到站方那張卡的出征資訊。不講「卡住」停手：
        //   回上一關（擋住那關之前、最後一張已通關的卡）持續打裝備、打怪、升等級，
        //   等站方把它判成可出征（或開下一周目）再往下一關推。同一個周目裡回上一關，不跨周目亂跳。
        const blockedAt = cards.findIndex(stageCardLocked);
        const farmable = cards.filter((card, i) => stageCardCleared(card) && (blockedAt < 0 || i < blockedAt));
        wanted = farmable[farmable.length - 1];
        if (!wanted) {
          if (huntQuestSlot(stg, t)) return '';   // 0.18.9.40：回最後打的章節×最後打的周目，已選好且站方讓出發
          return '各章節各周目都找不到站方判可出征的關卡（戰力／Job Lv 還沒到），先練等或手動選關…';
        }
        walkNote = blockedAt >= 0
          ? `下一關「${questCardName(cards[blockedAt])}」還沒達到出征條件：回「${questCardName(wanted)}」持續打裝備與等級…`
          : `本輪能打的都打完了：持續打「${questCardName(wanted)}」等站方開下一關或下一周目…`;
      }
    } else if (target === 'highest') {
      wanted = unlocked[unlocked.length - 1];
      if (!wanted && huntQuestSlot(stg, t)) return '';   // 0.18.9.40：本章一張都不解鎖 ⇒ 同一條退路
    } else if (target === 'last' || target === 'festival') {
      const selected = cards.find((card) => card.classList.contains('sel'));
      if (stageCardAvailable(selected)) return '';
      wanted = unlocked[unlocked.length - 1];
    } else {
      const index = STAGE_INDEX[target];
      wanted = cards.find((card) => card.dataset.stage === target)
        || cards.find((card) => !card.dataset.stage && card.dataset.i !== undefined && Number(card.dataset.i) === index);
      if (!stageCardAvailable(wanted)) return '指定關卡未解鎖或尚未開放，等待選關';
    }
    state.walkNote = walkNote;   // V0.17.0.11：回上一關練的原因給出發訊息用（其他模式恆空字串）
    if (!wanted) return '本章沒有可出征的已解鎖關卡';
    if (wanted.classList.contains('sel')) return '';
    state.lastNavAt = t;
    wanted.click();
    return walkNote || (target === 'highest' ? '選擇已解鎖最高關…' : (target === 'walk' ? '選擇最低的可打新關…' : '切換至可用任務…'));
  }

  function applyDifficultyStrategy(npcDialog) {
    const strategy = cfg.diffStrategy;
    if (!npcDialog || (strategy !== 'max' && strategy !== 'min')) return;
    const sliders = npcDialog.querySelectorAll('.diff input[type="range"]:not([data-pick]):not(:disabled)');
    sliders.forEach((inp) => {
      const previous = inp.value;
      inp.value = strategy === 'max' ? (inp.max || '100') : (inp.min || '0');
      if (inp.value !== previous) {
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  function applyLobbyModeLive(mode) {
    const lb = ROBot.lobby;
    if (!lb || !lb.net) return;
    if (mode === 'solo') {
      lb.net.closed = true;
      try { clearTimeout(lb.net.timer); } catch (_) {}
      try { if (lb.net.ws) lb.net.ws.close(1000, 'solo'); } catch (_) {}
      lb.net.ws = null;
      lb.net.joined = false;
      try { lb.clearOthers?.(); } catch (_) {}
      try { lb.showStatus?.('offline'); } catch (_) {}
    } else if (mode === 'server') {
      if (lb.net.closed || !lb.net.ws) {
        lb.net.closed = false;
        try { lb.net.switchLobby?.(lb.net.lobbyId || 1); } catch (_) {}
      }
    }
  }

  // ── 選擇大廳（隨機分流）：站方換不換得動的覆核輔助
  //   站方自己用模組變數 tg ＋ localStorage["ro-survivors.lobby"] 記住選的大廳（現行快照：Ax＝"ro-survivors.lobby"、
  //   Fv() 讀、p3(a) 寫）。寫入點只有兩處：websocket 進場回應的 p3(this.lobbyId)，以及 RO_TOWN.set＝
  //   「換到另一張主城地圖」時同步寫一次。所以按完立刻比這兩個訊號（net.lobbyId 有沒有變成它、站方那顆數字
  //   有沒有變成它）就知道站方有沒有真的換，不用猜、不多存任何東西；讀不到那顆數字時一律覆核不過（退回關對話框）。
  const SITE_LOBBY_KEY = 'ro-survivors.lobby';   // 站方自己的鍵（腳本只讀、不寫）
  const lobbyPickRefused = new Set();             // 按了但站方沒換：就是目前那條、或第二主城還沒開放的那條
  const lobbyPickTown = new Set();                // 站方以「整城重進」處理的那條（會連帶重新整理頁面）⇒ 排最後才試
  function siteRememberedLobby() {
    try {
      return Math.max(0, Math.floor(Number(localStorage.getItem(SITE_LOBBY_KEY)))) || 0;   // 與站方 Fv() 同一個算式
    } catch (_) {
      return 0;
    }
  }

  // =========================================================================
  // 9.0 自動登入（0.18.9.40 起可依指示把帳密存在本機代填；預設仍不存，要你自己按「擷取登入頁的帳號密碼」才寫入）
  //   站方實證（tests/probe-login-slice.cjs）：POST api/login 欄位只有 {name,password}（無驗證碼），
  //   session 全部寫在單一 key `ro-survivors-session`＝{token,id,name,guest}；沒有 remember、沒有 auth cookie、
  //   沒有 refresh 端點，過期只靠 401。另有 RO_TAB_KICK（同一帳號只能在一個分頁／裝置）。
  //   重點：站方存檔 `ro-survivors-sync.<id>` 是 AES-GCM，金鑰＝SHA-256("ro-survivors-vault:"+token)
  //   → **拿到 token 等於拿到密碼**，所以把多組帳號的憑證存在 localStorage 跟存密碼一樣危險。
  //   本線的做法（0.18.9.40 收斂成兩種，使用者裁示「優化自動登入 不必要的移除」）：
  //                 ① 站方已儲存登入狀態 → 只按「進入」（預設，零憑證）；
  //                 ② 本機帳密 → 存在這一線自己的 key ro_jerrys_cred_v1，腳本填站方那兩欄、再按站方那顆送出鈕。
  //                    來源改成「擷取登入頁現況」而不是在面板再打一次：同一份內容不打兩遍，面板也少兩格會留明文的欄位。
  //                 （舊 ③「只代填帳號、密碼交給瀏覽器」與 ④「1.5.1 以前舊帳密」：③ 已依指示整條移除，④ 只在還存著時出現，
  //                   且與②共用同一顆「移除帳號密碼」；清掉後那顆選項自己消失，不留一個填不出來的選項。）
  //   ⚠ 殘留風險要講清楚（不假裝沒事）：站方存檔 ro-survivors-sync.<id> 的金鑰＝SHA-256("ro-survivors-vault:"+token)，
  //     拿到 token 等於拿到密碼；本機那顆 key 用 base64「混淆」不是加密，能開這台瀏覽器 F12 的人都解得開。
  //     所以：面板只顯示字數不顯示內容、狀態行與日誌從不印密碼、不傳到任何地方、一鍵清掉就在同一列。
  // =========================================================================
  const AUTOLOGIN_KEY = 'ro_jerry_autologin_v1';   // 舊版 key：本線只讀（判有無）與只清（你按清空鈕才動），從不寫入
  function legacyAutoLoginCred() {
    try {
      const raw = localStorage.getItem(AUTOLOGIN_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      const u = String((o && o.u) || '').trim();
      const p = o && o.p ? decodeURIComponent(escape(atob(o.p))) : '';
      return u && p ? { u, p } : null;
    } catch (_) {
      return null;
    }
  }
  // 0.18.9.40（依指示「直接儲存與填寫帳號與密碼」）：本機存帳號＋密碼，只供代填。
  //   寫入時機＝你按面板那顆「擷取登入頁的帳號密碼」（讀站方 #sp-login 現值）；沒按過就一顆都不寫（預設仍是零憑證）。
  const CRED_KEY = 'ro_jerrys_cred_v1';
  function localCred() {
    try {
      const blob = localStorage.getItem(CRED_KEY);
      if (!blob) return null;
      const o = JSON.parse(blob);
      const u = String((o && o.u) || '').trim();
      let p = '';
      try { p = o && o.p ? decodeURIComponent(escape(atob(String(o.p)))) : ''; } catch (_) { p = ''; }
      return u && p ? { u, p, at: Number(o && o.at) || 0 } : null;
    } catch (_) { return null; }
  }
  function saveLocalCred(u, p) {
    try {
      localStorage.setItem(CRED_KEY, JSON.stringify({ u, p: btoa(unescape(encodeURIComponent(p))), at: Date.now() }));
      return true;
    } catch (_) { return false; }
  }
  function clearLocalCred() {
    try { localStorage.removeItem(CRED_KEY); return true; } catch (_) { return false; }
  }
  const credStored = () => !!(localCred() || legacyAutoLoginCred());
  const alBadgeText = () => (localCred() ? '🔒 本機帳密' : '🔒 舊帳密');
  // 帳號格式走站方自己的準則（bundle 的 N_() 實據：3–16 個字母／數字／_）
  const SITE_USER_RE = /^[A-Za-z0-9_]{3,16}$/;
  function clearAutoLoginCred() {
    try { localStorage.removeItem(AUTOLOGIN_KEY); return true; } catch (_) { return false; }
  }
  // 帳號清單：只記名稱／站方 id／最後使用時間，不含任何憑證（藏在角色快照同一份儲存，不另開 key）
  const ACCT_FIELD = '#accts';
  function acctMap() {
    const m = roleCfgs[ACCT_FIELD];
    if (m && typeof m === 'object' && !Array.isArray(m)) return m;
    roleCfgs[ACCT_FIELD] = {};
    return roleCfgs[ACCT_FIELD];
  }
  function markAccountSeen() {
    const a = currentAccount();
    if (!a) return false;
    // 舊線使用者要求：下拉只留「真的登入過」的帳號。訪客是站方進不去正式帳號時臨時發的身分，
    //   清一次瀏覽器就換一顆 id，記下來也代填不回去，列著只會擋在看見的清單裡。
    //   角色記憶（accountKey 的 g+id）不受影響，訪客那一局玩過誰照樣記得。
    if (a.guest) return false;
    const name = String(a.name || '').trim();
    if (!name) return false;
    const map = acctMap();
    const t = Date.now();
    const cur = map[name];
    if (cur && t - Number(cur.at || 0) < 60000) return false;
    map[name] = { at: t, id: String(a.id), guest: !!a.guest };
    saveRoles();
    return true;
  }
  // 舊線以前把訪客也記成 `訪客#id`（有的還帶 accountKey 的 g 前綴），這裡連舊檔一起清掉
  // 0.18.9.40（使用者裁示「像是代填帳號（密碼由瀏覽器帶入）這個好像就不需要了」）：
  //   原本靠「站方登入過的帳號清單」長出「代填帳號 X」那幾顆選項；該選項退場後這張清單沒有別的用途 ⇒ 一併移除（站方自己的記錄我們不去動）。
  // cfg.alAcct：''＝不用帳密（沿用站方已登入狀態）；'local'＝本機帳密；'legacy'＝1.5.1 以前的舊帳密。'u:xxx' 是舊存檔殘留，由下拉那邊歸零。
  function autoLoginTarget() {
    const v = String(cfg.alAcct || '');
    if (v === 'local') {
      const c = localCred();
      return c ? { kind: 'local', u: c.u, p: c.p } : null;
    }
    if (v === 'legacy') {
      const legacy = legacyAutoLoginCred();
      return legacy ? { kind: 'legacy', u: legacy.u, p: legacy.p } : null;
    }
    return null;
  }
  // 「自動登入帳號」下拉：只列「在本機留過記錄的帳號名稱」（訪客不列）＋（若有）舊版帳密選項。
  // 名稱一律用 textContent 寫入，不經 innerHTML，避免帳號名稱當成 HTML 被解析。
  function refreshAcctOptions(sel) {
    if (!sel) return;
    // 0.18.9.40：清單收斂。使用者兩句原話＝「像是代填帳號（密碼由瀏覽器帶入）這個好像就不需要了」與「[用本機的帳號]至少改成輸入的帳號」
    //   ⇒ 本機那一顆把帳號名稱寫進 label（欄位窄，舊寫法會被截成「用本機儲存的帳號（含密碼，E…」，看不出是存了誰）。
    const lc = localCred();
    const rows = [{ v: '', t: '不用帳密：沿用站方已登入狀態（推薦）' }];
    if (lc) rows.push({ v: 'local', t: '本機：' + lc.u + '（含密碼，自動代填並送出）' });
    const lg = legacyAutoLoginCred();
    if (lg) rows.push({ v: 'legacy', t: '舊版殘留：' + lg.u + '（1.5.1 以前存的，建議按「移除帳號密碼」清掉）' });
    const same = sel.options.length === rows.length &&
      [...sel.options].every((o, i) => o.value === rows[i].v && o.textContent === rows[i].t);
    if (!same) {
      sel.innerHTML = '';
      for (const r of rows) {
        const o = document.createElement('option');
        o.value = r.v;
        o.textContent = r.t;
        sel.appendChild(o);
      }
    }
    // 之前挑的是訪客（或已被清掉的帳號）：設定要跟著清，否則 autoLoginTarget() 照樣拿它去代填一個不存在的帳號
    if (String(cfg.alAcct || '').startsWith('u:')) {   // 舊存檔停在已移除的那顆 ⇒ 歸零並講一句為什麼（不要讓人以為腳本壞了）
      cfg.alAcct = ''; saveCfg();
      setAlNote('「代填帳號（密碼由瀏覽器帶入）」那顆已依指示移除 ⇒ 已改回「不用帳密：沿用站方已登入狀態」；要腳本代填請站在登入頁按「擷取登入頁的帳號密碼」', 14000);
    }
    if (cfg.alAcct === 'local' && !localCred()) { cfg.alAcct = ''; saveCfg(); }   // 0.18.9.40：本機帳密清掉了 ⇒ 別留一個填不出來的選項
    if (sel.value !== String(cfg.alAcct || '')) sel.value = rows.some((r) => r.v === String(cfg.alAcct || '')) ? String(cfg.alAcct) : '';

  }
  function alModeText() {
    const v = String(cfg.alAcct || '');
    if (v === 'local') {
      const c = localCred();
      return c ? `模式：本機帳密「${c.u}」＋密碼 ${c.p.length} 字（自動代填並送出，只在本機）`
        : '模式：選了「本機」但本機已沒有帳密 ⇒ 請站在登入頁按「擷取登入頁的帳號密碼」重存';
    }
    if (v === 'legacy') { const l = legacyAutoLoginCred(); return '模式：讀 1.5.1 以前的舊帳密' + (l ? '「' + l.u + '」' : '') + '（建議按「移除帳號密碼」清掉）'; }
    return '模式：不用帳密，沿用站方已登入狀態（腳本不碰帳密）';
  }
  let alNoteText = '';
  let alNoteUntil = 0;
  function setAlNote(txt, ms) {
    alNoteText = String(txt || '');
    alNoteUntil = Date.now() + (ms || 8000);
  }
  // 「停在某一頁」這種每拍重講的狀態句，不能蓋掉「按了才講一句」的回饋：
  //   別人（儲存／移除鈕、切頁結果）的話還沒講完 ⇒ 這一拍不插隊；同一句話自己續期，所以不會閃一閃不見。
  function setAlNoteIfIdle(txt, ms) {
    if (alNoteText && alNoteText !== txt && Date.now() < alNoteUntil) return;
    setAlNote(txt, ms);
  }
  function updateAlStatusLine() {
    const el = uiRefs.alStatus;
    if (!el) return;
    refreshAcctOptions(uiRefs.alAcctSel);
    const last = lastRoleForAccount(accountKey());
    const cur = currentRoleName();
    let txt = `帳號：${detectGameAccount() || '未登入'} · 最近玩：${last || '還沒有記錄'} · 目前角色：${cur || '—'} ｜ ${cfg.autoLogin ? alModeText() : '自動登入目前是關閉的（勾上面才會套用）'}`;
    // 0.18.9.40 起本機可能真的有密碼（你按過「擷取登入頁的帳號密碼」），也可能只剩 1.5.1 以前的舊記錄。
    //        「腳本不會自己偷偷存」不等於「你本機什麼都沒有」⇒ 狀態行與頁首徽章都要講清楚；
    //        清不按是我的決定：那是你的本機資料，刪掉不可逆，所以只提示、不自動 removeItem。
    const localC = localCred();
    const legacyHot = credStored();
    if (localC) txt = `🔒 本機已存帳號「${localC.u}」＋密碼 ${localC.p.length} 字（只在本機代填，不傳出去）→ 不想用就選回第一列（不用刪除），要真的刪掉按「移除帳號密碼」 ｜ ${txt}`;   // 只講字數，內容不進 DOM、不進日誌
    else if (legacyHot) txt = `⚠ 本機仍留著 1.5.1 以前的帳密（含密碼）→ 按右邊「移除帳號密碼」 ｜ ${txt}`;
    if (uiRefs.alWarn) uiRefs.alWarn.classList.toggle('off', !legacyHot);
    if (uiRefs.alWarn) uiRefs.alWarn.textContent = alBadgeText();
    if (uiRefs.alWipeBtn) uiRefs.alWipeBtn.textContent = legacyHot ? '移除帳號密碼（偵測到本機憑證）' : '移除帳號密碼';
    if (alNoteText && Date.now() < alNoteUntil) txt += ` ｜ ${alNoteText}`;
    else if (alNoteText) { alNoteText = ''; }
    if (el.textContent !== txt) el.textContent = txt;
  }
  function setInputValue(inp, v) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(inp, v); else inp.value = v;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // 0.18.9.40：「跳到登入那一頁」改成狀態機＋覆核。使用者症狀「有時候不會跳到登入那一頁」的三個真實原因
  //   （站方實據寫在本區塊上方那段 @234xxxx 註解）：① 開頁太早、站方的 onclick 還沒掛 → 無效點擊；
  //   ② 站方初始會把 pane 蓋回它自己記的那一頁（認不到就是訪客）；③ 已有 session 時站方把「進入」鈕收起來。
  //   舊版把「有沒有挑帳號」「上次有沒有失敗」都排在跳頁前面 ⇒ 沒選帳號或失敗過一次就永遠停在訪客。
  const AL_TAB_MAX = 8;
  const AL_TAB_WHY = {
    'no-form': '找不到站方的登入表單（#sp-login）⇒ 只提示、不亂按',
    'no-tab': '找不到「進入」分頁鈕 ⇒ 站方版面可能換了',
    'site-hides-tab': '站方已有登入狀態、把「進入」分頁收起來 ⇒ 該按的是「進入遊戲」',
    'site-not-ready': '站方分頁的 onclick 還沒掛好（我們開頁太早）⇒ 下一輪再按',
    'giving-up': '切了 ' + AL_TAB_MAX + ' 次仍停在訪客 ⇒ 請手動點「進入」（站方可能在維護或版面換了）',
    'clicked-unverified': '已按「進入」但站方沒把該頁亮起來 ⇒ 下一輪重試',
  };
  function ensureLoginPane(t) {
    const form = document.getElementById('sp-login');
    if (!form) return 'no-form';
    if (isVis(form)) { state.alTabTries = 0; return 'open'; }
    const tab = document.querySelector('.sp-tabs [data-sp-tab="login"]');
    if (!tab) return 'no-tab';
    if (tab.classList.contains('hidden')) return 'site-hides-tab';
    if (typeof tab.onclick !== 'function') return 'site-not-ready';
    if (t - (state.alTabAt || 0) < 600) return 'waiting';
    if ((state.alTabTries || 0) >= AL_TAB_MAX) return 'giving-up';
    state.alTabAt = t;
    state.alTabTries = (state.alTabTries || 0) + 1;
    try { tab.click(); } catch (_) { return 'clicked-unverified'; }
    if (isVis(form)) { state.alTabTries = 0; return 'opened'; }
    return 'clicked-unverified';
  }

  function handleAutoLogin() {
    if (!cfg.autoLogin) return false;
    const t = now();
    if (t - (state.lastLoginAt || 0) < 2500) return false;

    // 角色選擇畫面：站方不會記住上次玩哪個角色（預設選最小有人的 slot），
    // 所以先把「這個帳號最近玩過的那隻」點成 selected，再按「開始遊戲」。
    const cs = document.getElementById('charselect');
    if (isVis(cs)) {
      const play = document.getElementById('btn-play');
      if (!play || play.disabled || isVis(document.getElementById('npc-dialog'))) return false;
      const want = lastRoleForAccount(accountKey());
      if (!want) {
        state.lastLoginAt = t;
        play.click();
        return '自動登入：角色選擇 → 開始遊戲（還沒有玩過記錄，用站方預設選中的）';
      }
      const slots = [...document.querySelectorAll('#slots .slot')];
      const hit = slots.find((el) => !el.classList.contains('empty') &&
        String((el.querySelector('.slot-name') || {}).textContent || '').trim() === want);
      if (!hit) {
        ROBot.loginStatus = `自動登入：找不到上次玩的「${want}」，已停在選角畫面（換角色請手動選一次，之後就會自動跟）`;
        return false;                       // 亂按只會玩到別的角色的設定，寧可停住
      }
      if (!hit.classList.contains('selected')) hit.click();
      if (!hit.classList.contains('selected') || play.disabled) return false;
      state.lastLoginAt = t;
      play.click();
      return `自動登入：以上次玩的「${want}」開始遊戲…`;
    }

    if (!(document.body && document.body.classList.contains('sp-on'))) return false;
    const playBtn = document.getElementById('sp-play');
    const leave = document.getElementById('sp-leave');
    const hasSession = leave && !leave.classList.contains('hidden');

    // 已儲存帳號登入狀態 → 按「進入」
    if (hasSession) {
      if (playBtn && !playBtn.disabled && isVis(playBtn)) {
        state.lastLoginAt = t;
        playBtn.click();
        return '自動登入：使用已儲存的帳號進入…';
      }
      return false;
    }

    // 尚未登入 → 先確保畫面站在「進入」那一頁，再依「自動登入帳號」決定（本機帳密／只代填帳號／舊記錄）
    const form = document.getElementById('sp-login');
    // 找不到表單時以前是「靜音 return false」⇒ 面板上一句都不講，使用者只看到畫面卡著（探針 MODE=noform 實測）。
    if (!form) { setAlNoteIfIdle(AL_TAB_WHY['no-form'], 9000); return false; }
    // 「先讓畫面站到登入那一頁」不再被「有沒有挑帳號」與「上次有沒有失敗」擋住；按完當場覆核，覆核不到就講實話。
    if (!isVis(form)) {
      const tabState = ensureLoginPane(t);
      state.lastLoginAt = t;
      if (tabState === 'opened') return '自動登入：已切到站方「進入」那頁…';
      if (tabState !== 'waiting') setAlNoteIfIdle(AL_TAB_WHY[tabState] || ('切頁結果：' + tabState), 9000);
      return false;
    }
    if (state.loginFailed) return false;
    const target = autoLoginTarget();
    if (!target) { setAlNoteIfIdle('已停在站方「進入」那頁；沒選代填來源 ⇒ 帳密由你自己輸入', 9000); return false; }
    const err = form.querySelector('.sp-error');
    if (state.loginTriedAt && err && (err.textContent || '').trim()) {
      state.loginFailed = true;
      state.alFilledAt = 0;
      ROBot.equipStatus = `自動登入失敗：${err.textContent.trim()}（已停止自動嘗試，請確認帳號密碼）`;
      return false;
    }
    if (state.loginTriedAt && t - state.loginTriedAt < 10000) return false;
    const u = form.querySelector('input[name="username"]');
    const p = form.querySelector('input[name="password"]');
    const submit = form.querySelector('button[type="submit"]');
    if (!u || !p || !submit || submit.disabled) return false;
    const fset = form.querySelector('fieldset');
    if (fset && fset.disabled) { setAlNoteIfIdle('站方那個登入表單被站方自己鎖著（fieldset disabled，帳號系統還沒啟用）⇒ 只提示、不填', 9000); return false; }
    if ((target.kind === 'local' || target.kind === 'legacy') && target.p) {
      setInputValue(u, target.u);
      setInputValue(p, target.p);
      state.lastLoginAt = t;
      state.loginTriedAt = t;
      submit.click();
      return target.kind === 'local'
        ? `自動登入：以本機儲存的帳號 ${target.u} 登入中…（密碼只從本機讀，不寫日誌、不外傳）`
        : `自動登入：以 1.5.1 以前的舊帳號 ${target.u} 登入中…（建議按「移除帳號密碼」清掉，或站在登入頁按「擷取登入頁的帳號密碼」重存）`;
    }
    // 0.18.9.40：「只代填帳號、等瀏覽器帶密碼」那條路已依指示移除 ⇒ 沒有本機帳密時不動站方的登入頁，兩格留給你自己填。
    return false;
  }

  // ── 通關到頭「未完待續」對話（圖一）───────────────────────────────
  //   站方 main.js 的 Ae() 建的 #npc-dialog：標題、內文、只有一顆 .primary「接受」；按下去走的還是站方自己的回調。
  //   bundle 的基礎字串是西語（c("Continuará...")／c("Aceptar")），繁中字表不在 main.js ⇒ 比照站方 assistant
  //   的多語正規表達式（中／西／葡／英），標題與鈕字樣都要對上才按；對不上就放過，絕不自己造對話或點別的鈕。
  const STORY_END_TITLE = /^(未完待續|contin[uú]a(?:r[áa])?|to\s*be\s*continued)[.。\s…]*$/i;
  const STORY_END_OK = /^(接受|確認|確定|aceptar|aceitar|accept|ok)[.。\s…]*$/i;
  function storyEndAcceptButton() {
    const dlg = document.getElementById('npc-dialog');
    if (!isVis(dlg)) return null;
    if (dlg.querySelector('#npc-text .lb-pick, #npc-text [data-lb]')) return null;   // 大廳分流對話是另一條路，別互踩
    // 站方標題常掛裝飾符（「◆ 未完待續……」），先把頭尾非文字剝掉；內部空白只收成一顆（英文「To be continued」才不會被黏死）
    const flat = (el) => String((el && el.textContent) || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/\s+/g, ' ').trim();
    if (!STORY_END_TITLE.test(flat(document.getElementById('npc-name')))) return null;
    for (const b of dlg.querySelectorAll('#npc-options .ro-btn.primary')) {
      const label = flat(b);
      if (label && STORY_END_OK.test(label) && !b.disabled) return b;
    }
    return null;
  }

  function handleUiAndLobby(s) {
    if (gearBusy()) return '裝備作業或預覽中，暫停自動大廳操作…';
    if (interruptedTradeDialogPending || interruptedTradeDialogBlocked(document.getElementById('npc-dialog'))) return '賣物或存倉已中斷，請手動處理對話框；若後續仍被攔住，重新整理頁面可解除保護…';
    if (state.walkCheckActive && !isVis(document.getElementById('stages'))) resetWalkCheck();
    if (ROBot.autoCardRunning) return '自動換卡中…';
    if (ROBot.autoEquipRunning) return '戰後自動換裝中…';
    if (ROBot.autoLockRunning) return '頭目裝備上鎖中…';
    if (ROBot.autoSellRunning) return '自動賣物中…';
    if (ROBot.autoStoreRunning) return '自動存倉中…';
    if (ROBot.autoRecycleRunning) return '自動卡片回收中…';
    if (ROBot.mailRunning) return '信箱代按中…';
    if (isVis(document.getElementById('npc-dialog')) && (isVis(document.getElementById('shop')) || isVis(document.getElementById('kstorage')))) return '商店或倉庫對話中，請手動處理…';
    if (state.lobbyRecoveryPending) {
      const pendingDialog = document.getElementById('npc-dialog');
      if (cardGamepadConnected()) markLobbyRecoveryManual();
      if (!isVis(pendingDialog)) clearLobbyRecovery();
      else if (state.lobbyRecoveryPending === 'manual') {
        markLobbyRecoveryManual();
        return '大廳復原已中斷，請手動處理…';
      }
      else if (!pendingDialog.querySelector('#npc-text .lb-pick, #npc-text [data-lb]')) return '對話框已變動，請手動處理…';
    }
    if (isVis(document.getElementById('charpanel')) && isVis(document.getElementById('npc-dialog'))) return '角色面板對話中，等待處理…';
    const t = now();

    // 1. 自動推進劇情對話 (#story / s.story.advance)
    if (cfg.autoStory && t - state.lastNavAt > 260) {
      if (s && s.story && s.state === 'cutscene' && s.story.sayDone) {
        s.story.advance();
        if (s.story.sayDone) s.story.advance();
        state.lastNavAt = t;
        return '推進劇情對話…';
      }
      const storyEl = document.getElementById('story');
      if (isVis(storyEl)) {
        const box = storyEl.querySelector('.story-box:not(.hidden)');
        if (box) {
          storyEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          state.lastNavAt = t;
          return '推進劇情對話…';
        }
      }
    }

    // 2. 戰利品揭曉視窗 (#drop-reveal) 與組隊擲骰 (#loot-rolls)
    if (cfg.autoChestAndDrops && t - state.lastNavAt > 450) {
      const dr = document.getElementById('drop-reveal');
      if (isVis(dr)) {
        const rollBtn = dr.querySelector('[data-c="need"], [data-c="greed"]');
        const getBtn = dr.querySelector('.dr-get');
        state.lastNavAt = t;
        if (rollBtn) rollBtn.click();
        else if (getBtn) getBtn.click();
        else dr.click();
        return '收取戰利品掉落…';
      }
      const lr = document.getElementById('loot-rolls');
      if (lr) {
        const rollBtn = lr.querySelector('[data-c="need"], [data-c="greed"]');
        if (rollBtn) {
          state.lastNavAt = t;
          rollBtn.click();
          return '組隊戰利品擲骰…';
        }
      }
    }

    if (t - state.lastNavAt < 1000) return false;

    // 2.5 通關到頭：站方「未完待續」對話只有「接受」一顆 ⇒ 按站方自己的鈕，讓後面那條回城接得上
    if (t - (ROBot.storyEndAt || 0) > 1500) {
      const endBtn = storyEndAcceptButton();
      if (endBtn) {
        state.lastNavAt = t;
        ROBot.storyEndAt = t;
        endBtn.click();
        return '通關公告：已按站方「接受」，準備回城…';
      }
    }

    // 3. 死亡或通關結算畫面 (#gameover) -> 自動點「回到普隆德拉 (#btn-restart)」
    if (cfg.autoRestart) {
      const go = document.getElementById('gameover');
      if (isVis(go)) {
        const btn = document.getElementById('btn-restart') || document.getElementById('go-continue');
        if (btn && !btn.disabled) {
          state.lastNavAt = t;
          ROBot.autoEquipDoneForRun = false;
          ROBot.autoCardDoneForRun = false;
          ROBot.autoLockDoneForRun = false;
          ROBot.autoSellDoneForRun = false;
          ROBot.autoStoreDoneForRun = false;
          ROBot.autoRecycleDoneForRun = false;   // 0.18.9.38：每一局重新算一次（回收只走一次，不逐場重回收）
          btn.click();
          return '結算畫面：自動回城中…';
        }
      }
    }

    if (isVis(document.getElementById('loading'))) return '等待大廳載入完成…';

    // 3.5 大廳分流選擇視窗 (選擇大廳 #npc-text [data-lb]) -> 依設定「隨機伺服器」或「單機模式」
    const dlg = document.getElementById('npc-dialog');
    if (isVis(dlg) && !(document.body && document.body.classList.contains('sp-on')) &&
        !ROBot.autoLockRunning && !ROBot.autoSellRunning && !ROBot.autoStoreRunning && !ROBot.mailRunning) {
      const hasLbPick = !!dlg.querySelector('#npc-text .lb-pick, #npc-text [data-lb]');
      if (hasLbPick) {
        if (cfg.roleMemory) {
          const name = currentRoleName();
          if (!name || name !== ROBot.roleName || roleKeyOf(name) !== ROBot.roleKey) return '選擇大廳：等待角色辨識…';
        }
        if (cfg.lobbyMode === 'solo') {
          const soloBtn = dlg.querySelector('#npc-options button:not(:disabled)');
          if (soloBtn) {
            state.lastNavAt = t;
            clearLobbyRecovery();
            soloBtn.click();
            return '選擇單機模式進入大廳…';
          }
        } else {
          // 隨機伺服器：從可點的分流裡只挑「站方換得動」的那條，按完立刻覆核（滿線列站方自己 disabled，不在候選）
          //   站方 Net.switchLobby 對「就是目前那條」直接 return；RO_TOWN.swap 對「第二主城還沒開放」回 true 攔下，
          //   兩種都是白按：對話框已被關掉、主幹繼續跑，站方那顆數字卻沒變 ⇒ 重新整理後又問一次（.36 的卡選擇大廳）。
          //   讀不到 ROBot.lobby.net 時改用它自己標的 .me 列（＝站方認為的那條）排除，並且不宣稱已覆核。
          const lbBtns = [...dlg.querySelectorAll('#npc-text [data-lb]:not(:disabled)')];
          if (lbBtns.length) {
            const lbNet = (ROBot.lobby && ROBot.lobby.net) || null;
            const lbCur = Number(lbNet && lbNet.lobbyId) || 0;
            const lbId = (el) => Number(el && el.dataset && el.dataset.lb) || 0;
            const lbName = (el) => String((el && el.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 24);
            const cand = lbBtns.filter((el) => {
              const id = lbId(el);
              if (!id || lobbyPickRefused.has(id)) return false;
              return lbNet ? id !== lbCur : !el.classList.contains('me');
            });
            for (let li = cand.length - 1; li > 0; li--) {            // 組內先洗牌，再讓「整城重進」那幾條沉到最後
              const lj = Math.floor(Math.random() * (li + 1));
              const lt = cand[li]; cand[li] = cand[lj]; cand[lj] = lt;
            }
            cand.sort((a, b) => (lobbyPickTown.has(lbId(a)) ? 1 : 0) - (lobbyPickTown.has(lbId(b)) ? 1 : 0));
            state.lastNavAt = t;
            clearLobbyRecovery();
            if (!lbNet) {                     // 讀不到站方連線物件：站方的 p3 是進場回應才寫，這時覆核不了 ⇒ 只按一次、不宣稱換成功
              const one = cand.length ? cand[0] : lbBtns[0];
              const nm0 = lbName(one);
              one.click();
              return `隨機選擇伺服器分流${nm0 ? '：' + nm0 : ''}（共 ${lbBtns.length} 條可選，讀不到站方連線狀態故未覆核）…`;
            }
            for (const el of cand) {
              const lid = lbId(el);
              const rem0 = siteRememberedLobby();
              el.click();
              const switched = !!lbNet && Number(lbNet.lobbyId) === lid;
              const reentered = !switched && siteRememberedLobby() === lid && rem0 !== lid;
              if (!switched && !reentered) { lobbyPickRefused.add(lid); continue; }
              if (reentered) lobbyPickTown.add(lid);
              const nm = lbName(el);
              const lbTag = switched ? '已換線' : '站方以重進主城處理';
              return `隨機選擇伺服器分流${nm ? '：' + nm : ''}（共 ${cand.length} 條可選，${lbTag}）…`;
            }
            lobbyPickRefused.clear();   // 全部覆核不過：可能是站方那顆鍵改名，清掉讓下一輪重試，別永久排除
            const fbName = lbName(lbBtns[0]);
            lbBtns[0].click();          // 不謊稱已分流，但對話框要關掉，主幹才不會卡在這裡
            return `選擇大廳：站方換不動${fbName ? '（' + fbName + '）' : ''}，先關掉對話框繼續跑，可手動改分流…`;
          }
        }
      }
    }

    if (state.lobbyRecoveryPending && isVis(dlg)) return '等待選擇大廳…';

    // 4. 在普隆德拉大廳：先執行「戰後自動換裝」，再「自動賣物」，最後「自動出征」
    const inLobby = (document.body && document.body.classList.contains('in-lobby'));
    if (inLobby && cfg.autoEquipAfterRun && !ROBot.autoEquipDoneForRun && !ROBot.autoEquipRunning) {
      runPostBattleAutoEquip(false);
      state.lastNavAt = t;
      return '戰後自動換裝中…';
    }
    if (ROBot.autoEquipRunning) return '戰後自動換裝中…';
    // 4.3 舊線保留頭目裝備：換裝 → 上鎖 → 賣物。一定要排在賣物前面，
    //     因為站方的一鍵販賣與卡普拉存倉都會跳過 item.safe，鎖晚了就來不及了。
    if (inLobby && cfg.lockBossGear && !ROBot.autoLockDoneForRun && !ROBot.autoLockRunning && state.bossLoot.length &&
        !document.querySelector('.overlay:not(.hidden)')) {
      runAutoLockBossGear();
      state.lastNavAt = t;
      return '頭目裝備上鎖中…';
    }
    if (ROBot.autoLockRunning) return '頭目裝備上鎖中…';

    if (inLobby && cfg.autoSell && !cfg.equipmentTradeHold && !ROBot.autoSellDoneForRun && !ROBot.autoSellRunning &&
        !ROBot.autoLockRunning &&
        !document.querySelector('.overlay:not(.hidden)')) {
      runAutoSell(false);
      state.lastNavAt = t;
      return '自動賣物中…';
    }
    if (ROBot.autoSellRunning) return '自動賣物中…';

    // 4.4 1-1 戰後自動存倉：換裝 → 賣物 → 存倉（前面兩步沒開就直接進這步）
    if (inLobby && cfg.autoStore && !cfg.equipmentTradeHold && !ROBot.autoStoreDoneForRun && !ROBot.autoStoreRunning && !ROBot.autoSellRunning &&
        !ROBot.autoLockRunning &&
        (ROBot.autoEquipDoneForRun || !cfg.autoEquipAfterRun) &&
        (ROBot.autoSellDoneForRun || !cfg.autoSell) &&
        !document.querySelector('.overlay:not(.hidden)')) {
      runAutoStore(false);
      state.lastNavAt = t;
      return '自動存倉中…';
    }
    if (ROBot.autoStoreRunning) return '自動存倉中…';
    // 4.45 0.18.9.38 自動卡片回收：排在存倉後面（回收不可逆，前面幾步都做完才輪到它）；沒勾開關就完全不碰這顆 NPC
    if (inLobby && cfg.autoRecycle && !ROBot.autoRecycleDoneForRun && !ROBot.autoRecycleRunning &&
        !ROBot.autoSellRunning && !ROBot.autoLockRunning && !ROBot.autoStoreRunning &&
        (ROBot.autoStoreDoneForRun || !cfg.autoStore) &&
        (ROBot.autoSellDoneForRun || !cfg.autoSell) &&
        !document.querySelector('.overlay:not(.hidden)')) {
      runAutoRecycle();
      state.lastNavAt = t;
      return '自動卡片回收中…';
    }
    if (ROBot.autoRecycleRunning) return '自動卡片回收中…';

    // 4.4b 信箱代按（V0.17.0.17）· 站在原地叫郵差開窗 → 先領取、再刪除；自己開的窗自己關。
    //   只在「窗已開」或「大廳裡已經有角色」時才動手：登入／選角畫面叫不動郵差，硬跑只會把狀態列換成「信箱代按中…」。
    if (cfg.autoMail || cfg.autoMailDel) {
      const mailReady = isVis(document.getElementById('mailbox')) || !!(ROBot.lobby && ROBot.lobby.classDef);
      if (!isVis(document.getElementById('mailbox'))) ROBot.mailPasses = 0;
      if (mailReady && !ROBot.mailRunning && (ROBot.mailPasses || 0) < MAIL_MAX_PASS && !(ROBot.mailNextAt && t < ROBot.mailNextAt)) {
        ROBot.mailPasses = (ROBot.mailPasses || 0) + 1;
        ROBot.mailNextAt = t + MAIL_RETRY_MS;
        runMailBox(false);
        state.lastNavAt = t;
        return '信箱代按中…';
      }
    }
    if (ROBot.mailRunning) return '信箱代按中…';
    if (inLobby && cfg.autoCardAfterRun && !ROBot.autoCardDoneForRun &&
        !document.querySelector('.overlay:not(.hidden)') && !isVis(document.getElementById('picker'))) {
      const cardRole = currentRoleName();
      const blocked = cardGamepadConnected() ? '自動換卡：手把已連線，本次略過' :
        (!ROBot.lobby || !ROBot.lobby.classDef || !cardRole || cardRole !== ROBot.roleName ||
          !ROBot.roleKey || roleKeyOf(cardRole) !== ROBot.roleKey) ? '自動換卡：等待角色辨識，本次略過' : '';
      if (blocked) {
        if (ROBot.cardStatus !== blocked) { ROBot.cardStatus = blocked; updateMonitorUI(); }
      } else {
        runAutoCards();
        state.lastNavAt = t;
        return '自動換卡中…';
      }
    }


    // 若已在大廳且設為單機模式，確保不連上多人伺服器
    if (inLobby && cfg.lobbyMode === 'solo' && ROBot.lobby?.net && !ROBot.lobby.net.closed) {
      applyLobbyModeLive('solo');
    }

    if (!cfg.autoQuest) return false;

    // 5. 難度確認或 NPC 對話框 (#npc-dialog) -> 套用難度策略並點選主按鈕
    if (isVis(dlg) && !(document.body && document.body.classList.contains('sp-on'))) {
      applyDifficultyStrategy(dlg);
      const primary = dlg.querySelector('.ro-btn.primary');
      if (primary && !primary.disabled) {
        state.lastNavAt = t;
        primary.click();
        return '確認難度：進入任務中…';
      }
    }

    // 6. 關卡選擇視窗 (#stages) -> 依策略選關並點擊 #stg-go 或 #stg-story
    const stg = document.getElementById('stages');
    if (isVis(stg)) {
      const target = cfg.questTarget || 'highest';
      if (target === 'walk') state.walkCheckActive = true;
      const chapterStatus = pickQuestChapter(stg, target, t, false);
      if (chapterStatus) return chapterStatus;

      // 6.1 周目分頁 (#lap-tabs [data-laptab])：依設定切換周目 (只有 1 個周目開放時分頁會隱藏)
      // V0.17.0.13：預設不再直接跳最高周目——先把當前周目打乾淨，才往下一周目走。
      //   當前周目還有 open（或卡戰力）就留在原地；整輪都 cleared（沒有 open、沒有 locked）才進下一輪。
      //   指定周目（cfg.lapTarget = 1~6）維持原行為：直接切到那一輪。
      const lapBar = stg.querySelector('#lap-tabs');
      if (lapBar && !lapBar.classList.contains('hidden')) {
        const lapTabs = [...lapBar.querySelectorAll('[data-laptab]')]
          .filter((tab) => !tab.disabled && !tab.textContent.includes('🔒'))
          .sort((a, b) => Number(a.dataset.laptab) - Number(b.dataset.laptab));
        const activeLap = lapTabs.find((tab) => tab.classList.contains('primary'));
        if (lapTabs.length && activeLap) {
          let want = null;
          if (cfg.lapTarget && cfg.lapTarget !== 'max') {
            want = lapTabs.find((b) => b.dataset.laptab === String(cfg.lapTarget)) || null;
            if (want && deadQuestSlots.has(questChapterNum(stg) + ':' + want.dataset.laptab)) want = null;   // 0.18.9.40：這一輪剛被站方判出征不了 ⇒ 先讓退路生效，別空轉
          } else {
            const cardsNow = [...stg.querySelectorAll('#stg-list .stg-card')];
            if (target === 'walk') {
              if (!cardsNow.length) return '等待遊戲關卡清單…';
              const chapter = stg.querySelector('#ch-tabs [data-chtab].primary');
              const prefix = String(chapter?.dataset.chtab || '1') + ':';
              const checked = state.walkLapChecked;
              const key = prefix + activeLap.dataset.laptab;
              const lower = lapTabs.filter((tab) => Number(tab.dataset.laptab) < Number(activeLap.dataset.laptab) && !checked[prefix + tab.dataset.laptab] && !deadQuestSlots.has(prefix + tab.dataset.laptab));
              if (lower.length && !slotHasFarmable(stg)) want = lower[lower.length - 1];   // 0.18.9.40：這一格還有能打的就不搬；要搬也只退最近的一輪
              else if (walkRoundComplete(cardsNow)) {
                checked[key] = true;
                want = lapTabs.find((tab) => Number(tab.dataset.laptab) > Number(activeLap.dataset.laptab) && !checked[prefix + tab.dataset.laptab]) || null;
              } else delete checked[key];
            } else {
              const hasOpen = cardsNow.some(stageCardOpen);
              const hasBlocked = cardsNow.some(stageCardLocked);
              const hasCleared = cardsNow.some(stageCardCleared);
              if (cardsNow.length && !hasOpen && !hasBlocked && hasCleared) {
                const idx = lapTabs.indexOf(activeLap);
                want = idx >= 0 && idx + 1 < lapTabs.length ? lapTabs[idx + 1] : null;
              }
            }
          }
          if (want && want !== activeLap) {
            state.lastNavAt = t;
            want.click();
            return `切換周目：${(want.textContent || '').trim()}…`;
          }
        }
      }

      if (target === 'highest' || target === 'walk') {
        const fallbackStatus = pickQuestChapter(stg, target, t);
        if (fallbackStatus) return fallbackStatus;
      }
      const stageStatus = pickQuestStage(stg, target, t);
      if (stageStatus) return stageStatus;

      const goBtn = document.getElementById('stg-go');
      const storyBtn = document.getElementById('stg-story');
      if (isVis(goBtn) && !goBtn.disabled) {
        state.lastNavAt = t;
        goBtn.click();
        const wn = state.walkNote || '';
        state.walkNote = '';
        return wn ? `出發前往任務…（${wn}）` : '出發前往任務…';
      }
      if (isVis(storyBtn) && !storyBtn.disabled) {
        state.lastNavAt = t;
        storyBtn.click();
        return '進入劇情任務…';
      }
    }

    // 6.5 節慶主持人面板 (#festival) -> 自動抽指定扭蛋後進入燈籠節地圖
    const fe = document.getElementById('festival');
    if (cfg.questTarget === 'festival' && isVis(fe)) {
      const gachaTab = fe.querySelector('.tab-btn[data-fe="gacha"]');
      if (gachaTab && !gachaTab.classList.contains('active')) {
        state.lastNavAt = t;
        gachaTab.click();
        return '節慶主持人：切換至扭蛋分頁…';
      }
      const feGacha = document.getElementById('fe-gacha');
      const wantBall = cfg.festivalGachaBall || 'any';
      if (feGacha && wantBall !== 'none') {
        const selector = wantBall === 'any'
          ? 'button[data-open]:not(:disabled), button[data-frags]:not(:disabled)'
          : `button[data-open="${wantBall}"]:not(:disabled), button[data-frags="${wantBall}"]:not(:disabled)`;
        const rollBtns = [...feGacha.querySelectorAll(selector)];
        if (rollBtns.length) {
          // 優先點多抽 (data-n > 1) 或第一顆可抽按鈕
          rollBtns.sort((a, b) => Number(b.dataset.n || 1) - Number(a.dataset.n || 1));
          state.lastNavAt = t;
          rollBtns[0].click();
          return `節慶主持人：抽取扭蛋中 (${wantBall === 'any' ? '全部' : `第${Number(wantBall) + 1}種`})…`;
        }
      }
      const playBtn = document.getElementById('festival-play');
      if (isVis(playBtn) && !playBtn.disabled) {
        state.lastNavAt = t;
        playBtn.click();
        return '節慶主持人：進入燈籠節地圖打怪…';
      }
    }

    // 7. 在普隆德拉廣場且無其他視窗時 -> 自動與節慶主持人或遠征隊長 (captain) 交談
    if (inLobby && !document.querySelector('.overlay:not(.hidden)')) {
      const lobby = ROBot.lobby;
      if (lobby && Array.isArray(lobby.npcs)) {
        if (cfg.questTarget === 'festival') {
          const host = lobby.npcs.find((n) =>
            n.sprite === 'npc_lantern_girl' ||
            n.id === 'lantern_girl' ||
            n.id === 'festival' ||
            /節慶|Festival|Anfitriona|Lantern/i.test(String(n.name || ''))
          );
          if (host && typeof host.onTalk === 'function') {
            state.lastNavAt = t;
            host.onTalk();
            return '廣場：自動與節慶主持人交談…';
          }
        }
        const cap = lobby.npcs.find((n) => n.id === 'captain' || n.id === 'capitan');
        if (cap && typeof cap.onTalk === 'function') {
          state.lastNavAt = t;
          cap.onTalk();
          return '廣場：自動開啟遠征任務選單…';
        }
      }
    }

    return false;
  }

  // =========================================================================
    // 10. 七分頁控制面板 UI（RO 倖存者領航員 傑瑞版 JERRY（序號版））
  // =========================================================================
  // 9.- 風險分級（只做標註與收斂，不做「躲偵測」的改寫）
  //   本站 build（hzd79845bb 測、hz3513b907 覆核）實測：指紋掃描有兩代並存——較舊的 RO_AM_C（main@1861674）與
  //   較新的 RO_FMS（main@2065714，V0.14.1 快照那版 0 處），兩者上報都走同一個 POST api/antimod（帶 x-session）。
  //   這裡刻意不把站方的訊號清單逐條抄進腳本：把黑名單整理成表交給使用者＝規避站方安全控制，不在這條線的範圍。
  //     · 這不代表可以亂改：act 是站方旗標，不用改版就能一鍵翻成 lock，而且處分寫在站方規則頁
  //       （修改存檔／外掛＝鎖定交易、永久停權、可能封鎖網路）。所以照樣「高風險的少開、預設關掉、講清楚」。
  //     · 不做改名／藏指紋：那屬於規避站方安全控制，不在這條線的範圍。
  //     · 真正會留實質證據的是改數值與移動實體（無敵、吸怪、冷卻計時、屬性數值）→ 標【高】，全部預設 off。
  const RISK_TXT = {
    lo: '低風險：只動畫面或讀資料，不代按、不改站方數值',
    mid: '中風險：會代按站方自己的按鈕（跟你手動點同一顆），站方的按鈕行為掃描會看到點擊來源',
    hi: '高風險：修改站方數值、選卡流程或場景實體；開啟前請確認帳號風險',
  };
  const RISK_TIER = {
    hidePick: ['hi', '隱藏選卡'], siteFast: ['lo', '站方快速選牌'], directPick: ['hi', '直選不開牌面'], fastLock: ['hi', '跳過開卡鎖'], timingHud: ['lo', '選卡耗時浮窗'], gfxHiPerf: ['lo', '高效能顯卡'],
    roleMemory: ['lo', '角色記憶'], riskGuard: ['lo', '風險防護'],
    autoQuest: ['mid', '自動出征'], autoStory: ['mid', '自動劇情'], autoPick: ['mid', '自動選技'],
    autoChestAndDrops: ['mid', '自動拾取'], autoMove: ['mid', '自動走位'], autoSell: ['mid', '自動賣物'],
    autoStore: ['mid', '自動存倉'], autoEquipAfterRun: ['mid', '戰後換裝'], autoTransferCards: ['mid', '自動移轉卡片'], autoCardAfterRun: ['mid', '自動換卡'], autoCleanCards: ['mid', '換裝後回收殘卡'], autoRecycle: ['mid', '自動卡片回收'], autoRestart: ['mid', '結束後再出征'],
    autoMail: ['mid', '信箱全領'], autoMailDel: ['mid', '信箱一刪'],
    lockBossGear: ['mid', '保留頭目裝備'],
    autoLogin: ['mid', '自動登入'], useSkillPriority: ['mid', '依順位選卡'], autoFocus: ['mid', '牌面專注'],
    autoBanish: ['mid', '技能放逐'], autoRerollDeck: ['mid', '整組重抽'], autoRerollCard: ['mid', '單卡重抽'],
    expVacuum: ['hi', '吸物'], expGod: ['hi', '無敵'], expMobPull: ['hi', '一般吸怪'],
    expMobCluster: ['hi', '強制吸怪'], autoChestMagnet: ['hi', '吸寶箱'], extraCdrEnabled: ['hi', '額外冷卻減免'],
    extraCdrBasic: ['hi', '冷卻減免含普攻'],
    banishWhenFull: ['mid', '槽滿後放逐'], chestPerkOps: ['mid', '寶箱牌面次數'],
    dmgMultEnabled: ['hi', '出征攻擊倍率'], dmgRedEnabled: ['hi', '出征傷害減傷'],
  };
  const RISK_LABEL = { lo: '低', mid: '中', hi: '高' };
  function applyRiskBadges(root) {
    if (!root) return;
    root.querySelectorAll('input[type="checkbox"][data-k]').forEach((cb) => {
      const info = RISK_TIER[cb.dataset.k];
      if (!info) return;
      const title = cb.closest('.row-item') && cb.closest('.row-item').querySelector('.row-title');
      if (!title || title.querySelector('.rk')) return;
      const b = document.createElement('i');
      b.className = `rk rk-${info[0]}`;
      b.textContent = RISK_LABEL[info[0]];
      b.title = `${info[1]}：${RISK_TXT[info[0]]}`;
      title.appendChild(b);
    });
  }
  function activeRiskSummary() {
    const out = { mid: [], hi: [] };
    for (const k of Object.keys(RISK_TIER)) {
      if (!cfg[k]) continue;
      const info = RISK_TIER[k];
      if (info[0] === 'hi') out.hi.push(info[1]);
      else if (info[0] === 'mid') out.mid.push(info[1]);
    }
    return out;
  }

  // ───── 調整條「開才顯示、關就收合」─────
  // 有開關的功能，附帶的調整條（和只為它服務的範圍下拉）只在功能開著時出現；
  // 吸寶箱／吸物另外看範圍：選「自訂距離」才顯示距離條，選「全圖」就收起來（全圖不設距離上限，條也沒作用）。
  // 規則集中在這張表，面板上用 data-vis="名稱" 標記要被收合的區塊，新增功能只要補一條規則＋標記。
  const VIS_RULES = {
    chestRange: () => !!cfg.autoChestMagnet,
    chestDist: () => !!cfg.autoChestMagnet && cfg.chestMagnetMode !== 'all',
    cdr: () => !!cfg.extraCdrEnabled,
    chestWish: () => !!cfg.chestWishFirst,   // 寶箱偏好選「自訂優先」才顯示自選清單
    dmgMult: () => !!cfg.dmgMultEnabled,
    dmgRed: () => !!cfg.dmgRedEnabled,
    dmgRedRow: () => !cfg.expGod,   // V0.17.0.6：無敵開著就整列收起來（勾無敵時同時把那顆開關關掉）
    vacGrid: () => !!(cfg.expVacuum || cfg.expMobPull || cfg.expMobCluster),
    vacMode: () => !!cfg.expVacuum,
    vacDist: () => !!cfg.expVacuum && cfg.vacuumMode !== 'all',
    mobRange: () => !!(cfg.expMobPull || cfg.expMobCluster),
    mobDist: () => !!cfg.expMobCluster,
  };
  function syncAdjustVisibility() {
    const root = ROBot.uiHost && ROBot.uiHost.shadowRoot;
    if (!root) return;
    let changed = false;
    root.querySelectorAll('[data-vis]').forEach((el) => {
      const fn = VIS_RULES[el.dataset.vis];
      const hide = fn ? !fn() : false;
      if (el.classList.contains('hidden') !== hide) { el.classList.toggle('hidden', hide); changed = true; }
    });
    if (changed) { try { fitPanel(); } catch (_) {} }   // 區塊收合／展開後面板高度要重算
  }

  let uiRefs = {};
  let skillSearchQuery = '';
  let lastJobKeyRendered = '';
  let lastInventoryNoticeAt = -Infinity;

  function updateMonitorUI() {
    renderEquipmentUI();
    licRefreshUi();   // 序號卡／標頭徽章跟著監控一起刷（狀態變動時 licRefreshUi 也會自己叫）
    if (!uiRefs.monitor) return;
    syncAdjustVisibility();   // 角色記憶換設定時不一定重建面板，順手對一次（沒變化就不動 DOM）
    // [職業] 分頁的內容全部來自站方即時資料，跟著監控一起刷（400ms 一條，字串比對過才動 DOM）
    if (now() - (ROBot.jobPaintAt || 0) > 400) { ROBot.jobPaintAt = now(); paintJobTab(); }
    if (cfg.activeTab === 'deity') paintDeityStatus();
    paintBuildChip(ROBot.buildFp);   // 連結燈：站方物件何時抓到、指紋何時讀到，這裡第一時間就反映（函式自己判有無變化）
    const s = ROBot.scene;
    const inLobby = (document.body && document.body.classList.contains('in-lobby'));
    const t = now();
    if (t - lastInventoryNoticeAt >= 400) {
      lastInventoryNoticeAt = t;
      const notice = ROBot.uiHost?.shadowRoot?.getElementById('leftover-card-status');
      if (notice) {
        const text = selectedInventoryCardNotice();
        if (notice.textContent !== text) notice.textContent = text;
        notice.classList.toggle('hidden', !text);   // 留白時整行收掉，不佔高度
      }
    }

    const line1 = !ROBot.hooked
          ? '警告：場景掛鉤未完成，請重新整理網頁'
          : (!cfg.enabled
              ? ('已停止輔助 (按 ' + hkLabel() + ' 重新啟動)')
              : (t < ROBot.manualPauseUntil
              ? `手動移動中 · 暫停自動走位 (${((ROBot.manualPauseUntil - t) / 1000).toFixed(1)}s)`
              : '執行中'));

    let line2 = inLobby ? '普隆德拉大廳 · 待命中' : '等待進入戰鬥場景...';
    let line3 = `走位：${inLobby ? '大廳待命' : ROBot.moveStatus}`;
    let line4 = `選擇：${ROBot.lastPick}`;
    let line5 = '裝備掉落：生成 0 / 收取 0 / 地上 0';
    let line6 = ROBot.equipStatus || '單人局內模式：所有設定即時生效';

    if (s && s.player && !inLobby) {
      const hp = Math.round(s.hp || 0);
      const maxHp = Math.round(s.stats?.maxHp || 0);
      const stg = s.stageId || 'stage';
      line2 = `${stg} · Lv ${s.level || 1} · HP ${hp}/${maxHp} · Zeny ${s.zeny || 0}`;
      const onGround = (s.pickups || []).filter(p => !p.dead && (p.kind === 'loot' || p.kind === 'card' || p.kind === 'egg')).length;
      const claimed = (s.runLoot?.length || 0) + (s.runCards?.length || 0) + (s.runEggs?.length || 0);
      const spawned = Math.max(claimed + onGround, (s.mobLoot || 0) + onGround);
      line5 = `裝備掉落：生成 ${spawned} / 收取 ${claimed} / 地上 ${onGround}`;
      if (s.deterministic || s.coop) {
        line6 = '此模式有伺服器同步；修改數值可能被忽略或拒絕';
      }
    }

    // 新功能是「附加資訊」，合併成一行，監控區最多 7 行，不會把面板撐出視窗
    const extras = [];
    // V0.17.0.7：信箱每輪紀錄（詳細資訊區放最近 3 輪；完整 10 筆在 Console 打 ROBot.mailLog）
    if ((ROBot.mailLog || []).length) {
      extras.push('信箱紀錄：' + ROBot.mailLog.slice(-3).map((e) => e.t + (e.open ? '（自開窗）' : '') + ' 領取 ' + (e.claim || '未執行') + ' → 刪除 ' + (e.del || '未執行')).join('｜'));
    }
    if (cfg.roleMemory && ROBot.roleName) extras.push(`角色：${ROBot.roleName}`);
    const perkUsage = perkUsageText(s);
    if (perkUsage) extras.push(perkUsage);
    if (ROBot.riskStatus) extras.push(`風險防護：${ROBot.riskStatus}`);
    if (ROBot.godBlocked) extras.push(ROBot.godBlocked);
    if (ROBot.dmgBlocked) extras.push(ROBot.dmgBlocked);
    if (ROBot.redStatus) extras.push(ROBot.redStatus);
    { const sbn = spdExtNote(); if (sbn) extras.push(sbn); }   // 生效中那行以 ⚠ 高風險 起頭＝走主幹（收合態也看得到），掛不上／待命留詳細區
    if (cfg.autoChestMagnet && ROBot.chestStats) {
      const cs = ROBot.chestStats;
      const pulling = cs.arm + cs.rearm;
      const bits = [`拉動中 ${pulling}${pulling && cs.eta ? `（最近 ${Math.round(cs.dmin)}px，約 ${cs.eta.toFixed(1)} 秒到）` : ''}`,
        `腳邊待開 ${cs.hold}`, `超距 ${cs.far}`, `等金幣 ${cs.wait}`, `距離上限 ${cfg.chestMagnetMode === 'all' ? '全圖' : cfg.chestMagnetDist}`];
      let why = '';
      if (cs.loot) why = '｜站方正在跑戰利品／結算視窗（lootUntil），這段時間它不開箱';
      else if (cs.wait) why = `｜金幣不足：下一顆要 ${cs.cost}，身上 ${cs.zeny}${cs.saveChest ? '（站方「保存寶箱」已開：夠錢就直接入庫）' : '（先不拖到腳邊，夠錢了自動吸）'}`;
      else if (cs.saveChest) why = '｜站方「保存寶箱」已開：吸過來是直接入庫，不是當場開';
      extras.push(`吸寶箱：本局吸過 ${ROBot.chestPulledTotal || 0} 顆（${bits.join('／')}）${why}`);
    }
    if (ROBot.fxStatus) extras.push(ROBot.fxStatus);
    if (ROBot.scriptCost) extras.push(ROBot.scriptCost);
    try { extras.push(gfxStatus()); } catch (_) {}
    if (ROBot.lobbyHideOn && inLobby) extras.push(ROBot.lobbyHooked ? '大廳：其他玩家與寵物已同幀遮蔽（模型保留，點人照樣開選單）' : '大廳：已隱藏其他玩家與寵物（輪詢兜底，新進的玩家會閃一下）');
    { const autoRun = siteAutoPickActive(); if (autoRun) extras.push(autoRun); }
    if (cfg.camZoom !== 'off') extras.push(`鏡頭：${ROBot.cam.phase === 'wait' ? '等待站方交出鏡頭物件' : now() < ROBot.cam.holdsUntil ? '讓路中（你手動拉近，時間到自動回最遠）' : '守在站方最遠（t=0）'}${ROBot.camNote ? `（${ROBot.camNote}）` : ''}`);
    { const hzi = hazardSensInfo(); extras.push(`預警圈：${hzi.label}（圈外 ${hzi.reach}px／踩圈 ${hzi.penalty} 分）`); }
    if (ROBot.loginStatus) extras.push(ROBot.loginStatus);
    if (ROBot.cardStatus) extras.push(ROBot.cardStatus);
    const cardStatusEl = ROBot.uiHost && ROBot.uiHost.shadowRoot && ROBot.uiHost.shadowRoot.getElementById('auto-card-status');
    if (cardStatusEl) cardStatusEl.textContent = ROBot.cardStatus || '';
    if (ROBot.autoStoreRunning || ROBot.autoLockRunning || ROBot.autoRecycleRunning) extras.push('大廳收尾：穿裝→上鎖→賣出→存倉' + (cfg.autoRecycle ? '→回收' : ''));
    if (cfg.enabled) {
      const rk = activeRiskSummary();
      if (rk.hi.length) extras.push(`⚠ 高風險 ${rk.hi.length} 項開著：${rk.hi.join('、')}${cfg.riskGuard ? '（風險防護僅攔截部分數值功能，不涵蓋所有高風險功能）' : '（風險防護未開；開啟也不涵蓋所有功能）'}`);
    }
    // 高風險警告一定要在收合態也看得到，所以留主幹；其餘 extras 交給 #monitor-detail（原本全部串在一行，局內撐成一整篇文章）
    const mainAlerts = extras.filter((x) => x.indexOf('⚠ 高風險') === 0);
    ROBot.monitorDetail = extras.filter((x) => mainAlerts.indexOf(x) < 0);

    // 自動登入列：帳號／最近玩的角色／目前角色＋模式，讓使用者一眼看出「這次會玩哪一個、會不會用到密碼」
    updateAlStatusLine();


    // 「保留頭目裝備」那列直接把本場狀態寫在開關下面，不用另外佔一行監控
    const lockSub = uiRefs.lockBossSub;
    if (lockSub) {
      const ltxt = !cfg.lockBossGear ? '只保護本場 Mini／MVP 掉落的傳說裝備'
        : (ROBot.autoLockRunning ? `上鎖中…（本場待處理 ${state.bossLoot.length} 件）`
          : state.bossLoot.length ? `本場 ${state.bossLoot.length} 件傳說裝備待上鎖（回大廳自動執行）`
            : (state.lockNote ? `上次：${state.lockNote}` : '本場還沒有 Mini／MVP 掉落的傳說裝備'));
      if (lockSub.textContent !== ltxt) lockSub.textContent = ltxt;
    }



    // 舊線監控整合：一張「標籤｜內容」表，主幹與詳細資訊上下合在一起、不再收合；高風險另列一行寫出是哪幾項
    const stKind = !ROBot.hooked ? 'bad' : (!cfg.enabled ? 'bad' : (t < ROBot.manualPauseUntil ? 'warn' : 'ok'));
    const rows = [['狀態', line1, stKind], ['位置', line2], ['走位', line3.replace(/^走位：/, '')], ['選卡', line4.replace(/^選擇：/, '')]];
    if (ROBot.pickTiming) rows.push(['耗時', ROBot.pickTiming]);
    rows.push(['掉落', line5.replace(/^裝備掉落：/, '')]);
    const l6 = line6.split('｜')[0];
    if (l6) rows.push(['提示', l6]);
    { const g39 = siteGateRow(); if (g39) rows.push(['站方', g39.text, g39.kind]); }   // 0.18.9.39：預設可見，不收進詳細區
    const detail = (ROBot.monitorDetail || []).slice();
    if (detail.length) rows.push(['-']);
    detail.forEach((x) => {
      const str = String(x);
      const at = str.indexOf('：');
      if (at > 0 && at <= 8) rows.push([str.slice(0, at), str.slice(at + 1)]);
      else rows.push(['資訊', str]);
    });
    // 倍速等以「⚠ 高風險」起頭的提示（原本塞在主幹）照樣列出
    extras.filter((x) => x.indexOf('⚠ 高風險') === 0 && x.indexOf('項開著') < 0).forEach((x) => rows.push(['倍速', x.replace(/^⚠ 高風險\s*·?\s*/, ''), 'warn']));
    {
      const rk = activeRiskSummary();
      if (rk.hi.length) {
        rows.push(['-']);
        rows.push(['高風險', `${rk.hi.length} 項開著：${rk.hi.join('、')}`, 'risk']);
        rows.push(['防護', !cfg.enabled ? '目前已停止輔助；仍需自行確認站方狀態' : (cfg.riskGuard ? '風險防護僅攔截部分數值功能，不保證帳號安全' : '風險防護未開；開啟也不涵蓋所有功能'), cfg.riskGuard && cfg.enabled ? '' : 'warn']);
      }
    }
    const sig = JSON.stringify(rows);
    if (uiRefs.monitor._sig !== sig) {
      uiRefs.monitor._sig = sig;
      uiRefs.monitor.textContent = '';
      for (const r of rows) {
        if (r[0] === '-') { const d = document.createElement('div'); d.className = 'sep'; uiRefs.monitor.appendChild(d); continue; }
        const k = document.createElement('span');
        k.className = 'mk' + (r[2] === 'risk' ? ' risk' : '');
        k.textContent = r[0];
        const v = document.createElement('span');
        v.className = 'mv' + (r[2] ? ' ' + r[2] : '');
        v.textContent = r[1] == null ? '' : String(r[1]);
        uiRefs.monitor.append(k, v);
      }
    }
    paintMonitorDetail();   // 詳細區與展開鈕跟著監控一起更新，不另開計時器

    if (uiRefs.stopBtn) {
      uiRefs.stopBtn.textContent = cfg.enabled ? ('停止 (' + hkLabel() + ')') : ('啟動 (' + hkLabel() + ')');
      uiRefs.stopBtn.className = cfg.enabled ? 'ro-top-btn stop' : 'ro-top-btn start';
    }
  }

  let deityViewAll = false;
  let deitySearch = '';

  function deitySkillName(id) {
    const def = ROBot.gameData.skills && ROBot.gameData.skills[id];
    const liveName = def && typeof def.name === 'string' ? def.name : '';
    return /[\u3400-\u9fff]/.test(liveName) ? liveName : (DEITY_NAMES[id] || id);
  }

  function deityJobId() {
    const s = ROBot.scene, lb = ROBot.lobby;
    const lobbyActive = !!(lb && lb.classDef && (ROBot.activeMode === 'lobby' || !isSceneActive(s)));
    const actor = lobbyActive ? lb : (s && s.classDef ? s : lb);
    if (!actor || !actor.classDef) return '';
    const id = actor.promotion || actor.look?.promotion || actor.classDef.id || '';
    return id === 'dancer' ? 'bard' : id;
  }

  function paintDeityStatus() {
    const sr = ROBot.uiHost && ROBot.uiHost.shadowRoot;
    const status = sr && sr.getElementById('deity-status');
    if (!status) return;
    const site = siteAutoPickActive();
    const base = !cfg.enabled ? '自動代選已停止；仍可調整清單。' : site ? '本局不套用神格順位。' : !cfg.chestWishFirst ? '尚未啟用：請在〔寶箱〕選擇「自訂優先」。' : !(cfg.autoChestAndDrops || cfg.autoStory) ? '尚未啟用自動寶箱／劇情代選。' : '自訂優先已啟用；符合條件的神格排在寶箱自選清單之前。';
    const role = cfg.roleMemory && !ROBot.roleKey ? ' 尚未辨識角色；選角後會載入該角色設定，這裡的修改可能被取代。' : '';
    const text = base + (site ? ' ' + site : '') + role;
    if (status.textContent !== text) status.textContent = text;
  }

  function renderDeityTab() {
    const sr = ROBot.uiHost && ROBot.uiHost.shadowRoot;
    const tab = sr && sr.getElementById('tab-deity');
    if (!tab) return;
    const selected = sr.getElementById('deity-selected');
    const list = sr.getElementById('deity-list');
    const job = deityJobId();
    const groups = Object.keys(JOB_DEFAULT_SKILLS).filter((j) => j !== 'dancer');
    const lineage = new Set([job, THIRD_TO_SECOND[job], BASE_JOB_OF[job]].filter(Boolean));
    const showingAll = deityViewAll || !groups.includes(job);
    sr.getElementById('deity-scope').textContent = showingAll ? (job ? '顯示全部職業' : '尚未偵測職業，顯示全部職業') : '目前職業及可繼承職系：' + (JOB_LABELS_ZH[job] || job);
    sr.getElementById('deity-current').classList.toggle('on', !deityViewAll);
    sr.getElementById('deity-all').classList.toggle('on', deityViewAll);
    paintDeityStatus();
    const priorities = cfg.deityPriority;
    selected.innerHTML = priorities.length ? priorities.map((id, i) =>
      '<div class="deity-selected-row"><span class="deity-selected-name">' + (i + 1) + '. ' + htmlSafe(deitySkillName(id)) + ' <small>' + htmlSafe(id) + '</small></span>' +
      '<button type="button" data-deity-action="up" data-id="' + htmlSafe(id) + '" aria-label="' + htmlSafe(deitySkillName(id)) + '上移"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button type="button" data-deity-action="down" data-id="' + htmlSafe(id) + '" aria-label="' + htmlSafe(deitySkillName(id)) + '下移"' + (i === priorities.length - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button type="button" data-deity-action="remove" data-id="' + htmlSafe(id) + '" aria-label="移除' + htmlSafe(deitySkillName(id)) + '">移除</button></div>'
    ).join('') : '<div class="note-txt">尚未選擇；原本寶箱自選及評分不變。</div>';
    const query = deitySearch.trim().toLowerCase();
    let count = 0;
    const html = groups.filter((j) => showingAll || lineage.has(j)).map((j) => {
      const ids = JOB_DEFAULT_SKILLS[j].filter((id) => !query || (deitySkillName(id) + ' ' + id + ' ' + (JOB_LABELS_ZH[j] || j)).toLowerCase().includes(query));
      if (!ids.length) return '';
      count += ids.length;
      const label = j === 'bard' ? '吟遊詩人／舞孃' : (JOB_LABELS_ZH[j] || j);
      return '<div class="deity-group"><div class="deity-group-title">' + htmlSafe(label) + (THIRD_TO_SECOND[j] ? ' · 三轉候選（實戰未驗）' : '') + '</div>' + ids.map((id) => {
        const chosen = priorities.includes(id);
        return '<button type="button" class="deity-choice' + (chosen ? ' chosen' : '') + '" data-deity-action="toggle" data-id="' + htmlSafe(id) + '" aria-pressed="' + chosen + '"><span>' + htmlSafe(deitySkillName(id)) + ' <small>' + htmlSafe(id) + '</small></span><b>' + (chosen ? '已加入' : '加入') + '</b></button>';
      }).join('') + '</div>';
    }).join('');
    list.innerHTML = html || '<div class="note-txt">找不到符合的技能；可切換全部職業或更換搜尋字。</div>';
    sr.getElementById('deity-count').textContent = '目前顯示 ' + count + ' 項；已選 ' + priorities.length + ' 項';
  }

  function changeDeityPriority(id, action) {
    const next = [...cfg.deityPriority];
    const i = next.indexOf(id);
    if (action === 'toggle') {
      if (i >= 0) next.splice(i, 1);
      else if (Object.prototype.hasOwnProperty.call(DEITY_NAMES, id)) next.push(id);
    } else if (action === 'remove' && i >= 0) next.splice(i, 1);
    else if (action === 'up' && i > 0) [next[i - 1], next[i]] = [next[i], next[i - 1]];
    else if (action === 'down' && i >= 0 && i + 1 < next.length) [next[i], next[i + 1]] = [next[i + 1], next[i]];
    else return;
    cfg.deityPriority = next;
    saveCfg();
    renderDeityTab();
  }

  function renderSkillConfigList() {
    if (!uiRefs.skillListWrap) return;
    const { info, list } = getJobSkillPriorityList();
    const s = ROBot.scene;
    const currentSkillCount = info.currentSlots.filter(id => !id.startsWith('atk_')).length;

    if (uiRefs.jobSummary) {
      uiRefs.jobSummary.textContent = `${info.jobLabel} · 本局技能 ${currentSkillCount}/${info.maxSkills} · 優先清單 ${list.length} 項`;
    }

    if (uiRefs.learnedChips) {
      const chipsIds = info.currentSlots.length ? info.currentSlots : list.slice(0, 4);
      uiRefs.learnedChips.innerHTML = chipsIds.map(id => {
        const m = getSkillMeta(id);
        return `<span class="ro-skill-chip" title="點擊置頂此技能" data-chip-id="${htmlSafe(id)}">${htmlSafe(m.name)}</span>`;
      }).join('');
      uiRefs.learnedChips.querySelectorAll('[data-chip-id]').forEach(chip => {
        chip.style.cursor = 'pointer';
        chip.addEventListener('click', () => {
          moveSkillInPlan(chip.dataset.chipId, 'top');
          renderSkillConfigList();
        });
      });
    }

    const q = (skillSearchQuery || '').trim().toLowerCase();
    uiRefs.skillListWrap.innerHTML = '';

    list.forEach((id, index) => {
      const m = getSkillMeta(id);
      if (q && !m.name.toLowerCase().includes(q) && !id.toLowerCase().includes(q) && !m.desc.toLowerCase().includes(q)) {
        return;
      }
      const isLearnedInRun = (s && typeof s.skillLevel === 'function' && s.skillLevel(id) > 0) || info.currentSlots.includes(id) || id.startsWith('atk_');
      const card = document.createElement('div');
      card.className = 'ro-sk-card' + (isLearnedInRun ? ' learned' : '') + (index === 0 ? ' top-prio' : '');
      card.title = '點擊卡片可直接將此技能設為第一優先 (置頂)';
      card.innerHTML = `
        <div class="ro-sk-ico">${m.iconUrl ? `<img src="${htmlSafe(m.iconUrl)}" alt="">` : `<span>✦</span>`}</div>
        <div class="ro-sk-body">
          <div class="ro-sk-title">${index + 1}. ${htmlSafe(m.name)} ${index < 2 ? '<span class="prio-badge">★專注</span>' : ''}</div>
          <div class="ro-sk-desc">${isLearnedInRun && !m.desc.startsWith('已學會') ? '已學會 · ' : ''}${htmlSafe(m.desc || id)}</div>
        </div>
        <div class="ro-sk-acts">
          <button type="button" data-act="top" title="置頂">↑↑</button>
          <button type="button" data-act="up" title="上移">↑</button>
          <button type="button" data-act="down" title="下移">↓</button>
        </div>
      `;
      // 點擊整張技能卡也可直接置頂，方便快速選擇當下想要的技能！
      card.addEventListener('click', () => {
        moveSkillInPlan(id, 'top');
        renderSkillConfigList();
      });
      card.querySelectorAll('button[data-act]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          moveSkillInPlan(id, btn.dataset.act);
          renderSkillConfigList();
        });
      });
      uiRefs.skillListWrap.appendChild(card);
    });
  }

  // 面板座標系：站方會用 body zoom，getBoundingClientRect 是放大後的值、style 寫的是放大前的值，
  // 所以換算一律先除以 zoom，否則縮放 125% 時夾邊會算錯、面板尾部又被切掉。
  const PANEL_EDGE = 4;    // 貼齊邊框時留的縫（0 會壓到瀏覽器視窗邊）
  const PANEL_SNAP = 18;   // 離邊框這麼近就吸附貼齊

  function hostZoom() {
    const host = uiRefs.host, panel = uiRefs.panel;
    if (!host || !panel) return 1;
    const pr = panel.getBoundingClientRect();
    return pr.height > 0 && panel.offsetHeight ? pr.height / panel.offsetHeight : 1;
  }

  // 面板固定靠左（舊線起依使用者要求，頁首那顆「⇄」鈕已移除）。另一軸一律寫 auto：
  // position:fixed 同時給 left 與 right 會被兩邊夾住拉寬，面板就會變形。
  const panelSideKey = () => 'left';

  // 面板永遠整塊留在視窗內：拖曳只改位置、不改尺寸，靠近邊框就吸附（四邊都能貼齊）
  function clampHost(snap) {
    const host = uiRefs.host;
    if (!host) return;
    const z = hostZoom() || 1;
    const u = Math.max(0.5, (cfg.uiScale || 100) / 100);        // 面板 transform 倍率
    const zc = (z / u) || 1;                                   // 站方 CSS zoom（uiScale 先拆掉才不會重複除）
    const r = host.getBoundingClientRect();
    const w = (r.width / zc) * u, h = (r.height / zc) * u;      // 視覺佔位：寬往左長、高往下長
    const side = panelSideKey();
    const maxTop = Math.max(PANEL_EDGE, innerHeight / zc - h - PANEL_EDGE);
    const maxOff = Math.max(PANEL_EDGE, innerWidth / zc - w - PANEL_EDGE);
    let top = parseFloat(host.style.top);
    let off = parseFloat(host.style[side]);
    if (!Number.isFinite(top)) top = r.top / z;
    if (!Number.isFinite(off)) off = side === 'left' ? r.left / z : (innerWidth - r.right) / z;
    top = Math.min(maxTop, Math.max(PANEL_EDGE, top));
    off = Math.min(maxOff, Math.max(PANEL_EDGE, off));
    if (snap) {
      if (top - PANEL_EDGE <= PANEL_SNAP) top = PANEL_EDGE;
      if (maxTop - top <= PANEL_SNAP) top = maxTop;
      if (off - PANEL_EDGE <= PANEL_SNAP) off = PANEL_EDGE;
      if (maxOff - off <= PANEL_SNAP) off = maxOff;
    }
    host.style.top = `${Math.round(top)}px`;
    host.style[side] = `${Math.round(off)}px`;
    host.style[side === 'left' ? 'right' : 'left'] = 'auto';
  }

  // 捲動區高度只取決於視窗尺寸，不含面板目前位置：拖到畫面下方時介面不會跟著縮小，
  // 「不被切掉」改由 clampHost() 夾位置保證。
  function fitPanel() {
    const cm = uiRefs.cMain, host = uiRefs.host, panel = uiRefs.panel;
    if (!cm || !host || !panel) return;
    const pr = panel.getBoundingClientRect(), cr = cm.getBoundingClientRect();   // 兩個都取 transform 後的視覺框，相減才是同一把尺
    const zoom = hostZoom() || 1;
    const siteZoom = (zoom / Math.max(0.5, (cfg.uiScale || 100) / 100)) || 1;
    const pw = Math.max(1, Math.min(480, Math.floor((innerWidth - 2 * PANEL_EDGE * siteZoom) / zoom)));
    if (panel.dataset.fitW !== String(pw)) { panel.dataset.fitW = String(pw); panel.style.width = pw + 'px'; }
    if (cr.height) {
      const rest = Math.max(0, (pr.height - cr.height) / zoom);
      const h = Math.max(200, Math.round(innerHeight / zoom - 2 * PANEL_EDGE - rest));
      if (cm.dataset.fitH !== String(h)) { cm.dataset.fitH = String(h); cm.style.maxHeight = h + 'px'; }
    }
    clampHost(false);                                         // 視窗變矮時把面板拉回畫面內
  }

  /* equipment-ui-032: DOM-only relocation, before original bindings. */
  function mountEquipmentTabs(shadow) {
  const doc = shadow.ownerDocument;
  const fail = (message) => { throw new Error('[equipment-ui-032] ' + message); };
  const one = (selector, root = shadow) => {
    const nodes = root.querySelectorAll(selector);
    if (nodes.length !== 1) fail(selector + ': expected 1 node, got ' + nodes.length);
    return nodes[0];
  };
  const many = (selector, count, root = shadow) => {
    const nodes = Array.from(root.querySelectorAll(selector));
    if (nodes.length !== count) fail(selector + ': expected ' + count + ' nodes, got ' + nodes.length);
    return nodes;
  };
  const oldNames = ['lic', 'stat', 'adv', 'skill', 'deity', 'job', 'chest', 'exp'];
  const sidebar = one('.c-sidebar');
  const content = one('.c-content');
  const panes = {};
  const buttons = {};
  many('.tab-btn[data-tab]', oldNames.length, sidebar);
  oldNames.forEach((name) => {
    panes[name] = one('#tab-' + name);
    buttons[name] = one('.tab-btn[data-tab="' + name + '"]', sidebar);
    if (panes[name].parentNode !== content) fail('tab-' + name + ': unexpected container');
  });
  const within = (selector, parentSelector, tab) => {
    const control = one(selector);
    const node = parentSelector ? control.closest(parentSelector) : control;
    if (!node || !panes[tab].contains(node)) fail(selector + ': unexpected ' + tab + ' boundary');
    return node;
  };
  const row = (key, tab) => within('input[data-k="' + key + '"]', '.row-item', tab);

  // Resolve every original node before moving any of them. Never clone controls.
  const equipRows = {
    swap: row('autoEquipAfterRun', 'adv'),
    transfer: row('autoTransferCards', 'adv'),
    cards: row('autoCardAfterRun', 'adv'),
    leftover: within('#leftover-card-status', '.row-item', 'adv'),
    protect: row('lockBossGear', 'adv'),
    sell: row('autoSell', 'adv'),
    quality: within('#sell-q-list', '.row-item', 'adv'),
    store: row('autoStore', 'adv'),
  };
  const guard = row('riskGuard', 'exp');
  const guardText = one('.row-sub', guard);
  const pickRows = ['hidePick', 'siteFast', 'directPick', 'fastLock'].map((key) => row(key, 'exp'));
  const speed = within('#sel-game-speed', '.row-item', 'adv');
  const pullRows = ['expVacuum', 'expMobPull', 'expMobCluster'].map((key) => row(key, 'exp'));
  pullRows.push(row('autoChestMagnet', 'chest'));
  const combatRows = ['expGod', 'dmgMultEnabled', 'dmgRedEnabled'].map((key) => row(key, 'exp'));
  combatRows.push(row('extraCdrEnabled', 'skill'));
  const vacGrid = within('[data-vis="vacGrid"]', null, 'exp');
  const vacDist = within('[data-vis="vacDist"]', null, 'exp');
  const mobDist = within('[data-vis="mobDist"]', null, 'exp');
  const chestRange = many('[data-vis="chestRange"]', 2, panes.chest);
  const chestDist = within('[data-vis="chestDist"]', null, 'chest');
  const cdr = many('[data-vis="cdr"]', 2, panes.skill);
  if (!chestRange[0].classList.contains('c-grid-sel') || !chestRange[1].classList.contains('note-txt')) fail('chestRange: unexpected order');
  if (!cdr[0].classList.contains('ctrl-row') || !cdr[1].classList.contains('note-txt')) fail('cdr: unexpected order');
  const expNote = one('.warn-txt', panes.exp);
  // 0.18.9.40〔卡片〕分頁要搬的四樣，先在原始位置解析好（搬完就找不到錨點了）。
  const gfxRow = row('gfxHiPerf', 'exp');
  const recycleRow = row('autoRecycle', 'adv');
  const crKeepCard = within('#sel-cr-keep', '.c-sel-card', 'adv');
  const flipNote = one('.note-txt', panes.exp);
  const newIds = ['tab-equip', 'tab-risk', 'gear-equip-actions', 'gear-trade-actions', 'gear-lock-actions',
    'gear-scan', 'gear-strip', 'gear-strip-worn', 'gear-strip-one', 'gear-insert', 'gear-confirm', 'gear-cancel', 'gear-release',
    'gear-status', 'gear-preview', 'gear-inspect', 'gear-unlock-all', 'gear-lock-cancel', 'gear-lock-status', 'gear-lock-report',
    'weapon-mode', 'weapon-type', 'weapon-refresh', 'weapon-status', 'risk-summary'];
  newIds.forEach((id) => {
    if (shadow.querySelectorAll('[id="' + id + '"]').length) fail(id + ': already exists');
  });
  if (shadow.querySelectorAll('input[data-k="autoCleanCards"]').length) fail('autoCleanCards: already exists');

  const element = (tag, className, text, id) => {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    if (id) el.id = id;
    return el;
  };
  const append = (parent, node) => parent.appendChild(node);
  const section = (parent, title) => {
    const box = append(parent, element('section'));
    const heading = append(box, element('div', 'ctrl-lbl', title));
    heading.style.margin = '9px 2px 5px';
    return { box, grid: append(box, element('div', 'c-grid-sw one')) };
  };
  const actions = (parent, id) => {
    const bar = append(parent, element('div', 'n-bar', undefined, id));
    bar.style.flexWrap = 'wrap';
    return bar;
  };
  const button = (parent, id, label, disabled = false) => {
    const btn = append(parent, element('button', 'ro-top-btn', label, id));
    btn.type = 'button';
    btn.disabled = disabled;
    return btn;
  };
  const status = (parent, id, text) => {
    const node = append(parent, element('div', 'note-txt', text, id));
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    node.style.whiteSpace = 'pre-wrap';
    node.style.overflowWrap = 'anywhere';
    return node;
  };

  panes.equip = append(content, element('div', '', undefined, 'tab-equip'));
  panes.risk = append(content, element('div', '', undefined, 'tab-risk'));
  buttons.equip = button(sidebar, '', '裝備');
  buttons.equip.className = 'tab-btn';
  buttons.equip.dataset.tab = 'equip';
  // 圖示比照其他分頁：放一顆 .tab-ico 在文字節點前面，順序、寬度與點選行為都不變。
  buttons.equip.insertBefore(element('span', 'tab-ico', '🛡️'), buttons.equip.firstChild);
  buttons.risk = button(sidebar, '', '風險');
  buttons.risk.className = 'tab-btn';
  buttons.risk.dataset.tab = 'risk';
  buttons.risk.insertBefore(element('span', 'tab-ico', '⚠️'), buttons.risk.firstChild);

  const swap = section(panes.equip, '換裝');
  append(swap.grid, equipRows.swap);
  append(swap.box, element('div', 'note-txt', '武器種類限制在〔職業〕設定；既有換裝判斷與開關維持原值。'));
  actions(swap.box, 'gear-equip-actions');

  const bagLock = section(panes.equip, '背包鎖定');
  bagLock.grid.remove();
  append(bagLock.box, element('div', 'note-txt', '掃描背包內全部裝備的鎖定狀態；「全解鎖」只逐件點站方自己的「🔓 解鎖」，可隨時中止。背包「全部」只列裝備，材料另頁。'));
  const bagLockActions = actions(bagLock.box, 'gear-lock-actions');
  button(bagLockActions, 'gear-inspect', '檢查背包裝備');
  button(bagLockActions, 'gear-unlock-all', '裝備全解鎖');
  button(bagLockActions, 'gear-lock-cancel', '中止', true);
  status(bagLock.box, 'gear-lock-status', '尚未檢查；背包「全部」只列裝備，材料另頁。');
  const bagLockReport = append(bagLock.box, element('div', 'monitor', '尚無檢查結果。', 'gear-lock-report'));
  bagLockReport.setAttribute('role', 'region');
  bagLockReport.setAttribute('aria-label', '背包鎖定檢查結果');
  bagLockReport.style.maxHeight = '180px';
  bagLockReport.style.overflowY = 'auto';

  const cards = section(panes.exp, '卡片整理');   // 0.18.9.40：卡片整理整塊從〔裝備〕搬到〔卡片〕（原〔進階〕）
  append(cards.grid, equipRows.transfer);
  append(cards.grid, equipRows.cards);
  const cleanRow = append(cards.grid, element('div', 'row-item'));
  const cleanText = append(cleanRow, element('div', 'row-txt'));
  append(cleanText, element('div', 'row-title', '換裝後回收殘卡'));
  append(cleanText, element('div', 'row-sub', '預設關閉；只清本次換下的裝備，略過受保護裝備與其他角色'));
  const cleanLabel = append(cleanRow, element('label', 'sw'));
  const clean = append(cleanLabel, element('input'));
  clean.type = 'checkbox';
  clean.dataset.k = 'autoCleanCards';
  clean.checked = cfg.autoCleanCards === true;
  clean.setAttribute('aria-label', '換裝後回收殘卡');
  append(cleanLabel, element('span', 'slider'));
  append(cards.grid, equipRows.leftover);
  append(cards.box, element('div', 'warn-txt', '拆卡分未穿戴／全身／背包單件；略過受保護裝備與其他角色。GS 只比分數；拆插卡後交易暫停，取消只停未完成步驟。'));
  const cardActions = actions(cards.box);
  button(cardActions, 'gear-scan', '掃描未穿戴殘卡');
  button(cardActions, 'gear-strip', '預覽清理未穿戴殘卡');
  button(cardActions, 'gear-strip-worn', '預覽移除全身卡片');
  button(cardActions, 'gear-strip-one', '預覽移除單件卡片');
  button(cardActions, 'gear-insert', '預覽 GS 一鍵插卡');
  status(cards.box, 'gear-status', '尚未掃描；請先預覽，核對後才確認執行。');
  const preview = append(cards.box, element('div', 'monitor', '尚無預覽。', 'gear-preview'));
  preview.setAttribute('role', 'region');
  preview.setAttribute('aria-label', '裝備與卡片操作預覽');
  preview.style.overflowWrap = 'anywhere';
  preview.style.maxHeight = '220px';
  preview.style.overflowY = 'auto';
  const confirmActions = actions(cards.box);
  button(confirmActions, 'gear-confirm', '確認執行', true);
  button(confirmActions, 'gear-cancel', '取消');
  button(confirmActions, 'gear-release', '解除交易暫停', true);

  const trade = section(panes.equip, '保護與收納');
  [equipRows.protect, equipRows.sell, equipRows.quality, equipRows.store].forEach((node) => append(trade.grid, node));
  actions(trade.box, 'gear-trade-actions');
  append(trade.box, element('div', 'note-txt', '階級上限（T1–T10）走站方 assistant 同款路：讀站方 tooltip 的 Tier、逐格點站到 .picked、再按站方賣出鈕與確認框。讀不到階級或讀不懂插卡狀態的裝備一律保留；這條路比站方 assistant 多一道保護：已插卡的裝備不賣（站方 assistant 本身不排除插卡）。關閉＝走站方一鍵販賣，同樣含插卡／精煉排除。'));

  const weapon = section(panes.job, '武器種類');
  const selectCard = (id, label, options) => {
    const card = append(weapon.grid, element('div', 'c-sel-card'));
    const lbl = append(card, element('label', 'ctrl-lbl', label));
    lbl.htmlFor = id;
    const sel = append(card, element('select', 'ro-sel', undefined, id));
    options.forEach(([value, text]) => {
      const option = append(sel, element('option', '', text));
      option.value = value;
    });
    return sel;
  };
  selectCard('weapon-mode', '換裝武器模式', [['any', '不限'], ['keep', '維持種類'], ['fixed', '固定種類']]);
  selectCard('weapon-type', '固定武器種類', [['', '等待辨識']]);
  button(actions(weapon.box), 'weapon-refresh', '讀取可用種類');
  status(weapon.box, 'weapon-status', '等待辨識目前角色與可用武器種類；二轉選擇維持原設定。');

  append(panes.risk, element('div', 'warn-txt', '本頁集中高風險功能，不會更動既有預設。修改數值、選卡流程或場景實體可能導致帳號處分；風險防護不保證免於停權。'));
  status(panes.risk, 'risk-summary', '風險狀態等待更新；請逐項確認已啟用功能。');
  const protection = section(panes.risk, '防護範圍');
  guardText.textContent = '僅依既有場景限制攔截部分數值功能，不涵蓋所有高風險功能，也不能保證帳號安全。';
  append(protection.grid, guard);
  const pick = section(panes.risk, '選卡與倍速');
  pickRows.forEach((node) => append(pick.grid, node));
  append(pick.grid, speed);
  append(pick.box, flipNote);   // 「翻牌特效／精簡掉落是站方自己的開關」那段說明跟著選卡項目搬到〔風險〕
  const pull = section(panes.risk, '吸取與範圍');
  pullRows.forEach((node) => append(pull.grid, node));
  [vacGrid, vacDist, mobDist, chestRange[0], chestDist, chestRange[1]].forEach((node) => append(pull.box, node));
  const combat = section(panes.risk, '戰鬥數值與冷卻');
  combatRows.forEach((node) => append(combat.grid, node));
  cdr.forEach((node) => append(combat.box, node));
  // 0.18.9.40：〔進階〕換名〔卡片〕＋內容換血。內部鍵仍是 exp（舊存檔的 activeTab 值照用，設定不用重貼）。
  cards.grid.insertBefore(gfxRow, equipRows.cards);   // 0.18.9.40（使用者指示）：高效能顯卡進〔卡片〕，落在「自動移轉卡片」與「自動換卡」中間
  append(cards.grid, recycleRow);               // 自動卡片回收 → 〔卡片〕
  append(cards.grid, crKeepCard);               // 每種保留幾張 → 跟著搬，才不會開關在〔卡片〕、張數在〔冒險〕
  buttons.exp.textContent = '卡片';
  buttons.exp.insertBefore(element('span', 'tab-ico', '🎴'), buttons.exp.firstChild);

  expNote.textContent = '本頁只放卡片相關功能；原〔進階〕的數值與吸取已移到〔風險〕。';
  // Discard only empty, anonymous layout wrappers left by the moves.
  ['adv', 'skill', 'chest', 'exp'].forEach((name) => {
    panes[name].querySelectorAll('.c-grid-sw, .c-grid-sel').forEach((node) => {
      if (!node.children.length && !node.id && !node.hasAttribute('data-vis')) node.remove();
    });
  });
  const active = cfg.activeTab;
  const TAB_GROUPS = [
    ['帳號', ['lic', 'stat']],
    ['冒險', ['adv']],
    ['角色', ['skill', 'deity', 'job']],
    ['物品', ['equip', 'chest', 'exp']],
    ['風險', ['risk']],
  ];
  TAB_GROUPS.forEach(([label, names]) => {
    append(sidebar, element('div', 'tab-group-lbl', label));
    names.forEach((name) => {
      append(sidebar, buttons[name]);
      append(content, panes[name]);
      buttons[name].classList.toggle('active', name === active);
      panes[name].classList.toggle('hidden', name !== active);
    });
  });
}

  function buildUI() {
    if (document.getElementById(UID)) return;
    if (!document.body) return;

    const host = document.createElement('div');
    host.id = UID;
    ROBot.uiHost = host;
    const isGameHost = location.hostname === 'ycwin168.com';
    const side0 = panelSideKey();
    host.style.cssText = `position:fixed;top:14px;${side0}:14px;${side0 === "left" ? 'right:auto;' : 'left:auto;'}z-index:2147483646;user-select:none;font-family:"Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif;display:${isGameHost ? 'block' : 'none'};`;
    for (const ev of ['pointerdown', 'mousedown', 'click', 'wheel', 'keydown']) {
      host.addEventListener(ev, (e) => e.stopPropagation());
    }
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; }
      .panel {
        width: 480px;
        background: rgba(18, 20, 26, var(--panel-alpha, 0.92));
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: #e2e8f0;
        border: 2px solid #f97316;
        border-radius: 14px;
        box-shadow: 0 0 0 1px rgba(249, 115, 22, 0.28), 0 0 16px rgba(249, 115, 22, 0.34), 0 20px 50px rgba(0, 0, 0, 0.78);
        overflow: hidden;
        font-size: 12px;
        transform-origin: top right;
      }
      .hdr {
        display: flex; align-items: center; justify-content: space-between;
        padding: 8px 12px;
        background: rgba(28, 22, 16, 0.94);
        border-bottom: 1px solid rgba(249, 115, 22, 0.55);
        cursor: grab;
      }
      .hdr:active { cursor: grabbing; }
      .hdr-left { display: flex; align-items: center; gap: 8px; }
      .hdr-logo {
        width: 26px; height: 26px; border-radius: 8px;
        background: rgba(249, 115, 22, 0.18);
        border: 1px solid rgba(249, 115, 22, 0.85);
        display: flex; align-items: center; justify-content: center;
        color: #fb923c; font-size: 15px; line-height: 1;
      }
      .hdr-sub { font-size: 9px; letter-spacing: 1px; color: #fdba74; font-weight: 700; }
      .lk { display: inline-flex; align-items: center; gap: 4px; vertical-align: middle; }
      .lk-dot { width: 8px; height: 8px; border-radius: 50%; background: #94a3b8; box-shadow: 0 0 5px rgba(148, 163, 184, .85); flex: 0 0 auto; }
      .lk-txt { letter-spacing: 1px; color: #94a3b8; }
      .lk-ok .lk-dot { background: #22c55e; box-shadow: 0 0 6px rgba(34, 197, 94, .9); }
      .lk-ok .lk-txt { color: #4ade80; }
      .lk-bad .lk-dot { background: #ef4444; box-shadow: 0 0 7px rgba(239, 68, 68, .95); }
      .lk-bad .lk-txt { color: #f87171; }
      .lk-warn .lk-dot { background: #f59e0b; box-shadow: 0 0 6px rgba(245, 158, 11, .9); }
      .lk-warn .lk-txt { color: #fbbf24; }
      .hdr-title { font-size: 13px; font-weight: 800; color: #f8fafc; line-height: 1.15; }
      .hdr-right { display: flex; align-items: center; gap: 5px; }
      .min-btn {
        width: 24px; height: 24px; border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.14);
        background: #262a36; color: #cbd5e1; cursor: pointer;
        font-size: 13px; line-height: 1; font-weight: 800;
      }
      .min-btn:hover { background: #323848; color: #fff; }
      .ro-top-btn {
        padding: 4px 9px; border-radius: 6px; font-size: 11px; font-weight: 700;
        cursor: pointer; border: 1px solid rgba(255,255,255,0.14);
        background: #222632; color: #e2e8f0;
      }
      .ro-top-btn:hover { filter: brightness(1.12); }
      .ro-top-btn.stop { background: #dc2626; color: #fff; border-color: #f87171; }
      .ro-top-btn.start { background: #16a34a; color: #fff; border-color: #4ade80; }
      .jb-wrap { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; }
      .jb-btn {
        padding: 3px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(255,255,255,0.14); background: #222632; color: #cbd5e1;
      }
      .jb-btn:hover { filter: brightness(1.18); }
      .jb-btn.on { border-color: #f97316; color: #f97316; background: rgba(249,115,22,0.16); }
      .jb-btn.cur { border-style: dashed; }   /* 目前的二轉：虛線框，與偏好（on）的實線橘框分開 */
      .jb-cur { color: #f97316; font-weight: 800; }

      .body { display: flex; flex-direction: column; }

      .c-main { display: flex; max-height: min(78vh, calc(100vh - 150px)); }
      .c-sidebar {
        width: 62px;
        background: rgba(14, 16, 21, 0.86);
        border-right: 1px solid rgba(255,255,255,0.07);
        padding: 9px 5px;
        display: flex; flex-direction: column; gap: 7px; align-items: center;
        flex-shrink: 0; overflow-y: auto; min-height: 0;
      }
      .tab-btn {
        flex-shrink: 0;
        width: 50px; padding: 7px 3px; border-radius: 9px; text-align: center;
        border: 1px solid transparent; background: transparent;
        color: #64748b; font-size: 10.5px; font-weight: 700; cursor: pointer;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        transition: all 0.14s;
      }
      .tab-btn:hover { color: #cbd5e1; background: rgba(255,255,255,0.04); }
      .tab-btn.active {
        background: rgba(245, 158, 11, 0.16); color: #fbbf24; border-color: rgba(245, 158, 11, 0.42);
      }
      .tab-group-lbl {
        width: 100%; flex-shrink: 0; text-align: center;
        font-size: 9px; line-height: 1.2; letter-spacing: .4px;
        color: #7c8aa3; font-weight: 800; margin: 1px 0 -2px;
      }
      .tab-group-lbl:not(:first-child) {
        border-top: 1px solid rgba(255,255,255,0.08);
        padding-top: 5px; margin-top: 3px;
      }
      .tab-ico { font-size: 15px; line-height: 1.1; }
      .deity-toolbar { display:flex; flex-wrap:wrap; gap:5px; margin:6px 0; }
      .deity-search { flex:1; min-width:130px; padding:6px; border-radius:6px; color:#e2e8f0; background:#171b24; border:1px solid #475569; }
      .deity-selected, .deity-list { overflow-y:auto; border:1px solid #3c4352; border-radius:7px; background:rgba(15,18,26,.7); }
      .deity-selected { max-height:150px; margin:5px 0 8px; padding:4px; }
      .deity-list { max-height:260px; padding:5px; }
      .deity-selected-row, .deity-choice { display:flex; align-items:center; gap:4px; padding:4px; }
      .deity-selected-name, .deity-choice span { flex:1; min-width:0; overflow-wrap:anywhere; }
      .deity-selected small, .deity-choice small { color:#94a3b8; font-size:10px; }
      .deity-selected button { color:#e2e8f0; background:#252b39; border:1px solid #475569; border-radius:5px; cursor:pointer; }
      .deity-selected button:disabled { opacity:.4; cursor:default; }
      .deity-group-title { color:#fbbf24; font-weight:700; margin:6px 3px 3px; }
      .deity-choice { width:100%; text-align:left; color:#e2e8f0; background:transparent; border:1px solid transparent; border-radius:5px; cursor:pointer; }
      .deity-choice:hover, .deity-choice.chosen { background:rgba(249,115,22,.13); border-color:rgba(249,115,22,.38); }
      .deity-choice b { color:#fbbf24; white-space:nowrap; }

      .c-content {
        flex: 1; padding: 9px 11px; overflow-y: auto; min-width: 0;
      }
      .c-content::-webkit-scrollbar { width: 5px; }
      .c-content::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 99px; }

      .mon-st { font-weight: 800; }
      .monitor.mon-grid { display: grid; grid-template-columns: max-content 1fr; column-gap: 10px; row-gap: 2px; white-space: normal; font-family: "Microsoft JhengHei", "Segoe UI", sans-serif; font-size: 11px; line-height: 1.45; max-height: none !important; overflow: visible !important; }
      .mon-grid .mk { color: #7c8aa3; white-space: nowrap; }
      .mon-grid .mv { color: #e2e8f0; overflow-wrap: anywhere; min-width: 0; }
      .mon-grid .mv.ok { color: #4ade80; font-weight: 800; }
      .mon-grid .mv.bad { color: #f87171; font-weight: 800; }
      .mon-grid .mv.warn { color: #fbbf24; font-weight: 800; }
      .mon-grid .mk.risk, .mon-grid .mv.risk { color: #fca5a5; }
      .mon-grid .sep { grid-column: 1 / -1; border-top: 1px solid rgba(255,255,255,0.07); margin: 2px 0; }
      .mon-st.ok { color: #4ade80; }
      .mon-st.bad { color: #f87171; }
      .mon-st.warn { color: #fbbf24; }
      .monitor {
        background: rgba(26, 29, 38, 0.78);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 8px;
        padding: 6px 9px;
        font-family: "Consolas", "Microsoft JhengHei", monospace;
        font-size: 10.8px; line-height: 1.4;
        color: #cbd5e1; white-space: pre-wrap; margin-bottom: 8px;
      }

      .c-grid-sw { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
      /* 本輪新增的開關排最前面並用三欄：兩欄網格的尾列會被釘底的手動按鈕區壓住，預設狀態就看不到也點不到 */
      .c-grid-sw.sw3 { grid-template-columns: 1fr 1fr 1fr; }
      .c-grid-sw.sw3 .row-item { padding: 6px; }
      .c-grid-sw.one { grid-template-columns: 1fr; }
      .row-item {
        display: flex; align-items: center; justify-content: space-between;
        gap: 6px; padding: 6px 8px;
        background: rgba(25, 28, 36, 0.76);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 8px;
      }
      .row-txt { flex: 1; min-width: 0; }
      .row-title { font-size: 11.5px; font-weight: 700; color: #f1f5f9; }
      .rk { display: inline-block; margin-left: 4px; padding: 0 4px; border-radius: 5px; font-size: 9px; font-weight: 800; line-height: 14px; vertical-align: 1px; cursor: help; }
      .rk-lo { color: #86efac; background: rgba(34,197,94,.16); border: 1px solid rgba(34,197,94,.4); }
      .rk-mid { color: #fbbf24; background: rgba(249,115,22,.16); border: 1px solid rgba(249,115,22,.45); }
      .rk-hi { color: #fca5a5; background: rgba(239,68,68,.18); border: 1px solid rgba(239,68,68,.5); }
      .row-sub { font-size: 9.5px; color: #94a3b8; margin-top: 1px; line-height: 1.25; }
      .al-stack { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .al-btn-col { display: flex; flex-direction: column; gap: 5px; }
      .al-btn-col .c-btn-amber { width: 100%; }

      .sw { position: relative; display: inline-block; width: 32px; height: 18px; flex-shrink: 0; }
      .sw input { opacity: 0; width: 0; height: 0; }
      .slider {
        position: absolute; cursor: pointer; inset: 0; background: #334155;
        border-radius: 999px; transition: 0.16s;
      }
      .slider:before {
        content: ""; position: absolute; height: 14px; width: 14px; left: 2px; bottom: 2px;
        background: #e2e8f0; border-radius: 50%; transition: 0.16s;
      }
      .sw input:checked + .slider { background: #f59e0b; }
      .sw input:checked + .slider:before { transform: translateX(14px); background: #fff; }

      .c-grid-sel { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
      .c-sel-card {
        background: rgba(25, 28, 36, 0.76);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 8px; padding: 5px 7px;
      }
      .c-sel-card.full { grid-column: 1 / -1; }
      .ctrl-lbl { font-size: 10px; color: #fbbf24; font-weight: 700; display: block; margin-bottom: 3px; }
      .ro-sel {
        width: 100%; background: #0e1015; color: #f8fafc;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 5px; padding: 4px 6px; font-size: 11px; outline: none;
      }
      .ro-sel:focus { border-color: #f59e0b; }

      .ro-in { flex: 1; min-width: 0; background: #0e1015; color: #f8fafc; border: 1px solid rgba(255,255,255,0.12); border-radius: 5px; padding: 4px 6px; font-size: 11px; outline: none; }
      .ro-in:focus { border-color: #f59e0b; }
      .c-btn-amber {
        background: #f59e0b; color: #111827; border: none; font-weight: 800;
        padding: 4px 10px; border-radius: 6px; font-size: 11px; cursor: pointer;
      }
      .c-btn-amber:hover { filter: brightness(1.08); }
      /* 1.0.4：本機舊帳密殘留的頁首徽章。面板預設收合（boot 就把 cfg.minimized 釘成 true），
         狀態行在 .body 裡面 ⇒ 收合時看不見，所以提示要有一個住在頁首、收合也看得到的東西。 */
      .al-warn { padding: 1px 5px; border-radius: 999px; background: #7f1d1d; color: #fecaca; border: 1px solid #ef4444; font-size: 9px; font-weight: 800; cursor: default; white-space: nowrap; letter-spacing: 0; flex: 0 0 auto; }
      .al-warn.off { display: none; }

      .ctrl-row {
        display: flex; align-items: center; justify-content: space-between;
        gap: 8px; margin-bottom: 6px; padding: 5px 8px;
        background: rgba(25, 28, 36, 0.76); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px;
      }
      .ctrl-row .ctrl-lbl { margin-bottom: 0; font-size: 11px; color: #cbd5e1; }
      .ctrl-val { font-size: 11px; font-weight: 700; color: #fbbf24; min-width: 34px; text-align: right; }
      .ro-rng { flex: 1; accent-color: #f59e0b; cursor: pointer; }
      .note-txt { font-size: 10.5px; color: #94a3b8; line-height: 1.4; margin: 4px 2px; }
      .warn-txt { font-size: 11px; color: #e3a765; margin: 2px 2px 7px; font-weight: 700; }


      .n-bar { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }

      .sk-hdr-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px; }
      .po-wrap { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
      .po-chip { display: inline-flex; align-items: center; gap: 3px; padding: 2px 5px; border: 1px solid #f97316; border-radius: 999px; background: rgba(249,115,22,.12); font: 700 10.5px/1.4 system-ui; }
      .po-chip b { font-weight: 800; color: #fed7aa; cursor: help; }
      .po-mv { border: none; background: rgba(255,255,255,.12); color: #fed7aa; border-radius: 4px; padding: 0 5px; font: 800 10px system-ui; cursor: pointer; }
      .po-mv:disabled { opacity: .3; cursor: default; }
      .ro-ta { width: 100%; min-height: 46px; margin-top: 3px; resize: vertical; background: rgba(15,17,23,.72); color: #e2e8f0; border: 1px solid rgba(255,255,255,.16); border-radius: 7px; padding: 5px 7px; font: 600 11px/1.5 "Noto Sans TC", system-ui; }
      .chip-list { max-height: 150px; overflow-y: auto; margin-top: 5px; padding: 5px; background: rgba(15,17,23,.55); border: 1px solid rgba(255,255,255,.1); border-radius: 7px; }
      .chip-group { margin: 3px 0; }
      .chip-group-ttl { font-size: 9.5px; color: #fbbf24; font-weight: 700; margin: 3px 2px 2px; }
      .chip-items { display: flex; flex-wrap: wrap; gap: 3px; }
      .chip-item { font: 600 10px "Noto Sans TC", system-ui; padding: 2px 7px; border-radius: 9px; border: 1px solid rgba(255,255,255,.22); background: rgba(255,255,255,.06); color: #cbd5e1; cursor: pointer; }
      .chip-item:hover { background: rgba(255,255,255,.14); }
      .chip-item.sel { background: #f97316; border-color: #f97316; color: #1a1208; }
      .chip-group-ttl small { opacity: .55; font-weight: 600; margin-left: 2px; }
      .chip-note { font: 600 9.5px/1.5 "Noto Sans TC", system-ui; color: #94a3b8; margin: 2px 2px 3px; }
      .chip-note b { color: #fbbf24; }
      .chip-note.bad { color: #fca5a5; }
      .chip-retry { font: 700 9.5px system-ui; color: #fed7aa; background: rgba(249,115,22,.16); border: 1px solid #f97316; border-radius: 6px; padding: 0 6px; cursor: pointer; margin-left: 3px; }
      .ro-skill-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
      .ro-skill-chip {
        padding: 2px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
        background: rgba(245, 158, 11, 0.16); border: 1px solid rgba(245, 158, 11, 0.42); color: #fde68a;
      }
      .ro-sk-search {
        width: 100%; padding: 5px 8px; border-radius: 7px; margin-bottom: 6px;
        background: #0e1015; color: #f8fafc; border: 1px solid rgba(255,255,255,0.12);
        font-size: 11px; outline: none;
      }
      .ro-sk-search:focus { border-color: #f59e0b; }
      .ro-sk-list {
        max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; padding-right: 2px;
      }
      .ro-sk-list::-webkit-scrollbar { width: 4px; }
      .ro-sk-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 4px; }
      .ro-sk-card {
        display: flex; align-items: center; gap: 7px; cursor: pointer;
        padding: 5px 7px; border-radius: 7px;
        background: rgba(25, 28, 36, 0.85); border: 1px solid rgba(255,255,255,0.08);
      }
      .ro-sk-card.learned { border-color: rgba(74, 222, 128, 0.35); }
      .ro-sk-card.top-prio { border-color: rgba(245, 158, 11, 0.6); background: rgba(245, 158, 11, 0.12); }
      .ro-sk-ico {
        width: 24px; height: 24px; border-radius: 6px; background: #0e1015;
        display: flex; align-items: center; justify-content: center; flex-shrink: 0; overflow: hidden;
      }
      .ro-sk-ico img { width: 20px; height: 20px; object-fit: contain; }
      .ro-sk-body { flex: 1; min-width: 0; }
      .ro-sk-title { font-size: 11.5px; font-weight: 700; color: #f8fafc; display: flex; align-items: center; gap: 4px; }
      .prio-badge {
        font-size: 9.5px; padding: 1px 5px; border-radius: 4px;
        background: rgba(245, 158, 11, 0.22); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45);
      }
      .ro-sk-desc { font-size: 10px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ro-sk-acts { display: flex; gap: 3px; flex-shrink: 0; }
      .ro-sk-acts button {
        border: 1px solid rgba(255,255,255,0.14); background: #262a36; color: #e2e8f0;
        border-radius: 5px; padding: 2px 5px; font-size: 10px; font-weight: 700; cursor: pointer;
      }
      .ro-sk-acts button:hover { background: #f59e0b; color: #111827; }
      .ro-sk-ta {
        width: 100%; min-height: 44px; padding: 5px 8px; border-radius: 7px;
        background: #0e1015; color: #f8fafc; border: 1px solid rgba(255,255,255,0.12);
        font-size: 11px; resize: vertical; outline: none;
      }

      .c-toolbar {
        background: rgba(14, 16, 21, 0.9);
        border-top: 1px solid rgba(255,255,255,0.08);
        padding: 6px 12px;
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 11px; color: #94a3b8;
      }
      .tb-group { display: flex; align-items: center; gap: 4px; }
      .zoom-btn {
        border: 1px solid rgba(255,255,255,0.14); background: #222632; color: #e2e8f0;
        border-radius: 5px; padding: 2px 7px; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      .zoom-btn:hover { border-color: #f59e0b; color: #fbbf24; }
      .tb-alpha { width: 78px; accent-color: #f59e0b; cursor: pointer; }
      /* ── 監控列：主幹行常駐＋〔詳細資訊〕收合，固定帶不再分左右欄 ── */
      /* 局內 extras 動輒十來條，全部擠在 line6 會把監控列撐成一整篇文章 ⇒ 主幹只留一定要看到的，
         其餘一行一條進 .monitor-detail，預設收合、展開與否記在 cfg.monitorDetail。 */
      .mon-block { padding: 8px 11px 0; flex-shrink: 0; }
      /* 監控撐到 7～8 行時主幹自己捲，不要把整條固定帶頂高（fitPanel 只夾左右，夾不住高度） */
      .mon-block .monitor { margin-bottom: 5px; max-height: min(30vh, 132px); overflow-y: auto; }
      /* 面板整體不超過視窗：基底用 calc(100vh - 150px) 猜固定帶的高度，帶一撐高就會把面板推出畫面底，
         所以改成 flex 預算——hdr／mon-block 不縮，c-main 把剩下的空間自己吃，內容再請 c-content 捲。 */
      .panel { max-height: calc(100vh - 12px); display: flex; flex-direction: column; }
      .panel .hdr { flex-shrink: 0; }
      .body { flex: 1 1 auto; min-height: 0; }
      .c-main { flex: 1 1 auto; min-height: 0; max-height: none; }
      .mon-bar { display: flex; align-items: center; gap: 7px; margin: 0 2px 6px; min-height: 16px; }
      .mon-toggle {
        padding: 2px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.05); color: #94a3b8;
      }
      .mon-toggle:hover { color: #fbbf24; border-color: rgba(249,115,22,0.55); }
      .mon-hint { font-size: 9.5px; color: #64748b; overflow-wrap: anywhere; }
      .monitor-detail {
        background: rgba(20, 23, 31, 0.72); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px;
        padding: 5px 9px; font-family: "Consolas", "Microsoft JhengHei", monospace; font-size: 10.2px;
        line-height: 1.5; color: #94a3b8; white-space: pre-wrap; overflow-wrap: anywhere;
        max-height: min(24vh, 150px); overflow-y: auto; margin: 0 2px 8px;
      }
      .monitor-detail::-webkit-scrollbar { width: 5px; }
      .n-bar { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }
      .monitor-detail::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 99px; }

      /* ── 標頭覆寫：整齊縮小＋固定靠左 ──────────────────
         需求原話：「把序號版介面上方排列整齊縮小」「不要有左右選項了，直接改成出現就在左邊」。
         繼承自序號版那一輪的覆寫：這條線同樣釘左、標頭縮小，規則不變，只是不再共用對方的樣式檔。
         高度預算：上下 5px + 兩行文字（8px 與 11.5px）≈ 34px，比基底的 8px/13px 版本少約 8px。
         transform-origin 一併改到左上：面板靠左停靠時，原本的 top right 會讓放大往畫面外長。 */
      .panel { transform-origin: top left; }
      .hdr { padding: 5px 9px; }
      .hdr-left { gap: 7px; min-width: 0; }
      .hdr-left > div { min-width: 0; overflow: hidden; }
      .hdr-logo { width: 21px; height: 21px; border-radius: 7px; font-size: 12.5px; }
      .hdr-sub { font-size: 8px; letter-spacing: .3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      /* 0.18.9.40 介面優化：徽章從第一列搬來第二列，所以這列改成 flex——版號可縮、徽章不縮。 */
      .hdr-title { font-size: 11.5px; display: flex; align-items: center; gap: 5px; }
      .hdr-title .hdr-ver { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; flex: 0 1 auto; }
      .hdr-right { gap: 4px; flex: 0 0 auto; }
      .ro-top-btn { padding: 3px 7px; font-size: 10.5px; }
      .ro-top-key { padding: 2px 3px; font-size: 10.5px; line-height: 1.2; max-width: 62px; background: #0b1220; color: #cbd5e1; border: 1px solid #334155; border-radius: 5px; white-space: nowrap; }
      .ro-top-key.risk { border-color: #f97316; color: #fdba74; }
      .min-btn { width: 21px; height: 21px; font-size: 12px; }
      /* 序號卡（〔序號〕分頁內容）：寬度就是整個內容區，輸入框不會被直欄壓扁 */
      .lic-card {
        border: 1px solid rgba(239, 68, 68, 0.5); background: rgba(69, 10, 10, 0.35);
        border-radius: 9px; padding: 7px 9px; margin: 0 2px 8px;
      }
      .lic-card.lic-ok { border-color: rgba(34, 197, 94, 0.45); background: rgba(8, 45, 26, 0.4); }
      .lic-line { display: flex; align-items: flex-start; gap: 6px; font-size: 11.5px; font-weight: 700; color: #fca5a5; line-height: 1.4; }
      .lic-card.lic-ok .lic-line { color: #86efac; }
      .lic-state { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; word-break: break-all; }
      .lic-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 6px; }
      .lic-input {
        flex: 1 1 260px; min-width: 0; padding: 5px 8px; border-radius: 6px; background: #0e1015;
        color: #f8fafc; border: 1px solid rgba(255, 255, 255, 0.14); font-size: 11px;
        font-family: ui-monospace, Consolas, monospace; outline: none;
      }
      .lic-input:focus { border-color: #f97316; }
      .lic-dev {
        font-family: ui-monospace, Consolas, monospace; font-size: 11px; font-weight: 700; color: #fbbf24;
        letter-spacing: .6px; background: rgba(251, 191, 36, 0.1); border: 1px dashed rgba(251, 191, 36, 0.45);
        border-radius: 6px; padding: 2px 6px; user-select: all; cursor: pointer;
      }
      .lic-lbl { font-size: 10px; color: #94a3b8; flex-shrink: 0; }
      .lic-msg { flex: 1 1 100%; font-size: 10.5px; font-weight: 700; color: #fbbf24; overflow-wrap: anywhere; word-break: break-all; }
      .lic-hint { font-size: 10.5px; color: #94a3b8; margin-top: 6px; line-height: 1.45; }
      .lic-chip {
        font-size: 9.5px; font-weight: 700; padding: 1px 6px; border-radius: 999px;
        border: 1px solid rgba(239, 68, 68, 0.55); color: #fca5a5; background: rgba(239, 68, 68, 0.14);
      }
      .lic-chip.ok { border-color: rgba(34, 197, 94, 0.5); color: #86efac; background: rgba(34, 197, 94, 0.14); }
      .hidden { display: none !important; }
    `;
    shadow.appendChild(style);

    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.style.transform = `scale(${(cfg.uiScale || 100) / 100})`;
    panel.style.setProperty('--panel-alpha', ((cfg.uiOpacity ?? 92) / 100).toFixed(2));
    panel.innerHTML = `
      <div class="hdr" id="hdr">
        <div class="hdr-left">
          <div class="hdr-logo">🍊</div>
          <div>
            <div class="hdr-sub">自動輔助 · ${SERVER_LABEL}（序號版） · <span id="build-chip" title="站方程式版本指紋">讀取中…</span></div>
            <div class="hdr-title"><span class="hdr-ver">RO · 功能版本 ${VERSION}</span><span class="lic-chip ${lic.ok && !lic.hold ? 'ok' : 'bad'}" id="lic-chip" title="序號授權狀態">${lic.ok && !lic.hold ? (lic.mode === 'T' ? '🔑 試用中' : '🔑 已授權') : (lic.ok ? '⏸ 時間異常' : '🔒 未授權')}</span><span id="al-warn" class="al-warn${credStored() ? '' : ' off'}" title="這台瀏覽器本機存了登入憑證時會亮：ro_jerrys_cred_v1（0.18.9.40 起，要你自己按「擷取登入頁的帳號密碼」才寫）與 1.5.1 以前舊線的 ro_jerry_autologin_v1。腳本只在本機代填、不會傳出去；按「移除帳號密碼」立即刪除。">${alBadgeText()}</span></div>
          </div>
        </div>
        <div class="hdr-right">
          <button class="ro-top-btn" id="reconnect-btn">重連</button>
          <select class="ro-top-key${hkWhy() ? ' risk' : ''}" id="sel-hotkey" aria-label="啟動／停止快捷鍵" title="${hkTitle()}${hkWhy() ? ' — ' + hkWhy() : ''}">${hkOptionsHtml()}</select>
          <button class="ro-top-btn stop" id="stop-btn">${cfg.enabled ? '停止' : '啟動'} (${hkLabel()})</button>
          <button class="ro-top-btn" id="hide-panel-btn" title="隱藏面板，按 Alt+B 恢復；不會停止輔助">隱藏</button>
          <button class="min-btn" id="min-btn" title="收合／展開面板" aria-label="${cfg.minimized ? '展開面板' : '收合面板'}" aria-expanded="${!cfg.minimized}">${cfg.minimized ? '+' : '−'}</button>
        </div>
      </div>

      <div class="body ${cfg.minimized ? 'hidden' : ''}" id="body">
        <div class="mon-block">
          <div class="monitor mon-grid" id="monitor">初始化中...</div>
          <div class="note-txt" id="site-ver-note" title="站方版號、章節與程式大小：讀取不到時會顯示未讀取">站方自報：讀取中…</div>
        </div>
        <div class="c-main">
          <div class="c-sidebar">
            <button type="button" class="tab-btn ${cfg.activeTab === 'lic' ? 'active' : ''}" data-tab="lic"><span class="tab-ico">🔑</span>序號</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'stat' ? 'active' : ''}" data-tab="stat"><span class="tab-ico">📊</span>狀態</button>            <button type="button" class="tab-btn ${cfg.activeTab === 'adv' ? 'active' : ''}" data-tab="adv"><span class="tab-ico">⚔️</span>冒險</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'skill' ? 'active' : ''}" data-tab="skill"><span class="tab-ico">✨</span>技能</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'deity' ? 'active' : ''}" data-tab="deity"><span class="tab-ico">神</span>神格</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'job' ? 'active' : ''}" data-tab="job"><span class="tab-ico">🎓</span>職業</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'chest' ? 'active' : ''}" data-tab="chest"><span class="tab-ico">🎁</span>寶箱</button>
            <button type="button" class="tab-btn ${cfg.activeTab === 'exp' ? 'active' : ''}" data-tab="exp"><span class="tab-ico">🧪</span>進階</button>
          </div>

          <div class="c-content">
            <!-- TAB 序號：授權卡從「固定帶」搬進分頁，監控列才不會被它擠扁；未啟用時進場會自動停在這一頁 -->
            <div id="tab-lic" class="${cfg.activeTab === 'lic' ? '' : 'hidden'}">
              <div class="lic-card ${lic.ok && !lic.hold ? 'lic-ok' : 'lic-bad'}" id="lic-card">
                <div class="lic-line"><span class="lic-state" id="lic-state">${htmlSafe(licStatusText())}</span></div>
                <div class="lic-row">
                  <input type="text" class="lic-input" id="lic-input" placeholder="貼上序號（ROJERRY. 開頭）" spellcheck="false" autocomplete="off">
                  <button class="ro-top-btn" id="lic-apply" type="button">啟用</button>
                  <button class="ro-top-btn" id="lic-clear" type="button">清除</button>
                </div>
                <div class="lic-row">
                  <span class="lic-lbl">本機帳號</span>
                  <code class="lic-dev" id="lic-acct" title="點一下全選；綁帳號序號要把這組名稱傳給管理員（站方登入名稱，不是視窗標題）">${htmlSafe(acctViewText())}</code>
                  <button class="ro-top-btn" id="lic-acct-copy" type="button">複製</button>
                  <span class="lic-lbl" id="lic-acct-meta">${htmlSafe(acctViewMeta())}</span>
                </div>
                <div class="lic-row">
                  <span class="lic-lbl">本機裝置碼</span>
                  <code class="lic-dev" id="lic-dev" title="點一下全選；只有綁裝置碼的序號需要這組">${lic.dev ? licGroupCode(lic.dev) : '讀取中…'}</code>
                  <button class="ro-top-btn" id="lic-copy" type="button">複製</button>
                  <span class="lic-msg" id="lic-msg"></span>
                </div>
                <div class="lic-hint" id="lic-hint"></div>
              </div>
              <div class="note-txt">序號在本機驗簽：通用、綁裝置碼、綁玩家帳號三種都完全不連外，帳號是直接從站方自己的登入資料讀的。到期或驗不過＝自動功能全停，設定、劇本、角色檔都留著，貼新序號就全部回來。</div>
            </div>
            <!-- TAB 狀態：原固定帶的監控列整塊搬進來（內容不變，只是換成切頁才看） -->
            <div id="tab-stat" class="${cfg.activeTab === 'stat' ? '' : 'hidden'}"></div>
            <!-- TAB 0: 職業（二轉自訂選擇）——控制項預設可見，不用先切任何開關 -->
            <div id="tab-job" class="${cfg.activeTab === 'job' ? '' : 'hidden'}">
              <div class="warn-txt">只顯示<b>目前角色</b>的職業：選一個想要的二轉，劇情結尾的二轉牌面就代按那張；選「不代按」（預設）＝完全不碰。<br>站方規則頁原文：「Job Lv 50、GS 185、打倒斐揚洞穴的 MVP → 進入「普隆德拉城」劇情，結尾選擇二轉。每個一轉有兩個二轉可選（忍者、神槍手沒有二轉）。」<br>腳本只點站方自己渲染出來的二轉卡片，點完由站方寫存檔；「不代按」＝完全不碰，留給你在牌面上自己點。三轉是站方 NPC「百業宗師」的對話清單、不是牌面，這裡不代按。</div>
              <div class="c-grid-sw one">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title" id="job-status">職業：讀取中…</div><div class="row-sub" id="job-gate">Job Lv／GS 讀站方「角色」面板</div></div>
                </div>
              </div>
              <div class="c-grid-sw one" id="job-prefs"></div>
              <div class="n-bar">
                <button class="ro-top-btn" id="job-clear" type="button">清除二轉選擇</button>
                <span class="ctrl-lbl" style="margin:0;" id="job-note">尚未代按過二轉</span>
              </div>
            </div>
            <!-- TAB 1: 自動冒險 -->
            <div id="tab-adv" class="${cfg.activeTab === 'adv' ? '' : 'hidden'}">
              <!-- 0.18.9.40（使用者指示「自動登入移動到最上方」）：自動登入開關＋帳密那一整塊搬到本頁最上面，
                   不用再捲過信箱／角色記憶／保留頭目裝備才看得到；下面兩個顯示設定仍緊接著（面板高度有限，放下面會被釘底按鈕壓在捲動線外） -->
              <div class="c-grid-sw one">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動登入</div><div class="row-sub">自動進遊戲</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoLogin" ${cfg.autoLogin ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item" id="row-autologin-acct">
                  <div class="row-txt al-stack" style="flex:1;">
                    <div class="row-title" title="不想用帳密就選第一列；要腳本代填，先站在站方登入頁把帳號密碼填好或讓瀏覽器帶入，再按「擷取登入頁的帳號密碼」，只存在這台瀏覽器。">自動登入帳密 <small style="color:#94a3b8;font-weight:400;">只存在這台瀏覽器</small></div>
                    <select class="ro-sel" id="al-acct"${cfg.autoLogin ? '' : ' disabled'}></select>
                    <div class="al-btn-col">
                      <button class="c-btn-amber" id="al-grab" type="button" title="讀站方登入頁現在那兩格（#sp-login 的 username／password）存進這台瀏覽器的 ro_jerrys_cred_v1；base64 是混淆不是加密，不會傳出去，面板也不會回顯密碼">擷取登入頁的帳號密碼</button>
                      <button class="c-btn-amber" id="al-wipe" type="button" title="刪除這台瀏覽器存的帳號密碼（ro_jerrys_cred_v1）與 1.5.1 以前的舊記錄（ro_jerry_autologin_v1）。只是這輪不想用 ⇒ 選回第一列「不用帳密：沿用站方已登入狀態」就好，不需要刪">移除帳號密碼</button>
                    </div>
                    <div class="row-sub" id="al-status"></div>
                  </div>
                </div>
              </div>
              <div class="c-grid-sel">
                <div class="c-sel-card full">
                  <span class="ctrl-lbl" title="進場那一瞬間就藏、不再先露一下；人仍可點選開交易／邀團。">🙈 大廳人物</span>
                  <select class="ro-sel" id="sel-lobby-hide">
                    <option value="off" ${cfg.lobbyHide === 'off' ? 'selected' : ''}>還原官方顯示</option>
                    <option value="all" ${cfg.lobbyHide === 'all' ? 'selected' : ''}>隱藏其他玩家與寵物</option>
                  </select>
                </div>
                <div class="c-sel-card full">
                  <div style="display:flex;align-items:center;gap:10px;">
                  <span class="ctrl-lbl" style="flex:1;" title="進場推到底、過場自動重推；你手動拉近只讓路 6 秒。要立刻回最遠：右邊開關關掉再打開。">📷 鏡頭拉到最遠</span>
                    <label class="sw"><input type="checkbox" id="ck-cam-far" ${cfg.camZoom !== 'off' ? 'checked' : ''}><span class="slider"></span></label>
                  </div>
                </div>
              </div>
              <div class="c-grid-sw sw3">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動存倉</div><div class="row-sub">點站方「存入」確認 · 滿頁自動換頁</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoStore" ${cfg.autoStore ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動卡片回收</div><div class="row-sub">回大廳順路走一趟卡片回收員</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoRecycle" ${cfg.autoRecycle ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">信箱全部領取</div><div class="row-sub">站著請郵差開窗 · 先領取、才刪除</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoMail" ${cfg.autoMail ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">信箱一鍵刪除</div><div class="row-sub">只刪附件領完的信 · 預設關</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoMailDel" ${cfg.autoMailDel ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">角色記憶</div><div class="row-sub">多開才需要 · 改一項就記這隻</div></div>
                  <label class="sw"><input type="checkbox" data-k="roleMemory" ${cfg.roleMemory ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>
              <div class="c-grid-sw one">
                <div class="row-item" id="row-lock-boss">
                  <div class="row-txt" style="flex:1;">
                    <div class="row-title">保留頭目裝備 <small style="color:#94a3b8;font-weight:400;">(站方 🔒 保護鎖：販賣與存倉都會跳過這件)</small></div>
                    <div class="row-sub" id="lock-boss-sub" style="margin-top:3px;">只保護本場 Mini／MVP 掉落的傳說裝備</div>
                  </div>
                  <label class="sw"><input type="checkbox" data-k="lockBossGear" ${cfg.lockBossGear ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>
              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動出征</div><div class="row-sub">交談並選關</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoQuest" ${cfg.autoQuest ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動劇情</div><div class="row-sub">推進對話指引</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoStory" ${cfg.autoStory ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動選技</div><div class="row-sub">依設定自動選</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoPick" ${cfg.autoPick ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動拾取</div><div class="row-sub" id="chest-mode-sub">${cfg.chestWishFirst ? '寶箱自訂優先（自選清單命中就選）' : cfg.chestPrioritizeDropRate ? '寶箱優先掉寶' : '寶箱優先每秒傷害'}</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoChestAndDrops" ${cfg.autoChestAndDrops ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動走位</div><div class="row-sub">避險＋安全鐘</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoMove" ${cfg.autoMove ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">戰後換裝</div><div class="row-sub">GS／攻擊上升才換（插卡不計）</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoEquipAfterRun" ${cfg.autoEquipAfterRun ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動移轉卡片</div><div class="row-sub">手動換裝時自動確認；孔位不足時部分卡片會留在舊裝備</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoTransferCards" ${cfg.autoTransferCards ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">未穿戴裝備卡片提示</div><div class="row-sub">只讀背包裡目前選取的那件；已插卡才顯示，沒插卡就留白，不自動拆卡</div><div class="row-sub" id="leftover-card-status"></div></div>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動換卡</div><div class="row-sub">回城比較卡冊 GS；僅換更高分，不比較特殊效果；手把連線時略過；執行時請勿換裝或同步</div><div class="row-sub" id="auto-card-status"></div></div>
                  <label class="sw"><input type="checkbox" data-k="autoCardAfterRun" ${cfg.autoCardAfterRun ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">自動賣物</div><div class="row-sub">回大廳向礦石商人販賣</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoSell" ${cfg.autoSell ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">結束後再出征</div><div class="row-sub">回城循環刷關</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoRestart" ${cfg.autoRestart ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item" style="grid-column: 1 / -1;">
                  <div class="row-txt" style="flex:1;"><div class="row-title">販售等級 <small style="color:#94a3b8;font-weight:400;">(勾選要賣的品質)</small></div>
                    <div id="sell-q-list" style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;">
                      ${['普通', '優良', '稀有', '史詩', '傳說'].map((n, q) => `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:11.5px;font-weight:700;color:${['#e2e8f0', '#4ade80', '#60a5fa', '#c084fc', '#fbbf24'][q]};"><input type="checkbox" data-sq="${q}" ${cfg.sellQualities && cfg.sellQualities[q] ? 'checked' : ''} style="accent-color:#f59e0b;margin:0;">${n}</label>`).join('')}
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;margin-top:5px;font-size:11.5px;font-weight:700;color:#e2e8f0;">
                      <span>階級上限</span>
                      <select class="ro-sel" id="sel-sell-tier" aria-label="販售階級上限" style="margin-top:0;">
                        ${['關閉 (不按階級篩選)', ...Array.from({ length: 10 }, (_, i) => `T${i + 1} 以下`)].map((n, i) => `<option value="${i}">${n}</option>`).join('')}
                      </select>
                    </div>
                    <div class="row-sub">設成 T1–T10 就改走站方「點選→賣出」那條（與站方 assistant 的商店販售上限相同）；讀不到階級與已插卡的裝備保留不賣</div>
                  </div>
                </div>
                <div class="row-item" style="grid-column: 1 / -1;">
                  <div class="row-txt" style="flex:1;"><div class="row-title">局內遊戲速度</div><div class="row-sub">3x／4x 是把站方自己那條倍速通道放大：要站方 2x 開著才生效（腳本會自己按），無限塔／組隊／PVP 站方自己就擋。模擬會跑到實際時間的 3～4 倍，站方上傳的 played／x2 差得出來，屬帳號風險，開不開自己決定</div>
                    <select class="ro-sel" id="sel-game-speed" style="margin-top:3px;">
                      <option value="1">1x (原速)</option>
                      <option value="2">2x (官方上限)</option>
                      <option value="3">3x (本站延伸，高風險)</option>
                      <option value="4">4x (本站延伸，高風險)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="c-grid-sel">
                <div class="c-sel-card">
                  <span class="ctrl-lbl">🌐 大廳連線模式</span>
                  <select class="ro-sel" id="sel-lobby-mode">
                    <option value="server">隨機伺服器 (自動分流)</option>
                    <option value="solo">單機模式 (離線)</option>
                  </select>
                </div>
                <div class="c-sel-card">
                  <span class="ctrl-lbl">🗺️ 地圖策略</span>
                  <select class="ro-sel" id="sel-quest-target">
                    <option value="walk">🔄 從最低關一路往上打，沒達標就回上一關練（新角色預設）</option>
                    <option value="highest">已解鎖最高關</option>
                    <option value="festival">🎪 燈籠節 (節慶主持人)</option>
                    <option value="prontera">1. 普隆德拉原野 (Lv 1–8)</option>
                    <option value="sewer">2. 普隆德拉地下水路 (Lv 9–12)</option>
                    <option value="sunken">3. 沉沒之船 (Lv 13–15)</option>
                    <option value="byalan">4. 柏伊亞嵐島 (Lv 16–20)</option>
                    <option value="payon">5. 斐揚森林 (Lv 21–25)</option>
                    <option value="payon_cave">6. 斐揚洞穴 (Lv 26–30)</option>
                    <option value="prt_castle">7. 普隆德拉王城 (Lv 31–35)</option>
                    <option value="orcs">8. 獸人村 (Lv 31–40)</option>
                    <option value="pyramid">9. 夢羅克金字塔 (Lv 41–50)</option>
                    <option value="maze">10. 迷宮森林 (Lv 51–60)</option>
                    <option value="xmas">11. 聖誕節 [特殊] (Lv 61–65)</option>
                    <option value="louyang">12. 元宵節 [特殊] (Lv 61–70)</option>
                    <option value="c2_gef">二章 1. 吉芬地下迷宮 (Lv 71–76)</option>
                    <option value="c2_clock">二章 2. 時計塔地下 (Lv 77–82)</option>
                    <option value="c2_abyss">二章 3. 深淵之湖 (Lv 83–88)</option>
                    <option value="c2_glast">二章 4. 克雷斯特漢姆修道院 (Lv 89–94)</option>
                    <option value="c2_nif">二章 5. 尼芙菲姆原野 (Lv 95–99)</option>
                    ${CHAPTER_THREE_STAGES.map(({ id, label }, index) => `<option value="${id}">三章 ${index + 1}. ${label} (Lv 95–99)</option>`).join('')}
                  </select>
                </div>
                <div class="c-sel-card">
                  <span class="ctrl-lbl">🔥 難度策略</span>
                  <select class="ro-sel" id="sel-diff-strategy">
                    <option value="max">全項拉滿</option>
                    <option value="current">預設 / 目前</option>
                    <option value="min">最低難度</option>
                  </select>
                </div>
                <div class="c-sel-card full">
                  <span class="ctrl-lbl" title="紅圈＋毒池的躲避反應：圈外餘地與接近懲罰一起縮放，越大越早繞開。">🔥 預警圈靈敏度</span>
                  <select class="ro-sel" id="sel-hazard-sens">
                    <option value="calm" ${cfg.hazardSens === 'calm' ? 'selected' : ''}>遲鈍（${hazardSensNums(0.6)}：少繞路、貼著圈打）</option>
                    <option value="std" ${cfg.hazardSens === 'std' ? 'selected' : ''}>標準（${hazardSensNums(1)}，預設）</option>
                    <option value="keen" ${cfg.hazardSens === 'keen' ? 'selected' : ''}>靈敏（${hazardSensNums(1.5)}：早一步繞開）</option>
                    <option value="max" ${cfg.hazardSens === 'max' ? 'selected' : ''}>最靈敏（${hazardSensNums(2.1)}：繞最遠，寧可少打一下）</option>
                  </select>
                </div>
                <div class="c-sel-card full">
                  <span class="ctrl-lbl">🔁 遠征周目</span>
                  <select class="ro-sel" id="sel-lap-target">
                    <option value="max">自動推進（打乾淨才進下一周目）</option>
                    <option value="1">一周目</option>
                    <option value="2">二周目</option>
                    <option value="3">三周目</option>
                    <option value="4">四周目</option>
                    <option value="5">五周目</option>
                    <option value="6">六周目</option>
                  </select>
                </div>
                <div class="c-sel-card full">
                  <span class="ctrl-lbl" title="♻️ 卡片回收保留張數＝站方「每種保留 __ 張」那一格。上鎖的卡、以及沒勾「包含小王／MVP」的種類，站方自己會跳過；0＝每種清到一張都不留，先想清楚再選">♻️ 卡片回收：每種保留幾張</span>
                  <select class="ro-sel" id="sel-cr-keep">
                    <option value="0">每種保留 0 張（全清）</option>
                    <option value="1">每種保留 1 張（站方預設）</option>
                    <option value="2">每種保留 2 張</option>
                    <option value="3">每種保留 3 張</option>
                    <option value="5">每種保留 5 張</option>
                    <option value="10">每種保留 10 張</option>
                  </select>
                </div>
                <div class="c-sel-card full" id="row-festival-gacha" style="${cfg.questTarget === 'festival' ? '' : 'display:none;'}">
                  <span class="ctrl-lbl">🎪 節慶扭蛋</span>
                  <select class="ro-sel" id="sel-festival-gacha">
                    <option value="any">全部有球自動抽 (含碎片)</option>
                    <option value="0">指定第 1 種扭蛋</option>
                    <option value="1">指定第 2 種扭蛋</option>
                    <option value="2">指定第 3 種扭蛋</option>
                    <option value="none">不抽蛋，直接進燈籠節</option>
                  </select>
                </div>
              </div>

            </div>

            <!-- TAB 1.5: 寶箱 -->
            <div id="tab-chest" class="${cfg.activeTab === 'chest' ? '' : 'hidden'}">
              <div class="c-grid-sel">
                <div class="c-sel-card">
                  <span class="ctrl-lbl">🎁 寶箱偏好</span>
                  <select class="ro-sel" id="sel-chest-mode">
                    <option value="dps" ${!cfg.chestWishFirst && !cfg.chestPrioritizeDropRate ? 'selected' : ''}>優先每秒傷害／職業</option>
                    <option value="drop" ${!cfg.chestWishFirst && cfg.chestPrioritizeDropRate ? 'selected' : ''}>優先掉寶率</option>
                    <option value="custom" ${cfg.chestWishFirst ? 'selected' : ''}>自訂優先（自選清單）</option>
                  </select>
                </div>
              </div>
              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">吸寶箱</div><div class="row-sub">站方磁吸一路追著吸</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoChestMagnet" ${cfg.autoChestMagnet ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>
              <div class="c-grid-sel" data-vis="chestRange">
                <div class="c-sel-card">
                  <span class="ctrl-lbl">🧲 吸寶箱範圍（站方磁吸本來就全圖吸，這裡只決定我們要不要設距離上限）</span>
                  <select class="ro-sel" id="sel-chest-range">
                    <option value="custom" ${cfg.chestMagnetMode !== 'all' ? 'selected' : ''}>自訂距離</option>
                    <option value="all" ${cfg.chestMagnetMode === 'all' ? 'selected' : ''}>全圖</option>
                  </select>
                </div>
              </div>
              <div class="ctrl-row" data-vis="chestDist">
                <span class="ctrl-lbl">吸寶箱距離 <small style="color:#94a3b8;font-weight:400;">選「全圖」時這一欄不生效</small></span>
                <span class="ctrl-val" id="val-chest-dist">${cfg.chestMagnetDist}</span>
                <input type="range" class="ro-rng" id="rng-chest-dist" min="300" max="3000" step="50" value="${cfg.chestMagnetDist}">
              </div>
              <div class="note-txt" data-vis="chestRange">只打站方自己的磁吸旗標 <code>hzPull</code>：站方把箱子拖到腳邊就停手，1.4.3 起只要它又離開可開距離就<strong>自動補按一次</strong>，會一路跟著吸。「吸寶箱範圍」選<strong>全圖</strong>＝連畫面外的箱子也拖（站方門檻不變）。開不開仍由站方判定，三種情況它不會開、監控列會直接講是哪一種：金幣不足、站方「保存寶箱」已開（吸過去是直接入庫）、首領戰利品視窗。腳本不改座標、不寫存檔，會重演的局也照樣能用。</div>

              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">寶箱牌面次數</div><div class="row-sub">寶箱牌面照技能頁的排列與數量動手</div></div>
                  <label class="sw"><input type="checkbox" data-k="chestPerkOps" ${cfg.chestPerkOps ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>
              <div class="ctrl-row" style="display:block;" data-vis="chestWish">
                <span class="ctrl-lbl">🎯 自選清單（排最前面＝首選；偏好選「自訂優先」時命中就選它）</span>
                <textarea class="ro-ta" id="ta-chest-wish" spellcheck="false">${cfg.chestWishList || ''}</textarea>
                <span class="ctrl-lbl">📋 寶箱內容清單（點一下加入／移除，順序＝點擊順序）</span>
                <div class="chip-note" id="chest-chip-note"></div>
                <div class="chip-list" id="chest-chip-list"></div>
              </div>
              <div class="note-txt" data-vis="chestWish">自選清單<b>排最前面的關鍵字＝首選</b>，比對的是中文名、道具 id 與卡片顯示名（不分大小寫、含 +N）；沒命中的卡才是重抽／放逐的對象。<b>自選清單與神格順位皆空＝完全照分數選</b>。要普通開卡直接挑清單裡的東西，「寶箱偏好」要選「自訂優先」；選擇每秒傷害／掉寶率時這份只當重抽、放逐的目標。下面那張表是打開這一頁時從站方<strong>這版自己的遊戲模組</strong>讀出來的寶箱池，不是腳本寫死的表（神祇卡要轉職後該職業才抽得到）。寶箱牌面的次數與「排列／四個數量」沿用技能頁那組（站方兩邊扣同一桶 <code>perksLeft</code>），這裡只決定寶箱牌面要不要動手。</div>
            </div>

                        <!-- TAB 2: 技能配置 -->
            <div id="tab-skill" class="${cfg.activeTab === 'skill' ? '' : 'hidden'}">
              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">依順位選卡</div><div class="row-sub">選牌面最高順位</div></div>
                  <label class="sw"><input type="checkbox" data-k="useSkillPriority" ${cfg.useSkillPriority ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">額外冷卻減免</div><div class="row-sub">普攻看下方「含普攻」</div></div>
                  <label class="sw"><input type="checkbox" data-k="extraCdrEnabled" ${cfg.extraCdrEnabled ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">技能放逐</div><div class="row-sub">無優先技能時放逐</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoBanish" ${cfg.autoBanish ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">牌面專注</div><div class="row-sub">優先技能標成優先出現</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoFocus" ${cfg.autoFocus ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">整組重抽</div><div class="row-sub">無優先技能時重抽（保留專注）</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoRerollDeck" ${cfg.autoRerollDeck ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">單卡重抽</div><div class="row-sub">整組不可抽時重抽最差卡</div></div>
                  <label class="sw"><input type="checkbox" data-k="autoRerollCard" ${cfg.autoRerollCard ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt" style="flex:1;"><div class="row-title">優先技能範圍</div>
                    <select class="ro-sel" id="sel-banish-topn" style="margin-top:3px;">
                      ${[1, 2, 3, 4, 5, 6, 8].map((n) => `<option value="${n}">順位前 ${n} 名</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>
              <div class="ctrl-row" style="display:block;">
                <span class="ctrl-lbl">🔀 牌面動作排列（越前面越先做，點 ◀ ▶ 調整）</span>
                <div class="po-wrap" id="perk-order"></div>
              </div>
              <div class="c-grid-sel">
                <div class="c-sel-card">
                  <span class="ctrl-lbl">專注數量</span>
                  <select class="ro-sel" id="sel-focus-budget">${perkBudgetOptions(cfg.focusBudget, '不另限')}</select>
                </div>
                <div class="c-sel-card">
                  <span class="ctrl-lbl">放逐數量</span>
                  <select class="ro-sel" id="sel-banish-budget">${perkBudgetOptions(cfg.banishBudget, '不另限')}</select>
                </div>
                <div class="c-sel-card">
                  <span class="ctrl-lbl">整組重抽數量</span>
                  <select class="ro-sel" id="sel-reroll-budget">${perkBudgetOptions(cfg.rerollDeckBudget, '不另限')}</select>
                </div>
                <div class="c-sel-card">
                  <span class="ctrl-lbl">單張重抽數量</span>
                  <select class="ro-sel" id="sel-reroll-card-budget">${perkBudgetOptions(cfg.rerollBudget, '不另限')}</select>
                </div>
              </div>
              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">槽滿後放逐</div><div class="row-sub">技能槽滿了才放「已學會技能的升級卡」</div></div>
                  <label class="sw"><input type="checkbox" data-k="banishWhenFull" ${cfg.banishWhenFull ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>
              <div class="note-txt">站方的重抽／專注／放逐是<b>這一局買來的次數</b>，升級牌面與寶箱牌面扣同一份 <code>perksLeft</code>；腳本照上面的排列依序動作，一次牌面最多按一顆（本局已按幾次看監控列「牌面次數」）。<br>· 專注＝那張卡 ×3 權重（<b>比較容易再出現，不是保證</b>），同一張只能點一次、一局最多 2 次。<br>· 放逐＝本局不再出現，<b>已學會技能的升級卡也放得掉、不可逆</b>；技能槽依轉職等階是 4／5／6 格，滿了站方只推升級卡，要繼續換卡就得勾「槽滿後放逐」。<br>· 單張重抽只給「已學會技能的升級卡」，藥水／補血肉那張站方半顆鈕都沒給，一律跳過。<br>· 「升級翻牌上限」管的是<b>翻了幾張升級牌</b>（寶箱不算）：達數後停止按站方的「開啟（B）」並代按站方自己的「保存升級選卡」；這局站方若不保存（故事／無盡／PVP）會在監控列說明。</div>
              <div class="ctrl-row" data-vis="cdr">
                <span class="ctrl-lbl">冷卻減免</span>
                <span class="ctrl-val" id="val-cdr">${cfg.extraCdrPct}%</span>
                <input type="range" class="ro-rng" id="rng-cdr" min="0" max="95" step="5" value="${cfg.extraCdrPct}">
                <span class="ctrl-lbl" id="cdr-basic-lbl" style="font-size:10.5px;color:#94a3b8;margin:0 0 0 6px;">含普攻</span>
                <label class="sw" style="margin-left:4px;" title="同一個減免比例也套在普攻上（一樣只壓站方算好的冷卻計時，不寫站方 stats）"><input type="checkbox" data-k="extraCdrBasic" ${cfg.extraCdrBasic ? 'checked' : ''}><span class="slider"></span></label>
              </div>
              <div class="note-txt" data-vis="cdr">「冷卻減免」是腳本把冷卻的<b>剩餘計時</b>壓短（站方自己算好的那個數字）；勾「含普攻」＝同一個比例也套在普攻上。本線不寫站方 <code>stats</code>。</div>

              <div class="sk-hdr-row">
                <span class="ctrl-lbl" style="margin:0;font-size:11px;">職業與已解鎖技能</span>
                <button class="ro-top-btn" id="reload-skills-btn" style="padding:2px 8px;font-size:10.5px;">重新讀取</button>
              </div>
              <div class="row-title" id="job-summary" style="margin:3px 2px;font-size:11px;color:#fbbf24;">讀取中...</div>
              <div class="ro-skill-chips" id="learned-chips"></div>
              <div class="ro-sk-list" id="sk-list"></div>

              <div style="margin-top:6px;">
                <span class="ctrl-lbl" style="font-size:10.5px;">自訂技能優先順序 (逗號分隔)</span>
                <textarea class="ro-sk-ta" id="ta-custom-skills" placeholder="例如：騎乘攻擊, 箭矢暴雨, 二連矢">${cfg.customSkillNames || ''}</textarea>
              </div>
            </div>

            <div id="tab-deity" class="${cfg.activeTab === 'deity' ? '' : 'hidden'}">
              <div class="row-title">技能神格優先順位</div>
              <div class="note-txt">只有本局攜帶的技能才可能出現對應神格；稀有度與出現機率由站方決定，不會自動取得技能。三轉為靜態候選，尚未實戰驗證。</div>
              <div class="warn-txt">寶箱「自訂優先」才套用；若開啟寶箱牌面次數，專注、重抽、放逐會共用站方次數，放逐不可逆。替換既有神格可能失去精煉。</div>
              <div class="note-txt" id="deity-status"></div>
              <div class="sk-hdr-row"><span class="ctrl-lbl">已選順位（上方優先）</span><span id="deity-count" class="note-txt"></span></div>
              <div id="deity-selected" class="deity-selected"></div>
              <div class="deity-toolbar">
                <button type="button" class="jb-btn" id="deity-current">目前職業</button>
                <button type="button" class="jb-btn" id="deity-all">全部職業</button>
                <input type="search" class="deity-search" id="deity-search" aria-label="搜尋神格技能" placeholder="搜尋技能名稱或 ID">
              </div>
              <div class="note-txt" id="deity-scope"></div>
              <div id="deity-list" class="deity-list"></div>
            </div>

            <!-- TAB 3: 進階功能 -->
            <div id="tab-exp" class="${cfg.activeTab === 'exp' ? '' : 'hidden'}">
              <div class="warn-txt">部分功能還在實驗中，不保證成功<br>風險分級：<i class="rk rk-lo">低</i>只動畫面或讀資料　<i class="rk rk-mid">中</i>代按站方自己的按鈕　<i class="rk rk-hi">高</i>改站方記憶體數值／移動場景實體（預設全關，能少開就少開）</div>
              <div class="c-grid-sw">
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">高效能顯卡</div><div class="row-sub">遊戲畫布一律向瀏覽器要獨立顯卡（雙顯卡筆電有感；改了要重整）</div></div>
                  <label class="sw"><input type="checkbox" data-k="gfxHiPerf" ${cfg.gfxHiPerf ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">風險防護</div><div class="row-sub">重演/組隊/無盡/PVP 自動停用無敵與攻擊倍率</div></div>
                  <label class="sw"><input type="checkbox" data-k="riskGuard" ${cfg.riskGuard ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">隱藏選卡</div><div class="row-sub">不彈卡、0 延遲照評分選（會自動打開下面的「跳過開卡鎖」）。選卡當下仍會短暫凍住是站方自己暫停牌面，不是腳本卡住</div></div>
                  <label class="sw"><input type="checkbox" data-k="hidePick" ${cfg.hidePick ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">站方快速選牌</div><div class="row-sub">隱藏選卡時自動打開站方自己的「快速」：開卡鎖 150ms、收牌 0ms</div></div>
                  <label class="sw"><input type="checkbox" data-k="siteFast" ${cfg.siteFast ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">直選不開牌面</div><div class="row-sub">隱藏選卡時升級／寶箱直接交給站方選，不開牌面、遊戲不暫停（一般單人局；組隊／無盡／劇情走原本流程；這條路不做專注／重抽）</div></div>
                  <label class="sw"><input type="checkbox" data-k="directPick" ${cfg.directPick ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">跳過開卡鎖</div><div class="row-sub">隱藏選卡開著時一律強制打開（0 延遲的來源）；站方不吃會自動退回等鎖</div></div>
                  <label class="sw"><input type="checkbox" data-k="fastLock" ${cfg.fastLock ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">吸物</div><div class="row-sub">擴大掉落拾取</div></div>
                  <label class="sw"><input type="checkbox" data-k="expVacuum" ${cfg.expVacuum ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">一般吸怪</div><div class="row-sub">拉近一般怪物</div></div>
                  <label class="sw"><input type="checkbox" data-k="expMobPull" ${cfg.expMobPull ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">強制吸怪</div><div class="row-sub">集中至同點</div></div>
                  <label class="sw"><input type="checkbox" data-k="expMobCluster" ${cfg.expMobCluster ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item">
                  <div class="row-txt"><div class="row-title">無敵 <span style="color:#f87171;font-size:10px;">(請注意使用風險)</span></div><div class="row-sub">阻擋接觸與技能傷害（要打折而非全擋，用下方〔出征傷害減傷〕）</div></div>
                  <label class="sw"><input type="checkbox" data-k="expGod" ${cfg.expGod ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item" style="grid-column: 1 / -1;">
                  <div class="row-txt">
                    <div class="row-title">出征攻擊倍率 <small style="color:#94a3b8;font-weight:400;">乘在站方算好的傷害數字上，1x~50x</small></div>
                    <div style="display:flex;gap:8px;align-items:center;margin-top:4px;" data-vis="dmgMult">
                      <span class="ctrl-val" id="val-dmg-mult">${cfg.dmgMult || 1}x</span>
                      <input type="range" class="ro-rng" id="rng-dmg-mult" min="1" max="50" step="1" value="${cfg.dmgMult || 1}">
                    </div>
                    <div class="row-sub" id="dmg-mult-sub">關掉＝完全不動傷害；開著＝每一擊都乘倍率（普攻、技能、毒與反傷都算）</div>
                  </div>
                  <label class="sw"><input type="checkbox" data-k="dmgMultEnabled" ${cfg.dmgMultEnabled ? 'checked' : ''}><span class="slider"></span></label>
                </div>
                <div class="row-item" style="grid-column: 1 / -1;" data-vis="dmgRedRow">
                  <div class="row-txt">
                    <div class="row-title">出征傷害減傷 <small style="color:#94a3b8;font-weight:400;">乘在站方算好的受傷數字上，0~75%</small></div>
                    <div style="display:flex;gap:8px;align-items:center;margin-top:4px;" data-vis="dmgRed">
                      <span class="ctrl-val" id="val-dmg-red">${cfg.dmgRed || 0}%</span>
                      <input type="range" class="ro-rng" id="rng-dmg-red" min="0" max="75" step="5" value="${cfg.dmgRed || 0}">
                    </div>
                    <div class="row-sub" id="dmg-red-sub">關掉＝完全不動受傷數字；開著＝每一擊都打折</div>
                  </div>
                  <label class="sw"><input type="checkbox" data-k="dmgRedEnabled" ${cfg.dmgRedEnabled ? 'checked' : ''}><span class="slider"></span></label>
                </div>
              </div>

              <div class="c-grid-sel" data-vis="vacGrid">
                <div class="c-sel-card" data-vis="vacMode">
                  <span class="ctrl-lbl">吸物範圍</span>
                  <select class="ro-sel" id="sel-vac-mode">
                    <option value="custom" ${cfg.vacuumMode === 'custom' ? 'selected' : ''}>自訂距離</option>
                    <option value="all" ${cfg.vacuumMode === 'all' ? 'selected' : ''}>全圖</option>
                  </select>
                </div>
                <div class="c-sel-card" data-vis="mobRange">
                  <span class="ctrl-lbl">吸怪搜尋範圍</span>
                  <select class="ro-sel" id="sel-mob-range">
                    <option value="850" ${cfg.mobRange === '850' ? 'selected' : ''}>附近 (850)</option>
                    <option value="all" ${cfg.mobRange === 'all' ? 'selected' : ''}>全圖</option>
                  </select>
                </div>
              </div>

              <div class="ctrl-row" data-vis="vacDist">
                <span class="ctrl-lbl">撿拾距離</span>
                <span class="ctrl-val" id="val-vac-dist">${cfg.vacuumDist}</span>
                <input type="range" class="ro-rng" id="rng-vac-dist" min="100" max="3000" step="50" value="${cfg.vacuumDist}">
              </div>
              <div class="ctrl-row" data-vis="mobDist">
                <span class="ctrl-lbl">聚怪間距</span>
                <span class="ctrl-val" id="val-mob-dist">${cfg.mobClusterDist}</span>
                <input type="range" class="ro-rng" id="rng-mob-dist" min="10" max="200" step="5" value="${cfg.mobClusterDist}">
              </div>
              <div class="note-txt">「翻牌特效關閉」與「精簡掉落顯示」站方自己就有：前者在牌面列與暫停選單（#fp-bar），後者在設定→遊戲與暫停選單。本版起腳本不再鏡像一份，只照站方現況調整代按節奏。</div>
            </div>

          </div>
        </div>

        <div class="c-toolbar">
          <div class="tb-group">
            <span>縮放</span>
            <button class="zoom-btn" id="zoom-dec">−</button>
            <span id="zoom-val" style="min-width:36px;text-align:center;font-weight:700;color:#f8fafc;">${cfg.uiScale || 100}%</span>
            <button class="zoom-btn" id="zoom-inc">+</button>
            <button class="zoom-btn" id="zoom-rst">重設</button>
          </div>
          <div class="tb-group">
            <span>透明度</span>
            <input type="range" class="tb-alpha" id="rng-opacity" min="35" max="100" step="1" value="${cfg.uiOpacity ?? 92}">
            <span id="opacity-val" style="min-width:34px;text-align:right;font-weight:700;color:#f8fafc;">${cfg.uiOpacity ?? 92}%</span>
          </div>
        </div>
      </div>
    `;
    shadow.appendChild(panel);
    mountEquipmentTabs(shadow);

    uiRefs = {
      host,
      panel,
      body: shadow.getElementById('body'),
      cMain: shadow.querySelector('.c-main'),
      minBtn: shadow.getElementById('min-btn'),
      stopBtn: shadow.getElementById('stop-btn'),
      reconnectBtn: shadow.getElementById('reconnect-btn'),
      monitor: shadow.getElementById('monitor'),
      monDetail: shadow.getElementById('monitor-detail'),
      monToggle: shadow.getElementById('mon-toggle'),
      monHint: shadow.getElementById('mon-hint'),
      jobSummary: shadow.getElementById('job-summary'),
      learnedChips: shadow.getElementById('learned-chips'),
      skillListWrap: shadow.getElementById('sk-list'),
      chestModeSub: shadow.getElementById('chest-mode-sub'),
      lockBossSub: shadow.getElementById('lock-boss-sub'),
      alStatus: shadow.getElementById('al-status'),
      alAcctSel: shadow.getElementById('al-acct'),
      alWarn: shadow.getElementById('al-warn'),
      alWipeBtn: shadow.getElementById('al-wipe'),
      alGrabBtn: shadow.getElementById('al-grab'),
      buildChip: shadow.getElementById('build-chip'),
      siteVerNote: shadow.getElementById('site-ver-note'),   // 站方自報那行（面板建好先印「讀取中…」，之後跟著指紋一起刷）
    };
    bindEquipmentUI(shadow);
    watchBuildFingerprint();

    shadow.getElementById('sel-quest-target').value = cfg.questTarget || 'highest';
    shadow.getElementById('sel-festival-gacha').value = cfg.festivalGachaBall || 'any';
    shadow.getElementById('sel-game-speed').value = String(clampSpdBoost(cfg.spdBoost));   // 下拉只認 spdBoost（先收斂，存檔被改壞也不會選到空白項）
    shadow.getElementById('sel-lap-target').value = String(cfg.lapTarget || 'max');
    shadow.getElementById('sel-cr-keep').value = String(cfg.recycleKeep);
    shadow.getElementById('sel-banish-topn').value = String(cfg.banishTopN || 4);
    refreshAcctOptions(shadow.getElementById('al-acct'));
    applyRiskBadges(shadow);
    shadow.getElementById('sel-diff-strategy').value = cfg.diffStrategy || 'current';
    shadow.getElementById('sel-hazard-sens').value = cfg.hazardSens || 'std';
    shadow.getElementById('sel-lobby-mode').value = cfg.lobbyMode || 'server';
    shadow.getElementById('sel-sell-tier').value = String(Math.max(0, Math.min(10, Math.round(Number(cfg.sellTierMax) || 0))));   // 存檔被改壞也只會回到關閉

    { const mb = shadow.querySelector('.mon-block'); const st = shadow.getElementById('tab-stat'); if (mb && st) st.appendChild(mb); }   // 〔狀態〕分頁：監控列整塊搬進來（V0.17.0.6）
    // Tab switching
    const tabBtns = shadow.querySelectorAll('.tab-btn[data-tab]');
    const tabPanes = {
      lic: shadow.getElementById('tab-lic'),
      adv: shadow.getElementById('tab-adv'),
      job: shadow.getElementById('tab-job'),
      skill: shadow.getElementById('tab-skill'),
      deity: shadow.getElementById('tab-deity'),
      chest: shadow.getElementById('tab-chest'),
      exp: shadow.getElementById('tab-exp'),
      stat: shadow.getElementById('tab-stat'),
      equip: shadow.getElementById('tab-equip'),
      risk: shadow.getElementById('tab-risk'),
    };
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.tab;
        cfg.activeTab = t;
        saveCfg();
        tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === t));
        Object.entries(tabPanes).forEach(([k, el]) => el.classList.toggle('hidden', k !== t));
        fitPanel();
        if (t === 'skill') {
          loadGameModuleData().then(() => renderSkillConfigList());
        }
        if (t === 'deity') {
          renderDeityTab();
          loadGameModuleData().then(() => renderDeityTab());
        }
      });
    });

    shadow.getElementById('deity-current').addEventListener('click', () => { deityViewAll = false; renderDeityTab(); });
    shadow.getElementById('deity-all').addEventListener('click', () => { deityViewAll = true; renderDeityTab(); });
    const deityInput = shadow.getElementById('deity-search');
    deityInput.value = deitySearch;
    deityInput.addEventListener('input', () => { deitySearch = deityInput.value; renderDeityTab(); });
    shadow.getElementById('tab-deity').addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-deity-action]');
      if (btn) changeDeityPriority(btn.dataset.id, btn.dataset.deityAction);
    });
    renderDeityTab();

    // ── 序號授權列：填控件＋綁事件。狀態變動由 licRefreshUi() 直接改文字，不重建面板 ──
    licUi = {
      root: shadow,   // 給 licTabNudge() 用：分頁切換要在授權狀態變動時自己動手
      card: shadow.getElementById('lic-card'),
      state: shadow.getElementById('lic-state'),
      input: shadow.getElementById('lic-input'),
      dev: shadow.getElementById('lic-dev'),
      acct: shadow.getElementById('lic-acct'),
      acctMeta: shadow.getElementById('lic-acct-meta'),
      chip: shadow.getElementById('lic-chip'),
      hint: shadow.getElementById('lic-hint'),
      msg: shadow.getElementById('lic-msg'),
    };
    if (licUi.input) licUi.input.value = lic.serial || '';
    const licSay = (txt) => { if (licUi.msg) licUi.msg.textContent = txt; };
    const licRunApply = () => {
      licSay('驗證中…');
      licSubmit(licUi.input ? licUi.input.value : '').then((res) => {
        if (res.stale) return;
        licSay(res.ok ? '已啟用 ✓' : (lic.ok ? '未套用' : '✕ 見上方原因'));
        updateMonitorUI();
        fitPanel();
      });
    };
    const licApplyBtn = shadow.getElementById('lic-apply');
    if (licApplyBtn) licApplyBtn.addEventListener('click', licRunApply);
    if (licUi.input) licUi.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); licRunApply(); }
    });
    const licClearBtn = shadow.getElementById('lic-clear');
    if (licClearBtn) licClearBtn.addEventListener('click', () => {
      licClear();
      if (licUi.input) licUi.input.value = '';
      licSay('已清除');
      licRefreshUi();
      updateMonitorUI();
    });
    // 帳號／裝置碼都要能被整段選走（瀏覽器不給 clipboard 權時，至少能 Ctrl+C）
    const licPick = (el) => {
      if (!el) return;
      const r = document.createRange();
      r.selectNodeContents(el);
      const sel = window.getSelection();
      if (sel) { sel.removeAllRanges(); sel.addRange(r); }
    };
    const licCopy = async (txt, el) => {
      try {
        await navigator.clipboard.writeText(txt);
        licSay('已複製 ' + txt);
      } catch (_) {
        licPick(el);
        licSay('瀏覽器不給直接複製：已選取，按 Ctrl+C');
      }
      setTimeout(() => licSay(''), 3000);
    };
    const licCopyBtn = shadow.getElementById('lic-copy');
    if (licCopyBtn) licCopyBtn.addEventListener('click', async () => {
      const dev = lic.dev || await licDeviceCode();
      lic.dev = dev;
      licRefreshUi();
      licCopy(licGroupCode(dev), licUi.dev);
    });
    if (licUi.dev) {
      licUi.dev.addEventListener('click', () => { licPick(licUi.dev); licSay('已選取，按 Ctrl+C'); });
      if (!lic.dev) licDeviceCode().then((d) => { lic.dev = d; licRefreshUi(); });
    }
    // 本機帳號：綁玩家帳號的序號靠這組名稱（站方自己記錄的登入名稱，腳本不讀 token、也不連外）
    const licAcctCopyBtn = shadow.getElementById('lic-acct-copy');
    if (licAcctCopyBtn) licAcctCopyBtn.addEventListener('click', () => {
      const name = licAcctView().name;
      if (!name) { licSay('還沒讀到帳號：請先登入站方帳號'); setTimeout(() => licSay(''), 3000); return; }
      licCopy(name, licUi.acct);
    });
    if (licUi.acct) licUi.acct.addEventListener('click', () => { licPick(licUi.acct); licSay('已選取，按 Ctrl+C'); });
    licRefreshUi();

    // 監控列的「展開詳細資訊」：只記一個布林進 cfg，內容由 paintMonitorDetail() 跟著監控一起刷
    const monToggle = shadow.getElementById('mon-toggle');
    if (monToggle) monToggle.addEventListener('click', () => {
      cfg.monitorDetail = !cfg.monitorDetail;
      saveCfg();
      paintMonitorDetail();
      fitPanel();
    });
    // 固定帶一變高（監控列從「初始化中」變成六行、或面板從收合展開）就得重算 fitPanel 的預算：
    // 這條不能掛在監控重繪上，因為面板收合時元素高度是 0，展開那一下根本沒有重繪時機。
    const monBlock = shadow.querySelector('.mon-block');
    if (monBlock && typeof ResizeObserver === 'function') {
      try { new ResizeObserver(() => fitPanel()).observe(monBlock); } catch (_) {}
    };
    // Checkbox toggles
    shadow.querySelectorAll('input[type="checkbox"][data-k]').forEach(cb => {
      cb.addEventListener('change', () => {
        cfg[cb.dataset.k] = cb.checked;
        // V0.17.0.8：勾「隱藏選卡」當下同步把「跳過開卡鎖」帶上（那顆 checkbox 也一起亮），0 延遲才真的成立
        if (cb.dataset.k === 'hidePick' && cfg.hidePick && !cfg.fastLock) { cfg.fastLock = true; const fk = shadow.querySelector('input[data-k=fastLock]'); if (fk) fk.checked = true; }
        if (cb.dataset.k === 'expGod' && cfg.expGod) { cfg.dmgRedEnabled = false; const dr = shadow.querySelector('input[data-k="dmgRedEnabled"]'); if (dr) dr.checked = false; }   // 都開無敵了：出征傷害減傷同時關掉＋收起來
        if (cb.dataset.k === 'autoLogin') {
          // 這列永遠顯示（截圖驗收要看得到），關閉時只把下拉停用，「移除帳號密碼」照常可用
          const sel = shadow.getElementById('al-acct');
          if (sel) sel.disabled = !cfg.autoLogin;
          updateAlStatusLine();
          state.loginFailed = false;
          state.loginTriedAt = 0;
          state.alFilledAt = 0;   // 關掉自動登入就當場作廢「帳號已填」進度，避免關了還沿著舊進度登入
        }
        if (cb.dataset.k === 'autoCardAfterRun') { if (cfg.autoCardAfterRun) { ROBot.autoCardDoneForRun = false; ROBot.cardStatus = ''; } else ROBot.cardStatus = '自動換卡：已關閉'; }
        if (cb.dataset.k === 'roleMemory') {
          // 開啟時以「目前面板狀態」當成該角色的基準存檔，避免使用者手一滑就被舊快照蓋掉；
          // 關閉時清旗標，下一輪再開啟才不會沿用半路的角色名。
          if (!cfg.roleMemory) {
              // 關閉記憶就把這隻角色的快照一起清掉（快照存的是整份 cfg）
              if (ROBot.roleKey && roleCfgs[ROBot.roleKey]) { delete roleCfgs[ROBot.roleKey]; saveRoles(); }
              ROBot.roleName = '';
              ROBot.roleKey = '';
          }
          else {
            const nm = currentRoleName();
            if (nm) {
              ROBot.roleName = nm;
              ROBot.roleKey = roleKeyOf(nm);
              try { roleCfgs[ROBot.roleKey] = JSON.parse(JSON.stringify(cfg)); } catch (_) {}
              saveRoles();
              markRoleSeen();   // 開記憶的同時把「最近玩誰」也補上，自動登入才不會等到下一輪才認得
            }
          }
        }
        saveCfg();
        updateMonitorUI();
        paintDmgMult();
        syncAdjustVisibility();
      });
    });
    syncAdjustVisibility();   // 面板剛建好：依目前設定把關著的功能的調整條先收起來

    // Stop / Start button
    uiRefs.stopBtn.addEventListener('click', () => {
      cancelEquipmentWork();
      if (!cfg.enabled && !licAllowed()) { licRefreshUi(); return; }
      cfg.enabled = !cfg.enabled;
      if (!cfg.enabled) { tradeStopEpoch++; resetWalkCheck(); }
      if (!cfg.enabled && ROBot.scene) ROBot.scene.movePath = null;
      saveCfg();
      updateMonitorUI();
      if (cfg.activeTab === 'deity') renderDeityTab();
    });

    // Reconnect button
    uiRefs.reconnectBtn.addEventListener('click', async () => {
      cancelEquipmentWork();
      if (ROBot.scene) wrapScene(ROBot.scene);
      await loadGameModuleData();
      renderSkillConfigList();
      ROBot.equipStatus = '已重新同步場景與職業技能清單';
      updateMonitorUI();
    });

    uiRefs.minBtn.addEventListener('click', () => {
      cfg.minimized = !cfg.minimized;
      saveCfg();
      uiRefs.body.classList.toggle('hidden', cfg.minimized);
      uiRefs.minBtn.textContent = cfg.minimized ? '+' : '−';
      uiRefs.minBtn.setAttribute('aria-expanded', String(!cfg.minimized));
      uiRefs.minBtn.setAttribute('aria-label', cfg.minimized ? '展開面板' : '收合面板');
      requestAnimationFrame(fitPanel);
    });
    shadow.getElementById('hide-panel-btn').addEventListener('click', () => { host.style.display = 'none'; });

    // Selectors in Tab 1
    shadow.getElementById('sel-chest-mode').addEventListener('change', (e) => {
      const v = e.target.value;
      cfg.chestWishFirst = v === 'custom';
      if (v !== 'custom') cfg.chestPrioritizeDropRate = v === 'drop';   // 切回分數檔才改這條軸；自訂優先不動它
      if (uiRefs.chestModeSub) {
        uiRefs.chestModeSub.textContent = cfg.chestWishFirst
          ? '寶箱自訂優先（自選清單命中就選）'
          : cfg.chestPrioritizeDropRate
            ? '寶箱優先掉寶率；掉落直接取得'
            : '寶箱優先每秒傷害 / 職業最佳；掉落直接取得';
      }
      saveCfg();
      syncAdjustVisibility();
    });
    shadow.getElementById('sel-quest-target').addEventListener('change', (e) => {
      cfg.questTarget = e.target.value;
      resetWalkCheck();
      const feRow = shadow.getElementById('row-festival-gacha');
      if (feRow) feRow.style.display = cfg.questTarget === 'festival' ? '' : 'none';
      saveCfg();
    });
    shadow.getElementById('sel-festival-gacha').addEventListener('change', (e) => {
      cfg.festivalGachaBall = e.target.value;
      saveCfg();
    });
    shadow.getElementById('sel-game-speed').addEventListener('change', (e) => {
      cfg.spdBoost = clampSpdBoost(e.target.value);   // 倍率唯一來源
      cfg.auto2xSpeed = cfg.spdBoost >= 2;   // 鏡子：#spd-btn 那條代按仍看舊鍵
      saveCfg();
    });
    { const hk = shadow.getElementById('sel-hotkey'); if (hk) hk.addEventListener('change', (e) => {
      { const v = e.target.value;                        // 下拉只剩 F2／F4，且清單外的值一律擋掉；正常操作不會走到這兩條分支
        if (HK_BLOCK[v]) { hkKnock = v + ' 這顆不能選：' + HK_BLOCK[v] + ' ⇒ 仍用 ' + hkLabel(); }
        else if (HOTKEYS.indexOf(v) < 0) { hkKnock = v + ' 已不在可選清單（只有 ' + HOTKEYS.join('／') + '）⇒ 仍用 ' + hkLabel(); }
        else { cfg.hotkey = v; hkKnock = ''; } }
      saveCfg();
      hk.classList.toggle('risk', !!hkWhy());
      hk.title = hkTitle();
      if (uiRefs.stopBtn) uiRefs.stopBtn.textContent = cfg.enabled ? ('停止 (' + hkLabel() + ')') : ('啟動 (' + hkLabel() + ')');
      updateMonitorUI();   // 狀態行那句「按 F<目前鍵> 重新啟動」跟著換，不用重新整理頁面
    }); }
    shadow.getElementById('sel-lap-target').addEventListener('change', (e) => {
      cfg.lapTarget = e.target.value || 'max';
      resetWalkCheck();
      saveCfg();
    });
    shadow.getElementById('sel-cr-keep').addEventListener('change', (e) => {
      cfg.recycleKeep = Math.min(10, Math.max(0, Math.floor(Number(e.target.value) || 0)));
      saveCfg();
    });
    shadow.getElementById('sel-banish-topn').addEventListener('change', (e) => {
      cfg.banishTopN = Math.max(1, Math.min(12, Number(e.target.value) || 4));
      saveCfg();
    });
    // 舊線牌面動作排列：chips 用 JS 畫（排列要跟著 cfg 變），點 ◀ ▶ 就地換順序並重畫
    renderPerkOrder(shadow);
    const perkOrderBox = shadow.getElementById('perk-order');
    if (perkOrderBox) perkOrderBox.addEventListener('click', (e) => {
      const btn = e.target.closest && e.target.closest('button.po-mv');
      if (!btn) return;
      const list = normPerkOrder(cfg.perkOrder);
      const i = list.indexOf(btn.dataset.act);
      const j = btn.dataset.dir === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= list.length) return;
      list.splice(j, 0, list.splice(i, 1)[0]);
      cfg.perkOrder = list;
      saveCfg();
      renderPerkOrder(shadow);
      updateMonitorUI();
    });
    [['sel-focus-budget', 'focusBudget'], ['sel-banish-budget', 'banishBudget'], ['sel-reroll-budget', 'rerollDeckBudget'], ['sel-reroll-card-budget', 'rerollBudget']].forEach((pair) => {
      const el = shadow.getElementById(pair[0]);
      if (!el) return;
      el.addEventListener('change', () => {
        const n = Math.round(Number(el.value) || 0);
        cfg[pair[1]] = Math.max(0, Math.min(20, isFinite(n) ? n : 0));
        saveCfg();
        updateMonitorUI();
      });
    });
    // 舊線升級翻牌上限：改回「不設限」就把我們代按的站方開關還原（只還原自己按的那一次）
    const pickLimitSel = shadow.getElementById('sel-pick-limit');
    if (pickLimitSel) pickLimitSel.addEventListener('change', () => {
      const n = Math.round(Number(pickLimitSel.value) || 0);
      cfg.pickLimit = isFinite(n) ? Math.max(0, Math.min(99, n)) : 0;
      if (!cfg.pickLimit) releasePickLimitArm();
      saveCfg();
      updateMonitorUI();
    });
    // 出征攻擊倍率（本線的出征傷害減傷同一套規矩）：滑桿永遠顯示，關掉開關只是不生效，不會把整列藏起來
    const rngDmgMult = shadow.getElementById('rng-dmg-mult');
    const valDmgMult = shadow.getElementById('val-dmg-mult');
    const dmgMultSub = shadow.getElementById('dmg-mult-sub');
    const paintDmgMult = () => {
      if (!rngDmgMult || !valDmgMult) return;
      const v = Math.max(1, Math.min(50, Math.round(Number(cfg.dmgMult) || 1)));
      valDmgMult.textContent = v + 'x';
      rngDmgMult.value = String(v);
      if (!dmgMultSub) return;
      dmgMultSub.textContent = !cfg.dmgMultEnabled
        ? '關掉＝完全不動傷害；開著＝每一擊都乘倍率（普攻、技能、毒與反傷都算）'
        : (ROBot.riskStatus
          ? `注意：這一局是${ROBot.riskStatus}，風險防護攔著，腳本不會乘傷害`
          : `目前每一擊 ×${v}（只改這次結算的數字，站方的暴擊與防禦照樣再算一次）`);
    };
    if (rngDmgMult) rngDmgMult.addEventListener('input', () => {
      cfg.dmgMult = Math.max(1, Math.min(50, Math.floor(Number(rngDmgMult.value) || 1)));
      saveCfg();
      paintDmgMult();
    });
    paintDmgMult();
    // 舊線出征傷害減傷：與倍率同一套規矩（滑桿永遠顯示，開關只決定生不生效）
    const rngDmgRed = shadow.getElementById('rng-dmg-red');
    const valDmgRed = shadow.getElementById('val-dmg-red');
    const dmgRedSub = shadow.getElementById('dmg-red-sub');
    const paintDmgRed = () => {
      if (!rngDmgRed || !valDmgRed) return;
      const v = Math.max(0, Math.min(75, Math.round(Number(cfg.dmgRed) || 0)));
      valDmgRed.textContent = v + '%';
      rngDmgRed.value = String(v);
      if (!dmgRedSub) return;
      dmgRedSub.textContent = !cfg.dmgRedEnabled
        ? '關掉＝完全不動受傷數字；開著＝每一擊都打折（接觸、技能、毒都算）'
        : (ROBot.riskStatus
          ? `注意：這一局是${ROBot.riskStatus}，風險防護攔著，腳本不會減傷`
          : `目前每一擊 ×${((100 - v) / 100).toFixed(2)}（進站方結算前先打折，護甲與站方減傷照樣在其後再算）`);
    };
    if (rngDmgRed) rngDmgRed.addEventListener('input', () => {
      cfg.dmgRed = Math.max(0, Math.min(75, Math.floor(Number(rngDmgRed.value) || 0)));
      saveCfg();
      paintDmgRed();
    });
    paintDmgRed();
    const chestWishEl = shadow.getElementById('ta-chest-wish');
    if (chestWishEl) chestWishEl.addEventListener('change', () => {
      cfg.chestWishList = String(chestWishEl.value || '').slice(0, 400);
      sanitizeCfg();
      chestWishEl.value = cfg.chestWishList;
      saveCfg();
      paintChestChips();
    });
    // 舊線寶箱內容清單：點標籤＝把道具 id 加進／移出 chestWishList，順序＝點擊順序（第一個＝首選）
    function chestWishParts() {
      return String(cfg.chestWishList || '').split(/[,，、\n]/).map((x) => x.trim()).filter(Boolean);
    }
    // 寶箱內容清單：資料來自 chestPool（站方這版的池表），中文別名（CHEST_ALIAS）就是顯示與寫進清單的內容，
    //   查不到別名的 id 才直接用 id（比對端兩種都吃得）。站方 name 會進 innerHTML，所以一律過 chipSafe。
    function chipSafe(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function paintChestChips() {
      const box = shadow.getElementById('chest-chip-list');
      const note = shadow.getElementById('chest-chip-note');
      if (note) {
        const n = chestPool.rows.length;
        note.innerHTML = n
          ? '從站方這版的遊戲模組讀到 <b>' + n + '</b> 筆。顯示的就是會寫進清單的字，點第一個就是首選。' + (chestPool.busy ? ' <i>重新讀取中…</i>' : '') + (chestPool.note ? ' ' + chipSafe(chestPool.note) : '')
          : chipSafe(chestPool.note || '還在讀站方的池表…') + ' <button type="button" class="chip-retry">重試</button>';
        note.classList.toggle('bad', !chestPool.busy && !!chestPool.note);
      }
      if (!box) return;
      const wish = chestWishParts();
      const rows = chestPool.rows;
      if (!rows.length) { box.innerHTML = ''; return; }
      const bySlot = {};
      for (const r of rows) (bySlot[r.slot] = bySlot[r.slot] || []).push(r);
      let html = '';
      for (const [slot, label] of CHEST_SLOTS) {
        const list = bySlot[slot];
        if (!list || !list.length) continue;
        html += '<div class="chip-group"><div class="chip-group-ttl">' + label + ' <small>' + list.length + '</small></div><div class="chip-items">';
        for (const r of list) {
          html += '<span class="chip-item' + (wish.includes(chestChipLabel(r)) || wish.includes(r.id) ? ' sel' : '') + '" data-id="' + chipSafe(r.id) + '" title="' + chipSafe(r.id + '｜' + (r.name || '')) + '">'
            + chipSafe(chestChipLabel(r)) + '</span>';
        }
        html += '</div></div>';
      }
      box.innerHTML = html;
    }
    paintChestChipsHook = paintChestChips;
    const chipBox = shadow.getElementById('chest-chip-list');
    if (chipBox) chipBox.addEventListener('click', (e) => {
      const el = e.target.closest && e.target.closest('.chip-item');
      if (!el || !el.dataset.id) return;
      const parts = chestWishParts();
      const row = chestPool.rows.find((x) => x && x.id === el.dataset.id) || { id: el.dataset.id };
      const label = chestChipLabel(row);
      // 舊清單（舊線以前那版存進去看的是站方 id）也要點得掉 ⇒ 中文名與 id 任一個對上就移除，不會拔不掉
      const at = parts.findIndex((x) => x === label || x === el.dataset.id);
      if (at >= 0) parts.splice(at, 1); else parts.push(label);
      cfg.chestWishList = parts.join(', ').slice(0, 400);
      sanitizeCfg();
      if (chestWishEl) chestWishEl.value = cfg.chestWishList;
      saveCfg();
      paintChestChips();
    });
    const retryBtn = shadow.querySelector('.chip-retry');
    if (retryBtn) retryBtn.addEventListener('click', () => loadChestPool(true));
    paintChestChips();
    loadChestPool(false);
    shadow.getElementById('al-acct').addEventListener('change', (e) => {
      cfg.alAcct = String(e.target.value || '');
      saveCfg();
      state.loginFailed = false;
      state.loginTriedAt = 0;
      ROBot.loginStatus = '';
      updateAlStatusLine();
    });
    // 0.18.9.40（使用者裁示「幫我設計一個比在面板再打一次帳密更優的做法」）：
    //   面板不再自己收帳號／密碼，改成「把站方登入頁現況擷取到本機」——同一份內容只打一次，面板也少兩格會留明文的輸入框。
    //   讀的是站方自己那兩格（#sp-login 的 input[name=username]／[name=password]，跟代填那條路同一對選擇器），
    //   瀏覽器自動帶入的密碼也算；站方登入頁不在畫面上就講實話、不假裝存好了。
    shadow.getElementById('al-grab').addEventListener('click', () => {
      const form = document.getElementById('sp-login');
      if (!form || !isVis(form)) { setAlNote('站方的登入頁現在不在畫面上 ⇒ 先重整到登入頁（或讓「自動登入」把畫面切到站方「進入」那一頁），再按這顆擷取', 14000); return; }
      const iu = form.querySelector('input[name="username"]');
      const ip = form.querySelector('input[name="password"]');
      if (!iu || !ip) { setAlNote('找不到站方自己的帳號／密碼欄（這一版站方沒建）⇒ 沒擷取', 12000); return; }
      const u = String(iu.value || '').trim();
      const p = String(ip.value || '');
      if (!u) { setAlNote('站方的帳號欄是空的 ⇒ 沒擷取（先把帳號填好，或讓瀏覽器帶入再按）', 12000); return; }
      if (!SITE_USER_RE.test(u)) { setAlNote('帳號格式不對：站方只收 3–16 個字母／數字／_', 10000); return; }
      if (!p) { setAlNote('密碼欄是空的 ⇒ 沒擷取（只想用站方已登入的狀態，就選回第一列，不需要存帳密）', 14000); return; }
      if (!saveLocalCred(u, p)) { setAlNote('存不進 localStorage（瀏覽器擋住寫入或無痕模式）', 10000); return; }
      cfg.alAcct = 'local';
      saveCfg();
      state.loginFailed = false;
      state.loginTriedAt = 0;
      state.alFilledAt = 0;
      refreshAcctOptions(uiRefs.alAcctSel);
      setAlNote(p.length < 8
        ? `已擷取帳號 ${u}＋密碼 ${p.length} 字到本機（站方註冊規則比較長，照你填的內容存）`
        : `已擷取帳號 ${u}＋密碼 ${p.length} 字到本機（只在本機代填，不傳出去）`, 12000);
      updateAlStatusLine();
    });
    shadow.getElementById('al-wipe').addEventListener('click', () => {
      const hadLocal = !!localCred();
      const had = !!legacyAutoLoginCred();
      clearLocalCred();
      clearAutoLoginCred();
      if (cfg.alAcct === 'legacy' || cfg.alAcct === 'local') cfg.alAcct = '';
      saveCfg();
      state.loginFailed = false;
      state.loginTriedAt = 0;
      state.alFilledAt = 0;
      refreshAcctOptions(shadow.getElementById('al-acct'));
      const btn = shadow.getElementById('al-wipe');
      if (btn) btn.disabled = true;
      setAlNote(hadLocal || had ? '已刪掉本機存的帳密（ro_jerrys_cred_v1／ro_jerry_autologin_v1）' : '本機沒有儲存帳密');
      updateAlStatusLine();
    });
    shadow.getElementById('sel-diff-strategy').addEventListener('change', (e) => {
      cfg.diffStrategy = e.target.value;
      saveCfg();
    });
    shadow.getElementById('sel-hazard-sens').addEventListener('change', (e) => {
      cfg.hazardSens = String(e.target.value || 'std');
      saveCfg();
      updateMonitorUI();
    });

    // 選角畫面點角色 → 立刻套用／寫入該角色的記憶（不用等 1 秒輪詢；記憶關閉時這段不做事）
    try {
      document.addEventListener('click', (ev) => {
        const el = ev && ev.target;
        if (!el || !el.closest || !el.closest('#charselect .slot')) return;
        if (!cfg.roleMemory) return;
        const nm = currentRoleName();
        if (!nm || nm === ROBot.roleName) return;
        tickRoleMemory();
        renderSkillConfigList();
        updateMonitorUI();
      }, true);
    } catch (_) {}
    shadow.getElementById('sel-lobby-mode').addEventListener('change', (e) => {
      cfg.lobbyMode = e.target.value === 'solo' ? 'solo' : 'server';
      saveCfg();
      applyLobbyModeLive(cfg.lobbyMode);
    });
    shadow.querySelectorAll('#sell-q-list input[data-sq]').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (!Array.isArray(cfg.sellQualities) || cfg.sellQualities.length !== 5) cfg.sellQualities = [true, true, false, false, false];
        cfg.sellQualities[Number(cb.dataset.sq)] = cb.checked;
        saveCfg();
      });
    });
    shadow.getElementById('sel-sell-tier').addEventListener('change', (e) => {
      const v = Math.round(Number(e.target.value));
      cfg.sellTierMax = Number.isFinite(v) ? Math.max(0, Math.min(10, v)) : 0;
      e.target.value = String(cfg.sellTierMax);
      saveCfg();
      updateMonitorUI();
    });

    // Controls in Tab 2
    const rngCdr = shadow.getElementById('rng-cdr');
    const valCdr = shadow.getElementById('val-cdr');
    rngCdr.addEventListener('input', () => {
      cfg.extraCdrPct = Number(rngCdr.value);
      valCdr.textContent = `${cfg.extraCdrPct}%`;
      saveCfg();
    });


    const reloadBtn = shadow.getElementById('reload-skills-btn');
    reloadBtn.addEventListener('click', async () => {
      reloadBtn.textContent = '讀取中…';
      await loadGameModuleData(true);
      lastJobKeyRendered = '';
      renderSkillConfigList();
      reloadBtn.textContent = '已更新 ✓';
      setTimeout(() => { reloadBtn.textContent = '重新讀取'; }, 1200);
    });
    shadow.getElementById('ta-custom-skills').addEventListener('input', (e) => {
      cfg.customSkillNames = e.target.value || '';
      saveCfg();
    });

    // Controls in Tab 3
    shadow.getElementById('sel-vac-mode').addEventListener('change', (e) => {
      cfg.vacuumMode = e.target.value;
      saveCfg();
      syncAdjustVisibility();
    });
    const rngVacDist = shadow.getElementById('rng-vac-dist');
    const valVacDist = shadow.getElementById('val-vac-dist');
    rngVacDist.addEventListener('input', () => {
      cfg.vacuumDist = Number(rngVacDist.value);
      valVacDist.textContent = String(cfg.vacuumDist);
      saveCfg();
    });
    shadow.getElementById('sel-mob-range').addEventListener('change', (e) => {
      cfg.mobRange = e.target.value;
      saveCfg();
    });
    shadow.getElementById('sel-lobby-hide').addEventListener('change', (e) => {
      cfg.lobbyHide = e.target.value;
      saveCfg();
      applyLobbyHide();
      updateMonitorUI();
    });

    shadow.getElementById('ck-cam-far').addEventListener('change', (e) => {
      cfg.camZoom = e.target.checked ? 'far' : 'off';
      saveCfg();
      ROBot.cam.zone = ''; ROBot.cam.level = ''; ROBot.cam.phase = ''; ROBot.camNote = '';
      ROBot.cam.holdsUntil = 0; ROBot.cam.pBest = 0; ROBot.cam.p0 = 0; ROBot.cam.driftAt = 0; ROBot.cam.pushAt = 0;
      ROBot.cam.farWheelAt = 0; ROBot.cam.nearWheelAt = 0; camLandT = CAM_T_FAR; ROBot.cam.fights = 0; ROBot.cam.held = -1;   // 立刻依新設定重推到底，讓路與退讓旗標一起清（原本是那顆跳鈕做的事）
      updateMonitorUI();
    });
    const rngMobDist = shadow.getElementById('rng-mob-dist');
    const valMobDist = shadow.getElementById('val-mob-dist');
    rngMobDist.addEventListener('input', () => {
      cfg.mobClusterDist = Number(rngMobDist.value);
      valMobDist.textContent = String(cfg.mobClusterDist);
      saveCfg();
    });
    const rngChestDist = shadow.getElementById('rng-chest-dist');
    const valChestDist = shadow.getElementById('val-chest-dist');
    if (rngChestDist && valChestDist) {
      rngChestDist.addEventListener('input', () => {
        cfg.chestMagnetDist = Math.min(3000, Math.max(300, Number(rngChestDist.value) || 2000));
        valChestDist.textContent = String(cfg.chestMagnetDist);
        saveCfg();
      });
    }
    const selChestRange = shadow.getElementById('sel-chest-range');
    if (selChestRange) selChestRange.addEventListener('change', (e) => {
      cfg.chestMagnetMode = e.target.value === 'all' ? 'all' : 'custom';
      saveCfg();
      updateMonitorUI();
      syncAdjustVisibility();
    });




    // Zoom controls
    const setZoom = (z) => {
      cfg.uiScale = Math.max(60, Math.min(150, z));
      saveCfg();
      panel.style.transform = `scale(${cfg.uiScale / 100})`;
      shadow.getElementById('zoom-val').textContent = `${cfg.uiScale}%`;
      fitPanel();
    };
    shadow.getElementById('zoom-dec').addEventListener('click', () => setZoom((cfg.uiScale || 100) - 10));
    shadow.getElementById('zoom-inc').addEventListener('click', () => setZoom((cfg.uiScale || 100) + 10));
    shadow.getElementById('zoom-rst').addEventListener('click', () => setZoom(100));

    // Opacity control
    const rngOpacity = shadow.getElementById('rng-opacity');
    const opacityVal = shadow.getElementById('opacity-val');
    if (rngOpacity && opacityVal) {
      rngOpacity.addEventListener('input', () => {
        cfg.uiOpacity = Math.max(35, Math.min(100, Number(rngOpacity.value) || 92));
        opacityVal.textContent = `${cfg.uiOpacity}%`;
        panel.style.setProperty('--panel-alpha', (cfg.uiOpacity / 100).toFixed(2));
        saveCfg();
      });
    }

    // Dragging header
    const hdr = shadow.getElementById('hdr');
    let dragging = false, startX = 0, startY = 0, initTop = 14, initOff = 14, dragSide = "right";
    hdr.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const z = (hostZoom() / Math.max(0.5, (cfg.uiScale || 100) / 100)) || 1;
      const rect = host.getBoundingClientRect();
      initTop = Number.isFinite(parseFloat(host.style.top)) ? parseFloat(host.style.top) : rect.top / z;
      dragSide = panelSideKey();
      initOff = Number.isFinite(parseFloat(host.style[dragSide])) ? parseFloat(host.style[dragSide])
        : (dragSide === "left" ? rect.left / z : (innerWidth - rect.right) / z);
      hdr.setPointerCapture(e.pointerId);
    });
    hdr.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const z = (hostZoom() / Math.max(0.5, (cfg.uiScale || 100) / 100)) || 1;
      host.style.top = `${initTop + (e.clientY - startY) / z}px`;
      const dx = (e.clientX - startX) / z;
      host.style[dragSide] = `${dragSide === "left" ? initOff + dx : initOff - dx}px`;
      clampHost(true);
    });
    hdr.addEventListener('pointerup', () => { dragging = false; clampHost(true); });
    hdr.addEventListener('pointercancel', () => { dragging = false; });

    loadGameModuleData().then(() => renderSkillConfigList());
    updateMonitorUI();
    fitPanel();
    window.addEventListener('resize', fitPanel, { passive: true });
  }

  // 角色切換後 cfg 整個換一份，面板的控件是 buildUI 時用 cfg 烘進 HTML 的 → 重建才對得上。
  // host.id 不變，先摘掉舊節點再 buildUI；拖曳位置原帶過去，不會跳回右上角。
  function rebuildPanel() {
    const old = ROBot.uiHost;
    const top = old && old.style.top;
    const display = old && old.style.display;
    const side = old && parseFloat(old.style.left) >= 0 ? 'left' : 'right';   // 靠右時 left 是 auto／空字串，parseFloat 得 NaN
    const off = old ? old.style[side] : '';
    if (old) old.remove();
    uiRefs = {};
    buildUI();
    if (uiRefs.host) {
      if (display) uiRefs.host.style.display = display;
      if (top) uiRefs.host.style.top = top;
      if (off) { uiRefs.host.style[side] = off; uiRefs.host.style[side === 'left' ? 'right' : 'left'] = 'auto'; }
      clampHost(false);
    }
  }

  // Hotkeys: 啟動／停止＝cfg.hotkey（F1–F10，頁首可改；預設 F8）；Alt+B 隱藏／喚回面板
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;   // 長按不會反覆開關（舊版沒擋 repeat，按住 F8 會一直跳）
    const tgt = e.target;
    const typing = !!tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable);   // 站方聊天框打字時不誤觸發（跟站方自己的綁法同口徑）
    if ((e.key === hkLabel() || e.code === hkLabel()) && !typing) {
      e.preventDefault();
      e.stopPropagation();
      buildUI();
      cancelEquipmentWork();
      if (!cfg.enabled && !licAllowed()) { licRefreshUi(); return; }
      cfg.enabled = !cfg.enabled;
      if (!cfg.enabled) { tradeStopEpoch++; resetWalkCheck(); }
      if (!cfg.enabled && ROBot.scene) ROBot.scene.movePath = null;
      saveCfg();
      updateMonitorUI();
      if (cfg.activeTab === 'deity') renderDeityTab();
    } else if (e.altKey && (e.key === 'b' || e.key === 'B' || e.code === 'KeyB')) {
      e.preventDefault();
      buildUI();
      if (uiRefs.host) {
        const showing = uiRefs.host.style.display === 'none';
        uiRefs.host.style.display = showing ? 'block' : 'none';
        if (showing) requestAnimationFrame(fitPanel);
      }
    }
  }, true);

  // =========================================================================
  // 11. 主迴圈 (50ms 定時執行，確保走位、選卡與畫面切換零延遲)
  // =========================================================================
  let lastFitAt = 0;
  let lastRoleAt = 0;
  let lastLobbyHideAt = 0;
  // ══════════════════ 站方 bundle 指紋（面板右上角 build chip）══════════════════

  // 檔名標籤只代表頁面引用、資源請求或入口宣告，不代表程式已成功執行。
  const BUILD_RE = /build\/(?:[\w.-]+\/)*main-([A-Za-z0-9_-]+)\.(hz[0-9A-Za-z]+)(?:-[A-Za-z0-9]+)?\.js/;

  function readSiteMainUrl(src, via) {
    if (!src) return null;
    try {
      const url = new URL(src, document.baseURI);
      if (url.origin !== location.origin) return null;
      const match = BUILD_RE.exec(url.pathname);
      if (!match || !url.pathname.endsWith('/' + match[0])) return null;
      return { commit: match[2], mainFile: match[0], url: url.href, via };
    } catch (_) { return null; }
  }

  function bundleFromDom() {
    const nodes = [...document.querySelectorAll('script[type="module"][src]')].reverse();
    for (const sc of nodes) {
      const bundle = readSiteMainUrl(sc.src, 'script[src]');
      if (bundle) return bundle;
    }
    return null;
  }

  function bundleFromResource() {
    try {
      const list = performance.getEntriesByType('resource') || [];
      for (let i = list.length - 1; i >= 0; i--) {
        if (!['script', 'link'].includes(list[i].initiatorType)) continue;
        const bundle = readSiteMainUrl(list[i].name, 'performance');
        if (bundle) return bundle;
      }
    } catch (_) {}
    return null;
  }

  // 優先使用目前頁面的引用與資源紀錄。
  function bundleNow() {
    const live = bundleFromDom() || bundleFromResource();
    if (!live) return { commit: '', mainFile: '', via: '', unknown: true };
    return { ...live, unknown: false };
  }

  // 面板建於 document-start：這時入口 HTML 那行 <script src="./build/main-….hz….js"> 可能還沒進 DOM，
  // performance 也還沒記錄。舊版把「讀不到」直接塗成紅字（使用者截圖裡那顆紅色 build 就是這條），
  // 但讀不到不等於站方改版 ⇒ 改成中性顯示，並在第 0/2/6/14 秒與 window load 各重讀一次，讀到就收工。
  let entryFingerprintRequested = false;
  function watchBuildFingerprint() {
    const at = [0, 2000, 6000, 14000, 30000, 60000, 120000];
    let i = 0;
    const step = () => {
      const r = bundleNow();
      if (r.commit) { paintBuildChip(r); return; }
      i++;
      if (i < at.length) { setTimeout(step, at[i] - at[i - 1]); return; }
      paintBuildChip(ROBot.buildFp?.via === 'fetch' ? ROBot.buildFp : r);
    };
    const afterLoad = () => {
      const r = bundleNow();
      if (r.commit) { paintBuildChip(r); return; }
      if (entryFingerprintRequested) return;
      entryFingerprintRequested = true;
      siteBundleFingerprint().then((entry) => {
        if (entry.via === 'fetch' && !bundleNow().commit) paintBuildChip(entry);
      });
    };
    step();
    if (document.readyState === 'complete') afterLoad();
    else addEventListener('load', afterLoad, { once: true });
  }

  async function siteBundleFingerprint() {
    const r = bundleNow();
    try {
      const res = await fetch('./', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) return r;
      const page = new DOMParser().parseFromString(await res.text(), 'text/html');
      const base = new URL(page.querySelector('base[href]')?.getAttribute('href') || '.', res.url || location.href);
      const nodes = [...page.querySelectorAll('script[type="module"][src]')].reverse();
      for (const sc of nodes) {
        const entry = readSiteMainUrl(new URL(sc.getAttribute('src'), base).href, 'fetch');
        if (!entry) continue;
        r.liveCommit = entry.commit;
        if (!r.commit) Object.assign(r, entry, { unknown: false });
        break;
      }
    } catch (e) {
      r.error = String(e && e.message || e);
    }
    r.entryReadable = !!r.liveCommit;
    r.stale = !!(r.liveCommit && r.via !== 'fetch' && r.commit && r.liveCommit !== r.commit);
    return r;
  }

  // splash 收起後仍保留同一份已載入主程式的站方自報版本。
  const siteVersionSeen = { file: '', text: '' };
  function siteSelfVer(fp) {
    const file = fp && fp.via !== 'fetch' ? (fp.url || fp.mainFile || '') : '';
    if (file !== siteVersionSeen.file) {
      siteVersionSeen.file = file;
      siteVersionSeen.text = '';
    }
    const version = document.getElementById('sp-version')?.textContent?.trim() || '';
    if (/\bV?\d+\.\d+\.\d+\b/i.test(version)) {
      const text = version.slice(0, 60);
      if (file) siteVersionSeen.text = text;
      return text;
    }
    return siteVersionSeen.text;
  }
  // 站方自報字串（例 "JERRY V0.18.9"）→ 只取數字版本；讀不到回 ''，不拿檔名指紋猜。
  function gameVerOf(fp) {
    const m = /\bV?(\d+\.\d+\.\d+)\b/i.exec(siteSelfVer(fp) || '');
    return m ? m[1] : '';
  }
  function siteBuildMeta(fp) {
    const live = fp && fp.via !== 'fetch' ? fp : null;
    const f = live?.mainFile || '';
    const chunk = f.split('/').at(-2);
    let bytes = 0;
    try {
      const list = live?.url ? performance.getEntriesByName(live.url, 'resource') : [];
      for (const e of list) {
        const sz = Number(e.decodedBodySize || e.encodedBodySize || 0);
        if (sz > bytes) bytes = sz;
      }
    } catch (_) {}
    return { chunk: chunk && chunk !== 'build' ? chunk : '', bytes };
  }
  // 順序釘死：版號｜章節｜大小｜版本指紋。缺的那項印「未讀取」，讓買家不用滑鼠停在燈上也知道站方是哪一版。
  function siteVerNoteText(fp) {
    const mv = siteBuildMeta(fp);
    const kb = mv.bytes ? (mv.bytes >= 1048576 ? (mv.bytes / 1048576).toFixed(2) + ' MB' : Math.round(mv.bytes / 1024) + ' KB') : '';
    return '站方自報：' + (siteSelfVer(fp) || '等待遊戲回報')
      + '｜章節：' + (mv.chunk || '未讀取')
      + '｜程式大小：' + (kb || '未讀取')
      + '｜版本指紋：' + (fp?.commit ? fp.commit + (fp.via === 'fetch' ? '（入口宣告，未確認載入）' : fp.via === 'performance' ? '（資源請求）' : '（頁面引用）') : '未讀取');
  }
  function paintSiteVerNote(fp) {
    const el = uiRefs && uiRefs.siteVerNote;
    if (!el) return;
    const t = siteVerNoteText(fp);
    if (el.textContent !== t) el.textContent = t;   // 主迴圈 50ms 一趟，文字比過才寫 DOM
  }

  // 標頭那顆燈：紅＝未連結（還沒進到遊戲）、綠＝已連結；只有「站方自報遊戲版本」和
  //   EXPECTED_GAME_VER 對不上時才跳「版本不符」。mode 有值＝captureScene／captureLobby 真的抓到站方物件。
  function linkState(fp) {
    const mode = ROBot.scene ? '戰鬥場景' : (ROBot.lobby ? '大廳' : '');
    if (!ROBot.hooked) return { k: 'bad', t: '未連結', m: '', why: '連掛鉤都沒裝上（站方改寫了 Object.defineProperty）→ 重新整理頁面（F5）；這頁的辨識與代按都不會動。' };
    if (!mode) return { k: 'bad', t: '未連結', m: '', why: '站方還沒交出遊戲物件（scene／lobby 都沒抓到）→ 進到遊戲大廳或戰鬥後會自己轉綠；一直紅就重新整理頁面（F5）。' };
    const gv = gameVerOf(fp);
    if (gv && gv !== EXPECTED_GAME_VER) return { k: 'bad', t: '版本不符', m: mode, why: '站方自報遊戲版本 ' + gv + '，本腳本對應的是 ' + EXPECTED_GAME_VER + ' → 遊戲版本沒對上，功能可能不適用，請等腳本更新。' };
    return { k: 'ok', t: '已連結', m: mode, why: '' };
  }

  function paintBuildChip(fp) {
    const el = uiRefs && uiRefs.buildChip;
    if (!el) return;
    const nowT = Date.now();
    if (nowT - (ROBot.buildScanAt || 0) >= 3000) {
      ROBot.buildScanAt = nowT;
      const live = bundleNow();
      if (live.commit) {
        fp = fp && (fp.url === live.url || fp.mainFile === live.mainFile) ? { ...fp, ...live } : live;
      }
    }
    ROBot.buildFp = fp;                     // 留一份給主迴圈：抓到站方物件的下一刻就能轉綠，不必等下一次指紋重讀
    const st = linkState(fp);
    const cls = 'lk lk-' + st.k;
    let dot = el.firstElementChild && el.firstElementChild.classList && el.firstElementChild.classList.contains('lk-dot') ? el.firstElementChild : null;
    let txt = el.querySelector('.lk-txt');
    if (!dot || !txt) {
      dot = document.createElement('span'); dot.className = 'lk-dot';
      txt = document.createElement('span'); txt.className = 'lk-txt';
      el.textContent = '';                 // markup 裡那行「build …」換成燈＋狀態字（純 textContent，帳號／檔名都不會當成 HTML 解析）
      el.appendChild(dot); el.appendChild(txt);
    }
    paintSiteVerNote(fp);   // 站方 splash 可能比面板晚建好 ⇒ 指紋每輪重讀時順帶把現讀值補上（自己比文字才寫 DOM）
    const gv = gameVerOf(fp);
    const title = st.k === 'ok'
      ? '已連結（' + st.m + '）：' + (gv
        ? '站方自報 ' + siteSelfVer(fp) + '，與本腳本對應的 ' + EXPECTED_GAME_VER + ' 相符'
        : '尚未讀到站方版本，無法確認是否與 ' + EXPECTED_GAME_VER + ' 相符')
        + '｜' + siteVerNoteText(fp)
        + (fp && fp.stale ? '；但入口頁已指向 ' + fp.liveCommit + ' → 重新整理頁面才會換到新版的程式' : '')
      : st.t + '：' + st.why + (st.m ? '（' + st.m + '）' : '');
    if (el.className === cls && txt.textContent === st.t && el.title === title) return;   // 主迴圈 50ms 一次，只在真的換態時寫 DOM
    el.className = cls;
    txt.textContent = st.t;
    el.title = title;
    el.setAttribute('aria-label', '站方連線狀態：' + st.t);
  }

  // ── 舊線站方公告自動按 X ──────────────────────────────────────────────
  //   玩家回報要自動關的兩條：頂部跑馬燈「新用戶記得查看信箱,有迎新禮!」與公告條「【傑瑞版 JERRY】」。
  //   站方這兩條公告自己就有關閉鈕：#ro-notice 的 #ro-notice-x（點了站方會記 localStorage，同則關過不再出現）、
  //   #jerry-notice 的 .hn-x（站方 r6 起把遊戲內熱公告放這裡，跑馬燈 .hn-mq，點了站方自己記已關）。
  //   舊線那條 #jerry-ticker／.jt-x 在現行 bundle 已查無（hzjm14／hzjm15 實測各 0 筆）⇒ 本版起不再白掃。
  //   兩條都是「站方自己渲染的鈕、站方自己的關閉流程」⇒ 這裡只做一件事：點那個鈕。
  //   不新增節點、不隱藏 DOM、不改站方樣式、不代替站方寫儲存 ⇒ 站方改版把公告換掉時，最壞情況是「按不到」，
  //   不會變成「把玩家要看的訊息藏起來」。
  //   本版起改成「站方自己帶關閉鈕的公告」就按它自己的鈕：玩家回報的公益公告（charity.html）不在舊關鍵字清單裡，
  //   關鍵字只拿來決定狀態列要印哪句話。站方沒有渲染關閉鈕的訊息照樣不碰，也不隱藏任何 DOM。
  const NOTICE_AUTO = {
    gap: 1200,                                     // 主迴圈 50ms 一趟，公告用 1.2 秒掃一次就夠
    keys: ['迎新禮', '新用戶記得查看信箱', '【傑瑞版 JERRY】'],   // 只當狀態列的文字用
    bars: [{ id: 'ro-notice', x: '#ro-notice-x' }, { id: 'jerry-notice', x: '.hn-x' }],
  };
  let lastNoticeAt = 0;
  function noticeKeyHit(el) {
    const t = String(el.textContent || '').replace(/\s+/g, '');   // 跑馬燈以全形空格分隔，比對前先拿掉空白
    for (const k of NOTICE_AUTO.keys) { if (k && t.includes(String(k).replace(/\s+/g, ''))) return k; }
    return '';
  }
  function tickNoticeAuto() {
    if (now() - lastNoticeAt < NOTICE_AUTO.gap) return '';
    lastNoticeAt = now();
    let hit = '';
    for (const b of NOTICE_AUTO.bars) {
      const bar = document.getElementById(b.id);
      if (!bar) continue;
      if (!bar.getClientRects().length) continue;   // 站方收起來的那條（不渲染＝量不到）不按，也就不會每 1.2 秒空踩一次
      const x = bar.querySelector(b.x);
      if (!x) continue;                            // 站方鈕不見了就放過，絕不自己 hide 節點充數
      // 只按「看起來就是關閉鈕」的那顆：站方 aria-label 寫關閉／close，或鈕上掛 ✕ 這類符號。
      const label = String(x.getAttribute('aria-label') || '');
      const glyph = String(x.textContent || '').trim();
      const closish = /關閉|close|dismiss/i.test(label) || /[✕✖×]/.test(glyph);
      if (x.tagName !== 'BUTTON' || !closish) continue;   // 站方以後把同一個 class 拿去當展開鈕時不會被誤按
      const k = noticeKeyHit(bar) || b.id;
      try { x.click(); hit = k; } catch (_) {}     // 站方用普通 click 監聽，合成點擊走的還是它自己的關閉流程（含站方自己記已讀）
    }
    return hit;
  }

  function loop() {
    // 停止＝當場還原站方的 hurtPlayer（下方閘在停止態不會再呼叫 syncRedHook）
    if (ROBot.redScene && (!cfg.enabled || !licAllowed())) releaseRedHook();
    if (ROBot.godOnScene && (!cfg.enabled || !licSealed())) godRelease();   // 收回要在提前 return 之前，否則停止態等於無敵還開著（序號失效也一樣）
    const licOk = licSealed();
    tickSpeedBoost(licOk && cfg.enabled);   // 倍速延伸算「改站方旗標」，按了停止就要當場退回站方 1x／2x（這行要在提前 return 之前）
    buildUI();
    if (uiRefs.cMain && now() - lastFitAt > 500) { lastFitAt = now(); fitPanel(); }   // 站方 zoom 改變不會觸發 resize
    // 序號沒過＝不代按、不改數值、也不動鏡頭／遮罩；但先前蓋上去的視覺效果要先還原，否則牌面會一直看不見。
    if (!licOk) {
      if (state.walkCheckActive) resetWalkCheck();
      if (pkMask.el) releasePickerMask();
      if (ROBot.lobbyHideOn) applyLobbyHide();
      ensureSiteFast(false);
      if (ROBot.scene) ROBot.scene.movePath = null;
      updateMonitorUI();
      return;
    }
    // 角色切換（選角畫面換人、直接開另一個角色）→ 載入該角色記憶的設定
    // 每秒偵測一次角色名：「最近玩過」的記錄即使關閉角色記憶也要更新（自動登入要用），角色快照才受 cfg.roleMemory 控制
    if (now() - lastRoleAt > 1000) { lastRoleAt = now(); tickRoleMemory(); markAccountSeen(); }
    // 大廳全隱藏：站方隨時會新增/重繪其他玩家，隱藏狀態要持續補；關掉時也要跑一次把 visible 還原
    if (cfg.lobbyHide === 'all' || ROBot.lobbyHideOn) {
      if (now() - lastLobbyHideAt > 120) { lastLobbyHideAt = now(); applyLobbyHide(); }   // 原 400：輪詢只是兜底，hook 已經同幀處理
    }
    // 鏡頭拉遠屬於視覺設定（不是代按），F8 停止時照常生效
    tickCamZoom();
    tickNoticeAuto();   // 站方自己附了關閉鈕的公告，就按它那顆鈕（停止態也照關，屬介面清理不是戰鬥代按）
    tickSiteGate();     // 0.18.9.39 站方那三顆「要你按」的窗：只在空檔按站方自己的鈕（本行在 cfg.enabled 閘之外，停止態只看不按）
    // 隱藏選卡：#picker 是常駐節點，觀察者裝一次就好（站方拿掉 hidden 的同微任務就壓住）
    if (cfg.hidePick) {
      const curPk = document.getElementById('picker');
      if (curPk && pkMask.el && pkMask.el !== curPk) {   // 站方換掉了 #picker 節點 → 舊觀察者作廢，重掛
        try { pkMask.obs && pkMask.obs.disconnect(); } catch (_) {}
        pkMask.el = null; pkMask.obs = null;
      }
      if (!pkMask.el || !pkMask.obs) armPickerMask();
    }
    ensureSiteFast(!!(cfg.enabled && cfg.hidePick && cfg.siteFast));
    try {
      const scR = ROBot.scene;
      if (scR && ROBot.pkT && ROBot.pkT.click && !ROBot.pkT.resume && scR.state !== 'levelup') pickTimingMark('resume');
    } catch (_) {}
    if (pkMask.el && !pickerShouldHide()) releasePickerMask();   // 停止態也要還原：這行在 cfg.enabled 之外，F8 一按牌面就看得見
    if (!ROBot.gameData.loaded && Math.random() < 0.05) {
      loadGameModuleData().then((ok) => { if (ok) { renderSkillConfigList(); if (cfg.activeTab === 'deity') renderDeityTab(); } });
    }

    const s = ROBot.scene;
    const jobSnap = getCurrentJobInfo();
    const curJobKey = `${jobSnap.jobId}:${jobSnap.currentSlots.join(',')}:${ROBot.activeMode || ''}`;
    if (curJobKey !== lastJobKeyRendered) {
      lastJobKeyRendered = curJobKey;
      renderSkillConfigList();
      if (cfg.activeTab === 'deity') renderDeityTab();
    }

    try {
      if (cfg.enabled) {
        tickCardTransfer();
        tryPromotionDom(now());
        const navMsg = handleAutoLogin() || handleUiAndLobby(s);
        if (navMsg) {
          ROBot.moveStatus = navMsg;
        } else if (s && s.player && Array.isArray(s.enemies)) {
          wrapScene(s);
          runExperimentalFeatures(s);
          handlePicker(s);
          if (s.state === 'playing' && !s.player.dead) {
            const spdBtn = document.getElementById('spd-btn');
            if (spdBtn && isVis(spdBtn)) {
              const is2x = spdBtn.classList.contains('on') || spdBtn.getAttribute('aria-pressed') === 'true';
              if (is2x !== !!cfg.auto2xSpeed && now() - (ROBot._last2xAt || 0) > 800) {
                ROBot._last2xAt = now();
                spdBtn.click();
              }
            }
            if (cfg.autoMove) steer(s);
          } else {
            ROBot.moveStatus = s.state === 'levelup' ? '自動選卡中…' : (s.state === 'cutscene' ? '劇情演出中…' : `狀態：${s.state}`);
          }
        }
      }
    } catch (e) {
      console.warn('[ROBot]', e && (e.stack || e.message || String(e)));
    }
    updateMonitorUI();
  }

  const loopCost = { acc: 0, n: 0, max: 0, since: 0 };
  setInterval(() => {
    const t0 = performance.now();
    try { loop(); } finally {
      const dt = performance.now() - t0;
      loopCost.acc += dt; loopCost.n++; if (dt > loopCost.max) loopCost.max = dt;
      if (!loopCost.since) loopCost.since = t0;
      if (t0 - loopCost.since >= 1000) {
        const sc = ROBot.scene;
        ROBot.scriptCost = '腳本：' + loopCost.acc.toFixed(1) + ' ms/秒（單次最長 ' + loopCost.max.toFixed(1) + ' ms）'
          + (sc && Array.isArray(sc.enemies) ? ' · 怪 ' + sc.enemies.length + ' · 地上掉落 ' + ((sc.pickups || []).length) : '');
        loopCost.acc = 0; loopCost.n = 0; loopCost.max = 0; loopCost.since = t0;
      }
    }
  }, 50);
  ROBot.zones = () => zoneShapes();
  console.log('[ROBot] v' + VERSION + ' 序號版已載入，掛鉤狀態：', ROBot.hooked);
})();

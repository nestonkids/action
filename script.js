// ===== かんたんアクションゲーム =====

// キャンバスと描画用の道具を用意する
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// ゲームの基本設定
const GRAVITY = 0.6;      // 重力(大きいほど早く落ちる)
const MOVE_SPEED = 4;     // 横に動く速さ
const JUMP_POWER = -12.5; // ジャンプの強さ(マイナスは上向き)
const WORLD_WIDTH = 2400; // ステージ全体の横の長さ

// キーボードの状態を記録する
const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  // スペースや矢印キーでページがスクロールしないようにする
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === "KeyR") resetGame();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

// 足場(地面や浮いている床): x, y, 幅, 高さ
const platforms = [
  { x: 0,    y: 400, w: 700,  h: 50 },
  { x: 800,  y: 400, w: 500,  h: 50 },
  { x: 1400, y: 400, w: 1000, h: 50 },
  { x: 250,  y: 300, w: 120,  h: 20 },
  { x: 480,  y: 220, w: 120,  h: 20 },
  { x: 700,  y: 300, w: 100,  h: 20 }, // 穴の上の足場
  { x: 1000, y: 290, w: 140,  h: 20 },
  { x: 1300, y: 300, w: 100,  h: 20 }, // 穴の上の足場
  { x: 1600, y: 300, w: 120,  h: 20 },
  { x: 1850, y: 220, w: 120,  h: 20 },
];

// ゴールの旗
const goal = { x: 2300, y: 320, w: 20, h: 80 };

// ゲームの状態(resetGame で初期化される)
let player, coins, enemies, score, gameState, cameraX;

// ゲームを最初の状態にもどす
function resetGame() {
  player = { x: 50, y: 300, w: 28, h: 36, vx: 0, vy: 0, onGround: false };

  // コインの位置
  coins = [
    [290, 260], [520, 180], [740, 260], [1040, 250], [1340, 260],
    [900, 360], [1200, 360], [1640, 260], [1890, 180], [2100, 360],
  ].map(([x, y]) => ({ x: x, y: y, r: 10, taken: false }));

  // 敵の位置と、歩くはんい(minX〜maxX)
  enemies = [
    { x: 400,  y: 372, w: 28, h: 28, vx: 1,   minX: 300,  maxX: 650,  alive: true },
    { x: 900,  y: 372, w: 28, h: 28, vx: 1.3, minX: 820,  maxX: 1270, alive: true },
    { x: 1550, y: 372, w: 28, h: 28, vx: 1.5, minX: 1420, maxX: 1800, alive: true },
    { x: 2000, y: 372, w: 28, h: 28, vx: 1.8, minX: 1900, maxX: 2250, alive: true },
  ];

  score = 0;
  cameraX = 0;
  gameState = "playing"; // playing / clear / over
}

// 2つの四角がぶつかっているか調べる
function isHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// プレイヤーの動きを更新する
function updatePlayer() {
  // 左右の入力
  player.vx = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) player.vx = -MOVE_SPEED;
  if (keys["ArrowRight"] || keys["KeyD"]) player.vx = MOVE_SPEED;

  // ジャンプ(地面にいるときだけ)
  if ((keys["Space"] || keys["ArrowUp"] || keys["KeyW"]) && player.onGround) {
    player.vy = JUMP_POWER;
    player.onGround = false;
  }

  // 重力をかける
  player.vy += GRAVITY;

  // 横に動かして、足場にぶつかったら止める
  player.x += player.vx;
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > WORLD_WIDTH) player.x = WORLD_WIDTH - player.w;
  for (const p of platforms) {
    if (isHit(player, p)) {
      if (player.vx > 0) player.x = p.x - player.w;
      if (player.vx < 0) player.x = p.x + p.w;
    }
  }

  // 縦に動かして、足場にぶつかったら止める
  player.y += player.vy;
  player.onGround = false;
  for (const p of platforms) {
    if (isHit(player, p)) {
      if (player.vy > 0) {          // 落ちていて足場に乗った
        player.y = p.y - player.h;
        player.onGround = true;
      } else if (player.vy < 0) {   // ジャンプで頭をぶつけた
        player.y = p.y + p.h;
      }
      player.vy = 0;
    }
  }

  // 穴に落ちたらゲームオーバー
  if (player.y > canvas.height + 100) gameState = "over";
}

// 敵の動きと、プレイヤーとの当たり判定
function updateEnemies() {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    // 歩くはんいの端まで来たら向きを変える
    enemy.x += enemy.vx;
    if (enemy.x < enemy.minX || enemy.x + enemy.w > enemy.maxX) enemy.vx *= -1;

    if (isHit(player, enemy)) {
      // 上から落ちながらぶつかったら、敵をたおす
      if (player.vy > 0 && player.y + player.h - enemy.y < 20) {
        enemy.alive = false;
        player.vy = -8; // 少しはねる
        score += 200;
      } else {
        gameState = "over"; // 横からぶつかったらミス
      }
    }
  }
}

// コインとゴールの判定
function updateItems() {
  for (const coin of coins) {
    if (coin.taken) continue;
    const coinBox = { x: coin.x - coin.r, y: coin.y - coin.r, w: coin.r * 2, h: coin.r * 2 };
    if (isHit(player, coinBox)) {
      coin.taken = true;
      score += 100;
    }
  }

  // コインを全部取ってからゴールするとクリア
  const allTaken = coins.every((c) => c.taken);
  if (isHit(player, goal) && allTaken) gameState = "clear";
}

// ゲーム全体の更新
function update() {
  if (gameState !== "playing") return;
  updatePlayer();
  updateEnemies();
  updateItems();

  // カメラをプレイヤーに合わせて動かす
  cameraX = player.x - canvas.width / 3;
  cameraX = Math.max(0, Math.min(cameraX, WORLD_WIDTH - canvas.width));
}

// 画面に文字を中央ぞろえで表示する
function drawCenterText(text, y, size) {
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 4;
  ctx.font = "bold " + size + "px sans-serif";
  ctx.textAlign = "center";
  ctx.strokeText(text, canvas.width / 2, y);
  ctx.fillText(text, canvas.width / 2, y);
}

// ゲーム全体の描画
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // カメラの分だけずらして描く
  ctx.save();
  ctx.translate(-cameraX, 0);

  // 足場
  for (const p of platforms) {
    ctx.fillStyle = "#8b5a2b";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#4caf50"; // 上の草
    ctx.fillRect(p.x, p.y, p.w, 8);
  }

  // ゴールの旗
  ctx.fillStyle = "#555555";
  ctx.fillRect(goal.x, goal.y, 6, goal.h);
  ctx.fillStyle = "#ff4081";
  ctx.fillRect(goal.x + 6, goal.y, 30, 20);

  // コイン
  for (const coin of coins) {
    if (coin.taken) continue;
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, coin.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b8860b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 敵
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    ctx.fillStyle = "#9c27b0";
    ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
    ctx.fillStyle = "#ffffff"; // 目
    ctx.fillRect(enemy.x + 5, enemy.y + 7, 6, 6);
    ctx.fillRect(enemy.x + 17, enemy.y + 7, 6, 6);
  }

  // プレイヤー
  ctx.fillStyle = "#e53935";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.fillStyle = "#ffffff"; // 目
  ctx.fillRect(player.x + 16, player.y + 8, 7, 7);

  ctx.restore();

  // スコア表示
  const left = coins.filter((c) => !c.taken).length;
  ctx.fillStyle = "#000000";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("スコア: " + score + "   のこりコイン: " + left, 12, 26);

  // 状態メッセージ
  if (gameState === "clear") {
    drawCenterText("ゲームクリア!", 200, 48);
    drawCenterText("R キーでもういちど", 250, 24);
  } else if (gameState === "over") {
    drawCenterText("ゲームオーバー", 200, 48);
    drawCenterText("R キーでやりなおし", 250, 24);
  }
}

// ゲームのメインループ(1秒に約60回くりかえす)
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

resetGame();
loop();

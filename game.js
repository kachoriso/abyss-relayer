// Abyss Relayer - READMEに基づく最小実装
(function(){
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  function resize(){ canvas.width = innerWidth; canvas.height = innerHeight; } resize(); addEventListener('resize', resize);

  // 画像（背景タイルにもキャラにも使用可）
  const groundImg = new Image();
  groundImg.src = 'assets/images/backgrounds/field_1.png';
  const playerImg = new Image();
  playerImg.src = 'assets/images/players/player_1.png';
  const enemyImg = new Image();
  enemyImg.src = 'assets/images/enemies/enemy_1.png';
  const bulletImg = new Image();
  bulletImg.src = 'assets/images/projectiles/bullet_1.png';

  // 入力
  const keys = Object.create(null);
  addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
  addEventListener('keyup',   e => keys[e.key.toLowerCase()] = false);

  // UI要素
  const els = {
    start: document.getElementById('start-screen'),
    levelUp: document.getElementById('level-up-screen'),
    pause: document.getElementById('pause-screen'),
    gameOver: document.getElementById('game-over-screen'),
    upgrades: document.getElementById('upgrades-container'),
    acquiredList: document.getElementById('acquired-upgrades-list'),
    pauseBtn: document.getElementById('pause-button'),
    startBtn: document.getElementById('start-button'),
    resumeBtn: document.getElementById('resume-button'),
    backBtn: document.getElementById('back-to-title-button'),
    restartBtn: document.getElementById('restart-button'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    expFill: document.getElementById('exp-fill'),
    level: document.getElementById('level'),
    timer: document.getElementById('timer'),
    score: document.getElementById('score-value'),
    finalTime: document.getElementById('final-time'),
    finalScore: document.getElementById('final-score')
  };

  // ゲーム状態
  const state = {
    gs: 'start', // start | playing | paused | levelUp | gameOver
    time: 0, last: performance.now(),
    score: 0,
    level: 1,
    exp: 0, expToNext: 100,
    world: { width: 8192, height: 8192, tile: 128 },
    camera: { x: 0, y: 0 },
    player: null,
    enemies: [],
    projectiles: [],
    acquiredUpgrades: [] // { name, desc, lv }
  };

  class Player {
    constructor(x, y){
      this.x = x; this.y = y; this.radius = 18; // 当たり判定
      this.visualRadius = this.radius * 3; // 見た目サイズ（約3倍）
      this.speed = 260; this.hp = 100; this.maxHp = 100;
      this.damage = 25; this.range = 400; this.cooldown = 500; this.lastAttack = 500;
      this.facingRight = false; // 右移動時は左右反転して表示
      this.isMoving = false;
      this.animTime = 0;
      this.bob = 0;
    }
    update(dt){
      let dx=0, dy=0;
      if(keys['w']||keys['arrowup']) dy -= 1;
      if(keys['s']||keys['arrowdown']) dy += 1;
      if(keys['a']||keys['arrowleft']) dx -= 1;
      if(keys['d']||keys['arrowright']) dx += 1;
      this.isMoving = !!(dx||dy);
      if(dx||dy){ const l=Math.hypot(dx,dy); dx/=l; dy/=l; this.x+=dx*this.speed*dt; this.y+=dy*this.speed*dt; }
      if (dx > 0) this.facingRight = true; else if (dx < 0) this.facingRight = false;

      // アニメーション（ボブとスクイッシュ）
      this.animTime += dt;
      const targetBob = this.isMoving ? Math.sin(this.animTime * 8) * 3 : 0; // 最大±3px上下（控えめ）
      this.bob += (targetBob - this.bob) * 0.18; // 少しだけ補間を弱める
      // 境界
      const {width,height} = state.world;
      this.x = Math.max(this.radius, Math.min(width - this.radius, this.x));
      this.y = Math.max(this.radius, Math.min(height - this.radius, this.y));
      // 自動攻撃
      this.lastAttack += dt*1000;
      if(this.lastAttack >= this.cooldown && state.enemies.length){
        const target = findNearestEnemy(this.x, this.y, this.range);
        if(target){ shoot(this, target); this.lastAttack = 0; }
      }
    }
    render(){
      // 影（先に描画して下に表示）
      const r = this.visualRadius || this.radius;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath();
      ctx.ellipse(
        this.x - state.camera.x,
        this.y - state.camera.y + r * 0.75,
        r * 0.45,
        r * 0.18,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // プレイヤー画像でキャラクター描画（中心合わせ）
      const size = (this.visualRadius || this.radius) * 2;
      if (playerImg.complete) {
        const cx = Math.floor(this.x - state.camera.x);
        const cy = Math.floor(this.y - state.camera.y - this.bob);
        ctx.save();
        ctx.translate(cx, cy);
        if (this.facingRight) ctx.scale(-1, 1);
        // 移動中のスクイッシュ
        if (this.isMoving) {
          const phase = Math.sin(this.animTime * 8);
          const sx = 1 + 0.03 * phase; // スクイッシュも控えめに
          const sy = 1 - 0.03 * phase;
          ctx.scale(sx, sy);
        }
        ctx.drawImage(playerImg, -Math.floor(size/2), -Math.floor(size/2), size, size);
        ctx.restore();
      } else {
        ctx.fillStyle = '#4a90e2';
        ctx.beginPath();
        ctx.arc(
          this.x - state.camera.x,
          this.y - state.camera.y - this.bob,
          this.visualRadius || this.radius,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  class Enemy {
    constructor(x,y){ this.x=x; this.y=y; this.radius=24; this.visualRadius=48; this.speed=40; this.hp=2; this.score=8; this.animTime=0; this.bob=0; this.isMoving=false; }
    update(dt){
      const dx = state.player.x - this.x; const dy = state.player.y - this.y; const d = Math.hypot(dx,dy)||1;
      const mvx = (dx/d)*this.speed*dt; const mvy = (dy/d)*this.speed*dt;
      this.x += mvx; this.y += mvy;
      this.isMoving = Math.abs(mvx) + Math.abs(mvy) > 0.001;
      // スライム風アニメーション（バウンド + スクイッシュ）
      this.animTime += dt;
      const targetBob = Math.sin(this.animTime * 6) * 4; // 上下±4px
      this.bob += (targetBob - this.bob) * 0.18;
    }
    render(){
      const size = (this.visualRadius || this.radius) * 2;
      const cx = Math.floor(this.x - state.camera.x);
      const cy = Math.floor(this.y - state.camera.y - this.bob);
      if (enemyImg.complete) {
        ctx.save();
        ctx.translate(cx, cy);
        // スクイッシュ（控えめ）
        const phase = Math.sin(this.animTime * 6);
        const sx = 1 + 0.05 * phase;
        const sy = 1 - 0.05 * phase;
        ctx.scale(sx, sy);
        ctx.drawImage(enemyImg, -Math.floor(size/2), -Math.floor(size/2), size, size);
        ctx.restore();
      } else {
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath(); ctx.arc(cx, cy, this.visualRadius || this.radius, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  class PlayerProjectile {
    constructor(x,y,dx,dy,damage){ this.x=x; this.y=y; this.dx=dx; this.dy=dy; this.speed=500; this.damage=damage; this.radius=6; this.dist=0; this.maxDist=400; this.remove=false; }
    update(dt){
      const mv = this.speed*dt; this.x += this.dx*mv; this.y += this.dy*mv; this.dist += mv; if(this.dist>this.maxDist) this.remove=true;
      // 当たり判定
      for(let i=state.enemies.length-1;i>=0;i--){ const e=state.enemies[i]; if(circleHit(this,e)){ e.hp -= this.damage; this.remove=true; if(e.hp<=0){ state.score += e.score; state.enemies.splice(i,1); gainExp(10); } break; } }
    }
    render(){
      const sx = this.x - state.camera.x;
      const sy = this.y - state.camera.y;
      if (bulletImg.complete) {
        const angle = Math.atan2(this.dy, this.dx) + Math.PI/4 + Math.PI; // 左下が正面になるよう補正
        const size = this.radius * 6; // もう少し大きく
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);
        ctx.drawImage(bulletImg, -size/2, -size/2, size, size);
        ctx.restore();
      } else {
        ctx.fillStyle='#f39c12';
        ctx.beginPath(); ctx.arc(sx, sy, this.radius, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  function circleHit(a,b){ const dx=a.x-b.x, dy=a.y-b.y; return dx*dx+dy*dy < (a.radius+b.radius)**2; }
  function findNearestEnemy(x,y,range){ let best=null, bd=range; for(const e of state.enemies){ const d=Math.hypot(e.x-x,e.y-y); if(d<bd){ bd=d; best=e; } } return best; }
  function shoot(p, target){
    const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy) || 1;
    const r = p.visualRadius || p.radius;
    const offsetX = (p.facingRight ? 1 : -1) * (r * 0.4); // 左右に少し
    const offsetY = -r * 0.2; // 少し上
    const spawnX = p.x + offsetX;
    const spawnY = p.y + offsetY;
    state.projectiles.push(new PlayerProjectile(spawnX, spawnY, dx / d, dy / d, p.damage));
  }
  function gainExp(amount){ state.exp += amount; if(state.exp >= state.expToNext){ state.exp -= state.expToNext; state.level++; state.expToNext = Math.floor(state.expToNext*1.2); showLevelUp(); } }

  // アップグレード（READMEの例より代表を実装）
  const UPGRADES = [
    { name:'ブレードマスタリー', desc:'攻撃力↑', rarity:'common', effect:()=> state.player.damage = Math.round(state.player.damage*1.25) },
    { name:'スウィフトハンド', desc:'攻撃速度↑', rarity:'common', effect:()=> state.player.cooldown = Math.floor(state.player.cooldown*0.8) },
    { name:'ウィンドステップ', desc:'移動速度↑', rarity:'common', effect:()=> state.player.speed = Math.round(state.player.speed*1.3) },
    { name:'ヒーリングポーション', desc:'HPを50回復', rarity:'common', effect:()=> state.player.hp = Math.min(state.player.maxHp, state.player.hp+50) },
    { name:'ソードマスター', desc:'攻撃力↑↑↑', rarity:'rare', effect:()=> state.player.damage = Math.round(state.player.damage*1.6) },
    { name:'フラッシュストライク', desc:'攻撃速度↑↑↑', rarity:'rare', effect:()=> state.player.cooldown = Math.floor(state.player.cooldown*0.6) },
    { name:'エアダッシュ', desc:'移動速度↑↑↑', rarity:'rare', effect:()=> state.player.speed = Math.round(state.player.speed*1.7) }
  ];

  function selectWeighted(count){
    const weights = { common:0.5, rare:0.3, epic:0.15, legendary:0.05 };
    const pool = UPGRADES.slice(); const out=[];
    for(let i=0;i<count && pool.length;i++){
      const total = pool.reduce((s,u)=>s+weights[u.rarity],0);
      let r = Math.random()*total; let pick=0;
      for(let j=0;j<pool.length;j++){ r -= weights[pool[j].rarity]; if(r<=0){ pick=j; break; } }
      out.push(pool.splice(pick,1)[0]);
    }
    return out;
  }

  function showLevelUp(){ state.gs='levelUp'; els.levelUp.classList.remove('hidden'); els.upgrades.innerHTML='';
    const options = selectWeighted(3);
    options.forEach(up=>{
      const card = document.createElement('div');
      card.className='upgrade-card';
      card.innerHTML = `<div class=\"name\">${up.name}</div><div class=\"desc\">${typeof up.desc==='function'?up.desc():up.desc}</div>`;
      card.onclick = ()=>{ up.effect();
        // 既存項目をLV加算
        const descText = (typeof up.desc==='function'?up.desc():up.desc);
        const existing = state.acquiredUpgrades.find(u=>u.name===up.name);
        if (existing) {
          existing.lv = (existing.lv||1)+1;
        } else {
          state.acquiredUpgrades.push({ name: up.name, desc: descText, lv: 1 });
        }
        renderAcquiredUpgrades();
        els.levelUp.classList.add('hidden'); state.gs='playing'; };
      els.upgrades.appendChild(card);
    });
  }

  function renderAcquiredUpgrades(){
    if (!els.acquiredList) return;
    els.acquiredList.innerHTML = '';
    if (state.acquiredUpgrades.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'まだアップグレードを取得していません';
      empty.style.opacity = '.8';
      els.acquiredList.appendChild(empty);
      return;
    }
    state.acquiredUpgrades.forEach(u=>{
      const item = document.createElement('div');
      item.className = 'acquired-upgrade-item';
      const lv = u.lv || 1;
      item.innerHTML = `<div><div class=\"name\">${u.name}</div><div class=\"desc\">${u.desc}</div></div><div class=\"lv\">LV ${lv}</div>`;
      els.acquiredList.appendChild(item);
    });
  }

  // スポーン
  let spawnTimer = 0, baseSpawn = 2500;
  function spawnEnemies(dt){
    spawnTimer += dt * 1000;
    const minInterval = 500;
    const interval = Math.max(minInterval, baseSpawn - state.time * 10 - (state.level - 1) * 100);
    if (spawnTimer >= interval) {
      spawnTimer = 0;
      // 画面外スポーン
      const camX = state.camera.x, camY = state.camera.y;
      const vw = canvas.width, vh = canvas.height;
      const margin = 120; // 画面から少し離す
      const sides = [];
      if (camY - margin >= 0) sides.push('top');
      if (camX + vw + margin <= state.world.width) sides.push('right');
      if (camY + vh + margin <= state.world.height) sides.push('bottom');
      if (camX - margin >= 0) sides.push('left');
      let side = sides.length ? sides[Math.floor(Math.random() * sides.length)] : null;
      let x, y;
      if (side) {
        switch (side) {
          case 'top':
            y = camY - margin;
            x = camX + Math.random() * vw;
            break;
          case 'right':
            x = camX + vw + margin;
            y = camY + Math.random() * vh;
            break;
          case 'bottom':
            y = camY + vh + margin;
            x = camX + Math.random() * vw;
            break;
          case 'left':
            x = camX - margin;
            y = camY + Math.random() * vh;
            break;
        }
      } else {
        // フォールバック：ワールド内ランダムで画面外を選ぶ
        let attempts = 0;
        do {
          x = Math.random() * state.world.width;
          y = Math.random() * state.world.height;
          attempts++;
        } while (
          attempts < 20 &&
          x >= camX && x <= camX + vw && y >= camY && y <= camY + vh
        );
      }
      x = Math.max(32, Math.min(state.world.width - 32, x));
      y = Math.max(32, Math.min(state.world.height - 32, y));
      state.enemies.push(new Enemy(x, y));
    }
  }

  // UI更新
  function updateUI(){ if(!state.player) return; els.hpFill.style.width = `${(state.player.hp/state.player.maxHp)*100}%`; els.hpText.textContent = `${Math.max(0,Math.floor(state.player.hp))}/${state.player.maxHp}`; els.level.textContent = state.level; els.expFill.style.width = `${(state.exp/state.expToNext)*100}%`;
    const m = Math.floor(state.time/60), s=Math.floor(state.time%60); els.timer.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; els.score.textContent = state.score; }

  // 背景
  function drawBackground(){ if(!groundImg.complete) return; const t=state.world.tile; const sx=Math.floor(state.camera.x/t)*t, sy=Math.floor(state.camera.y/t)*t; const ex=Math.ceil((state.camera.x+canvas.width)/t)*t, ey=Math.ceil((state.camera.y+canvas.height)/t)*t; for(let x=sx;x<ex;x+=t){ for(let y=sy;y<ey;y+=t){ ctx.drawImage(groundImg, x-state.camera.x, y-state.camera.y, t, t); } } }

  // メインループ
  function loop(now){ const dt = Math.min(0.05,(now-state.last)/1000); state.last=now; if(state.gs==='playing'){ state.time += dt; state.player.update(dt); spawnEnemies(dt); for(let i=state.enemies.length-1;i>=0;i--) state.enemies[i].update(dt); for(let i=state.projectiles.length-1;i>=0;i--){ const p=state.projectiles[i]; p.update(dt); if(p.remove) state.projectiles.splice(i,1);} // カメラ
      state.camera.x = state.player.x - canvas.width/2; state.camera.y = state.player.y - canvas.height/2; state.camera.x = Math.max(0, Math.min(state.world.width - canvas.width, state.camera.x)); state.camera.y = Math.max(0, Math.min(state.world.height - canvas.height, state.camera.y)); updateUI(); }
    // 描画
    ctx.clearRect(0,0,canvas.width,canvas.height); drawBackground(); if(state.player) state.player.render(); state.enemies.forEach(e=>e.render()); state.projectiles.forEach(p=>p.render()); requestAnimationFrame(loop); }

  // 画面操作
  els.startBtn.onclick = ()=>{ startGame(); };
  els.pauseBtn.onclick = ()=>{ if(state.gs==='playing'){ state.gs='paused'; els.pause.classList.remove('hidden'); renderAcquiredUpgrades(); } };
  els.resumeBtn.onclick = ()=>{ if(state.gs==='paused'){ state.gs='playing'; els.pause.classList.add('hidden'); } };
  els.backBtn.onclick = ()=>{ state.gs='start'; els.pause.classList.add('hidden'); resetAndTitle(); };
  els.restartBtn.onclick = ()=>{ resetAndTitle(); startGame(); };

  function resetCore(){ state.time=0; state.score=0; state.level=1; state.exp=0; state.expToNext=100; state.enemies.length=0; state.projectiles.length=0; const cx=state.world.width/2, cy=state.world.height/2; state.player=new Player(cx,cy); state.camera.x=cx-canvas.width/2; state.camera.y=cy-canvas.height/2; }
  function startGame(){ resetCore(); state.gs='playing'; els.start.classList.add('hidden'); els.gameOver.classList.add('hidden'); els.levelUp.classList.add('hidden'); els.pause.classList.add('hidden'); }
  function resetAndTitle(){ resetCore(); els.start.classList.remove('hidden'); els.gameOver.classList.add('hidden'); els.levelUp.classList.add('hidden'); }

  // ゲームオーバー（簡易）
  function checkGameOver(){ if(state.player.hp<=0 && state.gs!=='gameOver'){ state.gs='gameOver'; els.finalScore.textContent = state.score; const m=Math.floor(state.time/60), s=Math.floor(state.time%60); els.finalTime.textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; els.gameOver.classList.remove('hidden'); } }

  // フォーカス外で誤入力防止
  window.addEventListener('blur',()=>{ for(const k in keys) keys[k]=false; });

  if (groundImg.decode) groundImg.decode().catch(()=>{}).finally(()=>requestAnimationFrame(loop)); else { groundImg.onload=()=>requestAnimationFrame(loop); groundImg.onerror=()=>requestAnimationFrame(loop); }
})();

// ゲーム設定
const GAME_CONFIG = {
    playerCharacters: [
        { id: 1, name: 'キャラクター1', image: 'assets/images/players/player_1.png' },
        // 将来追加予定:
        // { id: 2, name: 'キャラクター2', image: 'assets/images/players/player_2.png' },
        // { id: 3, name: 'キャラクター3', image: 'assets/images/players/player_3.png' },
    ],
    selectedCharacter: 1 // デフォルトはキャラクター1
};

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // canvasサイズをウィンドウサイズに設定
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        this.gameState = 'start'; // start, playing, paused, gameOver, levelUp
        
        this.player = null;
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.pickups = [];
        this.particles = [];
        this.experienceOrbs = [];
        
        // オブジェクトプール（再利用）
        this.projectilePool = [];
        this.particlePool = [];
        
        this.gameTime = 0;
        this.score = 0;
        this.level = 1;
        this.experience = 0;
        this.experienceToNextLevel = 100;
        
        this.keys = {};
        this.lastTime = 0;
        this.pauseEnemiesUntil = 0;
        this.screenShake = 0;
        this.gameOverAnimationTime = 0;
        this.isGameOverPlaying = false;
        this.acquiredUpgrades = []; // 取得済みアップグレードの履歴
        this.animationFrameId = null;

        // マップサイズ設定
        this.mapWidth = 12800;  // キャンバスの10倍
        this.mapHeight = 9600;  // キャンバスの10倍

        // カメラシステムの初期化
        this.camera = new CameraSystem(this.canvas, this.mapWidth, this.mapHeight);

        // オブジェクトプールの初期化
        this.projectilePool = new ProjectilePool();
        this.particlePool = new ParticlePool();
        this.experienceOrbPool = new ExperienceOrbPool();

        // LODシステムの初期化
        this.lodSystem = new LODSystem();

        // WebGLレンダラーの初期化
        this.renderer = new WebGLRenderer(this.canvas);

        // 物理演算ワーカーの初期化
        this.physicsWorker = new Worker('physics-worker.js');
        this.setupPhysicsWorker();

        
        
        this.upgrades = [
            // コモンアップグレード（基本強化）
            {
                name: 'ブレードマスタリー',
                description: '攻撃力↑',
                rarity: 'common',
                effect: () => this.player.damage *= 1.25
            },
            {
                name: 'スウィフトハンド', 
                description: '攻撃速度↑',
                rarity: 'common',
                effect: () => this.player.attackCooldown *= 0.8
            },
            {
                name: 'ウィンドステップ',
                description: '移動速度↑',
                rarity: 'common',
                effect: () => this.player.speed *= 1.3
            },
            {
                name: 'バイタリティブースト',
                description: '最大HP↑',
                rarity: 'common',
                effect: () => {
                    this.player.maxHp += 25;
                    this.player.hp += 25;
                }
            },
            {
                name: 'イーグルアイ',
                description: '射程範囲↑',
                rarity: 'common',
                effect: () => this.player.attackRange *= 1.3
            },
            {
                name: 'ヒーリングポーション',
                description: '魔法の薬でHPが50回復',
                rarity: 'common',
                effect: () => this.player.heal(50)
            },
            
            // レアアップグレード（上位強化）
            {
                name: 'ソードマスター',
                description: '攻撃力↑↑↑',
                rarity: 'rare',
                effect: () => this.player.damage *= 1.6
            },
            {
                name: 'フラッシュストライク',
                description: '攻撃速度↑↑↑',
                rarity: 'rare',
                effect: () => this.player.attackCooldown *= 0.6
            },
            {
                name: 'エアダッシュ',
                description: '移動速度↑↑↑',
                rarity: 'rare',
                effect: () => this.player.speed *= 1.7
            },
            {
                name: 'ハートフォティファイ',
                description: '最大HP↑↑↑',
                rarity: 'rare',
                effect: () => {
                    this.player.maxHp += 60;
                    this.player.hp += 60;
                }
            },
            {
                name: 'スナイパーサイト',
                description: '射程範囲↑↑↑',
                rarity: 'rare',
                effect: () => this.player.attackRange *= 1.7
            },
            
            // エピックアップグレード（最上位強化）
            {
                name: 'グランドマスター',
                description: '攻撃力↑↑↑↑↑',
                rarity: 'epic',
                effect: () => this.player.damage *= 2.0
            },
            {
                name: 'サンダーストライク',
                description: '攻撃速度↑↑↑↑↑',
                rarity: 'epic',
                effect: () => this.player.attackCooldown *= 0.4
            },
            {
                name: 'ライトニングステップ',
                description: '移動速度↑↑↑↑↑',
                rarity: 'epic',
                effect: () => this.player.speed *= 2.2
            },
            {
                name: 'タイタンハート',
                description: '最大HP↑↑↑↑↑',
                rarity: 'epic',
                effect: () => {
                    this.player.maxHp += 120;
                    this.player.hp += 120;
                }
            },
            {
                name: 'ホークアイマスタリー',
                description: '射程範囲↑↑↑↑↑',
                rarity: 'epic',
                effect: () => this.player.attackRange *= 2.2
            },
            {
                name: 'マルチキャスト',
                description: () => `斜め方向に弾が2発追加 (${this.player.multiCastLevel}/3レベル)`,
                rarity: 'rare',
                effect: () => {
                    if (this.player.multiCastLevel < 3) {
                        this.player.multiCastLevel++;
                    }
                },
                isMaxed: () => this.player.multiCastLevel >= 3
            },
            {
                name: 'ピアッシングブレイド',
                description: () => `貫通数+1 (${this.player.piercingLevel}/5レベル)`,
                rarity: 'rare',
                effect: () => {
                    if (this.player.piercingLevel < 5) {
                        this.player.piercingLevel++;
                        this.player.piercing = true; // 貫通を有効化
                    }
                },
                isMaxed: () => this.player.piercingLevel >= 5
            },
            {
                name: 'ホーミングスペル',
                description: '発射0.5秒後に最も近い敵を自動追尾',
                rarity: 'rare',
                effect: () => {
                    this.player.homing = true;
                    this.player.hasHoming = true;
                },
                isMaxed: () => this.player.hasHoming
            },
            {
                name: 'エクスプロージョン',
                description: '攻撃時に周囲の敵にもダメージ',
                rarity: 'epic',
                effect: () => this.player.areaAttack = true
            },
            {
                name: 'バーサーカーモード',
                description: '攻撃速度が50%向上',
                rarity: 'epic',
                effect: () => this.player.attackCooldown *= 0.5
            },
            {
                name: 'タイタンフォース',
                description: '投射物のサイズと威力が倍増',
                rarity: 'epic',
                effect: () => {
                    this.player.projectileSize *= 2;
                    this.player.damage *= 1.5;
                }
            },
            {
                name: 'ヴァンパイアファング',
                description: () => `敵撃破時の回復+1 (${this.player.vampiricLevel}/10レベル)`,
                rarity: 'rare',
                effect: () => {
                    if (this.player.vampiricLevel < 10) {
                        this.player.vampiricLevel++;
                        this.player.vampiric = true; // ヴァンパイア効果を有効化
                    }
                },
                isMaxed: () => this.player.vampiricLevel >= 10
            },
            {
                name: 'プロテクションオーラ',
                description: '一定時間無敵状態',
                rarity: 'epic',
                effect: () => {
                    this.player.shield = true;
                    this.player.shieldTime = 5000;
                }
            },
            {
                name: 'マグネティックオーラ',
                description: () => `経験値収集範囲+50 (${this.player.magnetismLevel}/3レベル)`,
                rarity: 'rare',
                effect: () => {
                    if (this.player.magnetismLevel < 3) {
                        this.player.magnetismLevel++;
                        this.player.magnetism = true; // マグネティック効果を有効化
                    }
                },
                isMaxed: () => this.player.magnetismLevel >= 3
            },
            {
                name: 'スプリットブラスト',
                description: '投射物が敵に当たると3つに分裂',
                rarity: 'legendary',
                effect: () => this.player.splitting = true
            },
            {
                name: 'フロストタッチ',
                description: '攻撃が敵の動きを遅くする',
                rarity: 'rare',
                effect: () => this.player.freezing = true
            },
            {
                name: 'マルチプルサルヴォ',
                description: () => `同時発射数+1 (${this.player.multiShot}/5発)`,
                rarity: 'rare',
                effect: () => {
                    if (this.player.multiShot < 5) {
                        this.player.multiShot++;
                    }
                },
                isMaxed: () => this.player.multiShot >= 5
            },
            {
                name: 'エンジェルブレッシング',
                description: 'HPを最大まで回復',
                rarity: 'epic',
                effect: () => this.player.hp = this.player.maxHp
            },
            {
                name: 'ナレッジハンター',
                description: '経験値獲得量が50%増加',
                rarity: 'rare',
                effect: () => this.player.expMultiplier = (this.player.expMultiplier || 1) * 1.5
            }
        ];
        
        // デバッグモード
        this.debugMode = null;
        
        // マップサイズ設定
        this.mapWidth = 12800;  // キャンバスの10倍
        this.mapHeight = 9600;  // キャンバスの10倍

        // カメラシステムの初期化
        this.camera = new CameraSystem(this.canvas, this.mapWidth, this.mapHeight);

        // オブジェクトプールの初期化
        this.projectilePool = new ProjectilePool();
        this.particlePool = new ParticlePool();
        this.experienceOrbPool = new ExperienceOrbPool();

        // LODシステムの初期化
        this.lodSystem = new LODSystem();

        // WebGLレンダラーの初期化
        this.renderer = new WebGLRenderer(this.canvas);

        // 物理演算ワーカーの初期化
        this.physicsWorker = new Worker('physics-worker.js');
        this.setupPhysicsWorker();
        
        // 地面タイル画像の読み込み
        this.groundTileImage = new Image();
        this.groundTileImage.src = 'assets/images/backgrounds/field_1.png';
        this.groundTileImageLoaded = false;
        this.groundTileImage.onload = () => {
            this.groundTileImageLoaded = true;
        };
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.setupUI();
        
        // デバッグモードの初期化
        this.debugMode = new DebugMode(this);
        
        // 画像の読み込み
        this.loadImages();
        
        this.gameLoop();
    }
    
    loadImages() {
        // 地面タイル画像の読み込み
        this.groundTileImage = new Image();
        this.groundTileImage.src = 'assets/images/backgrounds/field_1.png';
        this.groundTileImageLoaded = false;
        this.groundTileImage.onload = () => {
            this.groundTileImageLoaded = true;
            console.log('地面タイル画像が読み込まれました');
        };
        this.groundTileImage.onerror = () => {
            console.error('地面タイル画像の読み込みに失敗しました');
        };
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            this.keys[key] = true;
            console.log(`Key down: ${key}`);
        });
        
        document.addEventListener('keyup', (e) => {
            const key = e.key.toLowerCase();
            this.keys[key] = false;
            console.log(`Key up: ${key}`);
        });
        
        document.getElementById('start-button').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('restart-button').addEventListener('click', () => {
            this.startGame();
        });
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setupUI() {
        // イベントリスナーの設定
        document.getElementById('start-button').addEventListener('click', () => this.startGame());
        document.getElementById('restart-button').addEventListener('click', () => this.startGame());
        document.getElementById('continue-button').addEventListener('click', () => this.continueGame());
        document.getElementById('pause-button').addEventListener('click', () => this.pauseGame());
        document.getElementById('resume-button').addEventListener('click', () => this.resumeGame());
        document.getElementById('back-to-title-button').addEventListener('click', () => this.backToTitle());
        
        // 初期状態では一時停止ボタンを非表示
        document.getElementById('pause-button').style.display = 'none';
    }
    
    startGame() {
        this.gameState = 'playing';
        this.resetGame();
        
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('level-up-screen').classList.add('hidden');
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('pause-button').style.display = 'block';
    }
    
    resetGame() {
        this.gameTime = 0;
        this.score = 0;
        this.level = 1;
        this.experience = 0;
        this.experienceToNextLevel = 100;
        this.pauseEnemiesUntil = 0;
        this.isGameOverPlaying = false;
        this.gameOverAnimationTime = 0;
        this.acquiredUpgrades = [];

        this.map = new MapGenerator(this.mapWidth, this.mapHeight);
        
        const startX = this.mapWidth / 2;
        const startY = this.mapHeight / 2;
        this.player = new Player(startX, startY, this);
        
        this.camera.follow(this.player);
        this.camera.x = this.player.x - this.canvas.width / 2;
        this.camera.y = this.player.y - this.canvas.height / 2;
        this.camera.targetX = this.camera.x;
        this.camera.targetY = this.camera.y;
        
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.pickups = [];
        this.particles = [];
        this.experienceOrbs = [];
    }
    
    pauseGame() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            this.showPauseScreen();
        }
    }
    
    resumeGame() {
        if (this.gameState === 'paused') {
            this.gameState = 'playing';
            document.getElementById('pause-screen').classList.add('hidden');
        }
    }
    
    backToTitle() {
        this.gameState = 'start';
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('pause-button').style.display = 'none';
        document.getElementById('start-screen').classList.remove('hidden');
    }
    
    saveGameState() {
        // ゲーム状態を保存
        this.savedState = {
            level: this.level,
            experience: this.experience,
            score: this.score,
            gameTime: this.gameTime,
            acquiredUpgrades: [...this.acquiredUpgrades],
            playerState: {
                damage: this.player ? this.player.damage : 25,
                attackCooldown: this.player ? this.player.attackCooldown : 500,
                projectileCount: this.player ? this.player.projectileCount : 1,
                projectileSize: this.player ? this.player.projectileSize : 1,
                projectileSpeed: this.player ? this.player.projectileSpeed : 1,
                attackRange: this.player ? this.player.attackRange : 800,
                                       piercing: this.player ? this.player.piercing : false,
                       piercingLevel: this.player ? this.player.piercingLevel : 0,
                homing: this.player ? this.player.homing : false,
                areaAttack: this.player ? this.player.areaAttack : false,
                                       vampiric: this.player ? this.player.vampiric : false,
                       vampiricLevel: this.player ? this.player.vampiricLevel : 0,
                                       magnetism: this.player ? this.player.magnetism : false,
                       magnetismLevel: this.player ? this.player.magnetismLevel : 0,
                splitting: this.player ? this.player.splitting : false,
                freezing: this.player ? this.player.freezing : false,
                multiShot: this.player ? this.player.multiShot : 1,
                multiCastLevel: this.player ? this.player.multiCastLevel : 0,
                hasHoming: this.player ? this.player.hasHoming : false,
                expMultiplier: this.player ? this.player.expMultiplier : 1
            }
        };
    }
    
    continueGame() {
        if (!this.savedState) {
            // 保存状態がない場合は新規ゲーム
            this.startGame();
            return;
        }
        
        // ゲーム状態を復元
        this.gameState = 'playing';
        this.level = this.savedState.level;
        this.experience = this.savedState.experience;
        this.score = this.savedState.score;
        this.gameTime = this.savedState.gameTime;
        this.acquiredUpgrades = [...this.savedState.acquiredUpgrades];
        this.pauseEnemiesUntil = 0;
        this.isGameOverPlaying = false;
        this.gameOverAnimationTime = 0;
        
        // マップを生成
        this.map = new MapGenerator(this.mapWidth, this.mapHeight);
        
        // プレイヤーをマップ中央に配置
        const startX = this.mapWidth / 2;
        const startY = this.mapHeight / 2;
        this.player = new Player(startX, startY, this);
        
        // カメラをプレイヤーに合わせる
        this.camera.follow(this.player);
        this.player.hp = this.player.maxHp; // フルHPで復活
        // カメラの位置を即座に更新
        this.camera.x = this.player.x - this.canvas.width / 2;
        this.camera.y = this.player.y - this.canvas.height / 2;
        this.camera.targetX = this.camera.x;
        this.camera.targetY = this.camera.y;
        
        // プレイヤーの能力を復元
        const playerState = this.savedState.playerState;
        this.player.damage = playerState.damage;
        this.player.attackCooldown = playerState.attackCooldown;
        this.player.projectileCount = playerState.projectileCount;
        this.player.projectileSize = playerState.projectileSize;
        this.player.projectileSpeed = playerState.projectileSpeed;
        this.player.attackRange = playerState.attackRange;
        this.player.piercing = playerState.piercing;
        this.player.homing = playerState.homing;
        this.player.areaAttack = playerState.areaAttack;
        this.player.vampiric = playerState.vampiric;
        this.player.magnetism = playerState.magnetism;
        this.player.splitting = playerState.splitting;
        this.player.freezing = playerState.freezing;
        this.player.multiShot = playerState.multiShot;
        this.player.multiCastLevel = playerState.multiCastLevel;
        this.player.hasHoming = playerState.hasHoming;
        this.player.expMultiplier = playerState.expMultiplier;
        this.player.piercingLevel = playerState.piercingLevel;
        this.player.vampiricLevel = playerState.vampiricLevel;
        this.player.magnetismLevel = playerState.magnetismLevel;
        
        // 敵とプロジェクタイルは初期化
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.pickups = [];
        this.particles = [];
        this.experienceOrbs = [];
        
        // 画面を切り替え
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('level-up-screen').classList.add('hidden');
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('pause-button').style.display = 'block';
        
        this.gameLoop();
    }
    
    showPauseScreen() {
        // 現在の統計情報を更新
        document.getElementById('pause-level').textContent = this.level;
        
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('pause-time').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        document.getElementById('pause-score').textContent = this.score;
        
        // 取得済みアップグレードを表示
        this.displayAcquiredUpgrades();
        
        document.getElementById('pause-screen').classList.remove('hidden');
    }
    
    displayAcquiredUpgrades() {
        const upgradesList = document.getElementById('upgrades-list');
        upgradesList.innerHTML = '';
        
        if (this.acquiredUpgrades.length === 0) {
            upgradesList.innerHTML = '<p style="color: #ccc; text-align: center; grid-column: 1/-1;">まだアップグレードを取得していません</p>';
            return;
        }
        
        this.acquiredUpgrades.forEach(upgrade => {
            const upgradeElement = document.createElement('div');
            upgradeElement.className = 'acquired-upgrade';
            
            const description = typeof upgrade.description === 'function' 
                ? upgrade.description() 
                : upgrade.description;
            
            upgradeElement.innerHTML = `
                <div class="acquired-upgrade-name">${upgrade.name}</div>
                <div class="acquired-upgrade-description">${description}</div>
            `;
            
            upgradesList.appendChild(upgradeElement);
        });
    }
    
    gameLoop(currentTime = 0) {
        if (this.gameState === 'paused' || this.gameState === 'gameOver') {
            // requestAnimationFrame((time) => this.gameLoop(time));
            return;
        }

        const deltaTime = Math.max(0, currentTime - this.lastTime);
        this.lastTime = currentTime;
        
        this.update(deltaTime);
        this.render();

        requestAnimationFrame((time) => this.gameLoop(time));
    }
    
    stopLoop() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    update(deltaTime) {
        if (this.gameState !== 'playing' || !this.player) {
            return;
        }

        this.gameTime += deltaTime;
        
        let playerDx = 0;
        let playerDy = 0;

        // プレイヤー更新
        if (this.player && !this.isGameOverPlaying) {
            const canMove = this.gameState === 'playing';
            const canAttack = this.gameState === 'playing';
            
            const moveVector = this.player.update(deltaTime, canMove ? this.keys : {}, this.enemies, canAttack);
            playerDx = moveVector.dx;
            playerDy = moveVector.dy;

            // メインスレッド側でも確実に移動を反映（ワーカー非依存のフォールバック）
            const moveX = playerDx * this.player.speed * (deltaTime / 1000);
            const moveY = playerDy * this.player.speed * (deltaTime / 1000);
            if (!Number.isNaN(moveX) && !Number.isNaN(moveY)) {
                this.player.x += moveX;
                this.player.y += moveY;
            }
        }

        // カメラの更新
        if (this.player) {
            this.camera.follow(this.player);
        }

        // パーティクル更新
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(deltaTime);
            if (this.particles[i].shouldRemove) {
                this.particles.splice(i, 1);
            }
        }
        
        // 経験値オーブ更新
        for (let i = this.experienceOrbs.length - 1; i >= 0; i--) {
            if (this.experienceOrbs[i].update(deltaTime, this.player)) {
                this.addExperience(this.experienceOrbs[i].value);
                this.experienceOrbs.splice(i, 1);
            }
        }
        
        // ゲームプレイ中のみの更新
        if (this.gameState === 'playing' && !this.isGameOverPlaying) {
            // 敵スポーン
            this.spawnEnemies(deltaTime);
            
            // 物理演算の更新
            this.physicsWorker.postMessage({
                type: 'update',
                data: {
                    player: {
                        x: this.player.x,
                        y: this.player.y,
                        radius: this.player.radius,
                        // プレイヤー移動はメインスレッドで適用済み。ワーカーでは0扱い
                        dx: 0,
                        dy: 0,
                        speed: this.player.speed
                    },
                    enemies: this.enemies.map(e => ({
                        id: e.id,
                        x: e.x,
                        y: e.y,
                        radius: e.radius,
                        hp: e.hp,
                        speed: e.speed
                    })),
                    projectiles: this.projectiles.map(p => ({
                        id: p.id,
                        x: p.x,
                        y: p.y,
                        radius: p.radius,
                        damage: p.damage,
                        piercing: p.piercing,
                        piercingLevel: p.piercingLevel,
                        piercingCount: p.piercingCount,
                        dirX: p.dirX,
                        dirY: p.dirY,
                        speed: p.speed
                    })),
                    deltaTime
                }
            });
            
            // ゲームオーバー判定
            if (this.player && this.player.hp <= 0 && !this.isGameOverPlaying) {
                this.startGameOverAnimation();
            }
        }
        
        // ゲームオーバーアニメーション更新
        if (this.isGameOverPlaying) {
            this.updateGameOverAnimation(deltaTime);
        }
        
        // UI更新
        this.updateUI();
    }
    
    render() {
        // 画面をクリア
        this.renderer.clear([0.06, 0.2, 0.38, 1.0]); // #0f3460

        // カメラ変換を適用
        this.camera.apply(this.ctx);

        // 背景描画
        this.drawBackground();

        // 画面震動効果
        let shakeX = 0, shakeY = 0;
        if (this.screenShake > 0) {
            const intensity = Math.min(this.screenShake / 100, 3);
            shakeX = (Math.random() - 0.5) * intensity * 8;
            shakeY = (Math.random() - 0.5) * intensity * 8;
            this.screenShake -= 16;
        }
        
        this.ctx.save();
        this.ctx.translate(shakeX, shakeY);

        // パーティクル描画（背景）
        this.particles.forEach(particle => {
            if (this.camera.isInView(particle.x, particle.y)) {
                const lodLevel = this.lodSystem.calculateLOD(
                    particle.x, particle.y,
                    this.player.x, this.player.y
                );
                const settings = this.lodSystem.getRenderSettings(lodLevel);
                particle.render(this.ctx, settings);
            }
        });

        // 投射物描画
        this.projectiles.forEach(projectile => {
            if (this.camera.isInView(projectile.x, projectile.y)) {
                const lodLevel = this.lodSystem.calculateLOD(
                    projectile.x, projectile.y,
                    this.player.x, this.player.y
                );
                const settings = this.lodSystem.getRenderSettings(lodLevel);
                projectile.render(this.ctx, settings);
            }
        });

        // 敵の弾丸描画
        this.enemyProjectiles.forEach(projectile => {
            if (this.camera.isInView(projectile.x, projectile.y)) {
                const lodLevel = this.lodSystem.calculateLOD(
                    projectile.x, projectile.y,
                    this.player.x, this.player.y
                );
                const settings = this.lodSystem.getRenderSettings(lodLevel);
                projectile.render(this.ctx, settings);
            }
        });

        // 敵描画
        this.enemies.forEach(enemy => {
            if (this.camera.isInView(enemy.x, enemy.y)) {
                const lodLevel = this.lodSystem.calculateLOD(
                    enemy.x, enemy.y,
                    this.player.x, this.player.y
                );
                const settings = this.lodSystem.getRenderSettings(lodLevel);
                enemy.render(this.ctx, settings);
            }
        });

        // 経験値オーブ描画
        this.experienceOrbs.forEach(orb => {
            if (this.camera.isInView(orb.x, orb.y)) {
                const lodLevel = this.lodSystem.calculateLOD(
                    orb.x, orb.y,
                    this.player.x, this.player.y
                );
                const settings = this.lodSystem.getRenderSettings(lodLevel);
                orb.render(this.ctx, settings);
            }
        });

        // プレイヤー描画
        if (this.player) {
            this.player.render(this.ctx);
        }

        this.ctx.restore();
    }
    
    drawBackground() {
        if (this.map) {
            // マップを描画
            this.map.render(this.ctx, this.camera, this.groundTileImageLoaded ? this.groundTileImage : null);
        } else {
            // マップがない場合はシンプルな背景を描画
            if (this.groundTileImageLoaded) {
                // タイル画像を使用した背景描画
                const img = this.groundTileImage;
                const originalTileWidth = img.width || 64;
                const originalTileHeight = img.height || 64;
                
                // タイルサイズを小さく設定（高解像度画像用）
                const scale = 1.5;
                
                const tileWidth = originalTileWidth * scale;
                const tileHeight = originalTileHeight * scale;
                
                // カメラの表示範囲に基づいてタイルを描画
                const startX = Math.floor(this.camera.x / tileWidth) * tileWidth;
                const startY = Math.floor(this.camera.y / tileHeight) * tileHeight;
                const endX = Math.ceil((this.camera.x + this.canvas.width) / tileWidth) * tileWidth;
                const endY = Math.ceil((this.camera.y + this.canvas.height) / tileHeight) * tileHeight;
                
                for (let x = startX; x < endX; x += tileWidth) {
                    for (let y = startY; y < endY; y += tileHeight) {
                        // マップの境界内のみ描画
                        if (x >= 0 && x < this.mapWidth && y >= 0 && y < this.mapHeight) {
                            this.ctx.drawImage(img, x, y, tileWidth, tileHeight);
                        }
                    }
                }
            } else {
                // デフォルト背景（フォールバック）
                const gridSize = 50;
                this.ctx.strokeStyle = 'rgba(74, 144, 226, 0.1)';
                this.ctx.lineWidth = 1;
                
                // カメラの表示範囲に基づいてグリッドを描画
                const startX = Math.floor(this.camera.x / gridSize) * gridSize;
                const startY = Math.floor(this.camera.y / gridSize) * gridSize;
                const endX = Math.ceil((this.camera.x + this.canvas.width) / gridSize) * gridSize;
                const endY = Math.ceil((this.camera.y + this.canvas.height) / gridSize) * gridSize;
                
                for (let x = startX; x < endX; x += gridSize) {
                    if (x >= 0 && x < this.mapWidth) {
                        this.ctx.beginPath();
                        this.ctx.moveTo(x, Math.max(0, startY));
                        this.ctx.lineTo(x, Math.min(this.mapHeight, endY));
                        this.ctx.stroke();
                    }
                }
                
                for (let y = startY; y < endY; y += gridSize) {
                    if (y >= 0 && y < this.mapHeight) {
                        this.ctx.beginPath();
                        this.ctx.moveTo(Math.max(0, startX), y);
                        this.ctx.lineTo(Math.min(this.mapWidth, endX), y);
                        this.ctx.stroke();
                    }
                }
            }
        }
    }
    
    spawnEnemies(deltaTime) {
        // レベルと時間に応じてスポーン頻度を調整（敵数制限を考慮）
        const gameTimeSeconds = this.gameTime / 1000;
        const levelBonus = (this.level - 1) * 100; // レベルによるスポーン頻度増加
        let baseSpawnRate = 3000; // 基本スポーン間隔（より緩やか）
        
        // デバッグモードのスポーン倍率適用
        if (this.debugMode && this.debugMode.enabled) {
            baseSpawnRate /= this.debugMode.settings.enemySpawnMultiplier;
        }
        
        const spawnRateDecrease = Math.min(gameTimeSeconds * 20 + levelBonus, 1000); // 緩やかな加速
        const spawnRate = Math.max(baseSpawnRate - spawnRateDecrease, 1000); // 最小間隔を高く設定
        
        if (Math.random() < deltaTime / spawnRate) {
            let x, y;
            let attempts = 0;
            let validSpawn = false;
            
            // 有効なスポーン位置を見つけるまで試行
            while (!validSpawn && attempts < 50) {
                if (this.camera && this.player) {
                    // カメラの視界外かつプレイヤーから一定距離にスポーン
                    const angle = Math.random() * Math.PI * 2;
                    const distance = 800 + Math.random() * 400; // プレイヤーから800-1200の距離（広いマップに対応）
                    
                    x = this.player.x + Math.cos(angle) * distance;
                    y = this.player.y + Math.sin(angle) * distance;
                    
                    // マップ内かつ壁の中でないことを確認
                    if (x > 0 && x < this.mapWidth && 
                        y > 0 && y < this.mapHeight &&
                        this.map && !this.map.checkWallCollision(x, y, 20)) {
                        validSpawn = true;
                    }
                } else {
                    // フォールバック：画面端からスポーン
                    const side = Math.floor(Math.random() * 4);
                    switch (side) {
                        case 0: // 上
                            x = Math.random() * this.canvas.width;
                            y = -50;
                            break;
                        case 1: // 右
                            x = this.canvas.width + 50;
                            y = Math.random() * this.canvas.height;
                            break;
                        case 2: // 下
                            x = Math.random() * this.canvas.width;
                            y = this.canvas.height + 50;
                            break;
                        case 3: // 左
                            x = -50;
                            y = Math.random() * this.canvas.height;
                            break;
                    }
                    validSpawn = true;
                }
                attempts++;
            }
            
            if (!validSpawn) {
                console.log('No valid spawn position found after', attempts, 'attempts');
                return; // 有効な位置が見つからない場合はスキップ
            }
            
            // 時間とレベルに基づく段階的な敵出現システム
            const gameMinutes = this.gameTime / 60000;
            let selectedEnemyClass = Enemy; // デフォルトはノーマル敵
            
            // 段階的な敵の解放
            const availableEnemies = [];
            
            // デバッグモードのフィルタリング
            if (!this.debugMode || !this.debugMode.enabled || this.debugMode.settings.enemyTypes.normal) {
                availableEnemies.push(Enemy); // ノーマル敵
            }
            
            // 2分経過 または レベル3 で高速敵解放
            if ((gameMinutes >= 2 || this.level >= 3) && 
                (!this.debugMode || !this.debugMode.enabled || this.debugMode.settings.enemyTypes.fast)) {
                availableEnemies.push(FastEnemy);
            }
            
            // 4分経過 または レベル5 でタンク敵解放
            if ((gameMinutes >= 4 || this.level >= 5) &&
                (!this.debugMode || !this.debugMode.enabled || this.debugMode.settings.enemyTypes.tank)) {
                availableEnemies.push(TankEnemy);
            }
            
            // 6分経過 または レベル7 でシューター敵解放
            if ((gameMinutes >= 6 || this.level >= 7) &&
                (!this.debugMode || !this.debugMode.enabled || this.debugMode.settings.enemyTypes.shooter)) {
                availableEnemies.push(ShooterEnemy);
            }
            
            // 利用可能な敵からランダム選択（ノーマル敵の出現率を高く保つ）
            if (availableEnemies.length === 1) {
                selectedEnemyClass = Enemy; // ノーマル敵のみ
            } else {
                const random = Math.random();
                if (random < 0.6) {
                    selectedEnemyClass = Enemy; // 60%でノーマル敵
                } else {
                    // 残り40%で他の敵をランダム選択
                    const otherEnemies = availableEnemies.slice(1);
                    selectedEnemyClass = otherEnemies[Math.floor(Math.random() * otherEnemies.length)];
                }
            }
            
            // availableEnemiesが空の場合は何もスポーンしない
            if (availableEnemies.length === 0) return;
            
            // 敵を生成
            const enemy = new selectedEnemyClass(x, y, gameTimeSeconds);
            
            // デバッグモードのレベル調整
            if (this.debugMode && this.debugMode.enabled) {
                const levelMultiplier = Math.pow(1.1, this.debugMode.settings.enemyLevel - 1);
                enemy.hp = Math.floor(enemy.hp * levelMultiplier);
                enemy.maxHp = Math.floor(enemy.maxHp * levelMultiplier);
                enemy.damage = Math.floor(enemy.damage * levelMultiplier);
            }
            
            // エリート敵の出現（8分経過 または レベル8以上）
            if ((gameMinutes >= 8 || this.level >= 8) && Math.random() < 0.05) {
                // エリート敵として強化（ノーマル敵は除く）
                if (selectedEnemyClass !== Enemy) {
                    enemy.hp = Math.floor(enemy.hp * 1.5);
                    enemy.maxHp = enemy.hp;
                    enemy.damage = Math.floor(enemy.damage * 1.3);
                    enemy.expValue = Math.floor(enemy.expValue * 2);
                    enemy.scoreValue = Math.floor(enemy.scoreValue * 2);
                    enemy.isElite = true;
                }
            }
            
            this.enemies.push(enemy);
            console.log('Enemy spawned:', enemy.constructor.name, 'at', x, y, 'total enemies:', this.enemies.length);
        }
    }
    
    checkCollisions() {
        // 投射物と敵の衝突（最適化）
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const projectile = this.projectiles[i];
            if (projectile.shouldRemove) continue;
            
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (this.isColliding(projectile, enemy) && !projectile.hitEnemies.has(enemy)) {
                    enemy.takeDamage(projectile.damage);
                    this.createParticles(projectile.x, projectile.y, '#f39c12', 4);
                    
                    // 冷凍効果
                    if (projectile.freezing) {
                        enemy.frozen = true;
                        enemy.frozenTime = 2000;
                        enemy.originalSpeed = enemy.speed;
                        enemy.speed *= 0.3;
                    }
                    
                    // 分裂弾
                    if (projectile.splitting) {
                        for (let i = 0; i < 3; i++) {
                            const angle = (Math.PI * 2 * i) / 3;
                            this.projectiles.push(new Projectile(
                                projectile.x,
                                projectile.y,
                                Math.cos(angle),
                                Math.sin(angle),
                                projectile.damage * 0.6,
                                this.player
                            ));
                        }
                    }
                    
                    // 貫通システム（レベルベース）
                    if (projectile.piercing && projectile.piercingLevel > 0) {
                        projectile.hitEnemies.add(enemy);
                        projectile.piercingCount++;
                        
                        // 貫通回数が上限に達したら弾を削除
                        if (projectile.piercingCount >= projectile.piercingLevel) {
                            projectile.shouldRemove = true;
                        }
                    } else {
                        projectile.shouldRemove = true;
                    }
                }
            }
        }
        
        // プレイヤーと敵の衝突（最適化）
        if (this.player && this.player.invulnerableTime <= 0) {
            for (let i = 0; i < this.enemies.length; i++) {
                const enemy = this.enemies[i];
                if (this.isColliding(this.player, enemy)) {
                    this.player.takeDamage(enemy.damage);
                    break; // 一度ダメージを受けたら終了
                }
            }
        }
    }
    
    checkEnemyProjectileCollisions() {
        if (!this.player || this.player.invulnerableTime > 0) return;
        
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const projectile = this.enemyProjectiles[i];
            if (this.isColliding(this.player, projectile)) {
                this.player.takeDamage(projectile.damage);
                this.createParticles(projectile.x, projectile.y, '#e74c3c', 4);
                this.enemyProjectiles.splice(i, 1);
                break; // 一度ダメージを受けたら終了
            }
        }
    }
    
    isColliding(obj1, obj2) {
        const dx = obj1.x - obj2.x;
        const dy = obj1.y - obj2.y;
        const distanceSq = dx * dx + dy * dy;
        const radiusSum = obj1.radius + obj2.radius;
        return distanceSq < radiusSum * radiusSum; // 平方根計算を削除
    }
    
    addExperience(amount) {
        this.experience += amount;
        if (this.experience >= this.experienceToNextLevel) {
            this.levelUp();
        }
    }
    
    levelUp() {
        this.level++;
        this.experience -= this.experienceToNextLevel;
        this.experienceToNextLevel = Math.floor(this.experienceToNextLevel * 1.2);
        
        this.gameState = 'levelUp';
        this.showLevelUpScreen();
    }
    
    showLevelUpScreen() {
        const container = document.getElementById('upgrades-container');
        container.innerHTML = '';
        
        // レアリティによる重み付け選択
        const selectedUpgrades = this.selectWeightedUpgrades(3);
        
        selectedUpgrades.forEach(upgrade => {
            const option = document.createElement('div');
            option.className = `upgrade-option rarity-${upgrade.rarity}`;
            const description = typeof upgrade.description === 'function' 
                ? upgrade.description() 
                : upgrade.description;
            
            option.innerHTML = `
                <div class="upgrade-title">${upgrade.name}</div>
                <div class="upgrade-description">${description}</div>
            `;
            option.addEventListener('click', () => {
                upgrade.effect();
                // アップグレード履歴に追加
                this.acquiredUpgrades.push({
                    name: upgrade.name,
                    description: upgrade.description
                });
                this.pauseEnemiesUntil = performance.now() + 500; // 0.5秒間敵を停止
                this.gameState = 'playing';
                document.getElementById('level-up-screen').classList.add('hidden');
            });
            container.appendChild(option);
        });
        
        document.getElementById('level-up-screen').classList.remove('hidden');
    }
    
    selectWeightedUpgrades(count) {
        const weights = {
            'common': 0.5,
            'rare': 0.3,
            'epic': 0.15,
            'legendary': 0.05
        };
        
        const selectedUpgrades = [];
        // 最大強化済みでないアップグレードのみ選択
        const availableUpgrades = this.upgrades.filter(upgrade => 
            !upgrade.isMaxed || !upgrade.isMaxed()
        );
        
        for (let i = 0; i < count && availableUpgrades.length > 0; i++) {
            const totalWeight = availableUpgrades.reduce((sum, upgrade) => sum + weights[upgrade.rarity], 0);
            let random = Math.random() * totalWeight;
            
            for (let j = 0; j < availableUpgrades.length; j++) {
                random -= weights[availableUpgrades[j].rarity];
                if (random <= 0) {
                    selectedUpgrades.push(availableUpgrades.splice(j, 1)[0]);
                    break;
                }
            }
        }
        
        return selectedUpgrades;
    }
    
    getRarityText(rarity) {
        const rarityTexts = {
            'common': 'コモン',
            'rare': 'レア',
            'epic': 'エピック',
            'legendary': 'レジェンダリー'
        };
        return rarityTexts[rarity] || 'コモン';
    }
    
    updateUI() {
        if (this.player) {
            document.getElementById('hp-text').textContent = `${Math.max(0, Math.floor(this.player.hp))}/${this.player.maxHp}`;
            document.getElementById('hp-fill').style.width = `${(this.player.hp / this.player.maxHp) * 100}%`;
        }
        
        document.getElementById('level').textContent = this.level;
        document.getElementById('exp-fill').style.width = `${(this.experience / this.experienceToNextLevel) * 100}%`;
        
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('timer').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        document.getElementById('score-value').textContent = this.score;
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('final-time').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        document.getElementById('final-score').textContent = this.score;
        
        document.getElementById('game-over-screen').classList.remove('hidden');
    }
    
    startGameOverAnimation() {
        // ゲーム状態を保存（継続再開用）
        this.saveGameState();
        
        this.isGameOverPlaying = true;
        this.gameOverAnimationTime = 0;
        // gameStateは'playing'のままでアニメーション中は制御
        
        // プレイヤーの死亡エフェクト
        if (this.player) {
            this.createPlayerDeathEffect();
        }
    }
    
    updateGameOverAnimation(deltaTime) {
        this.gameOverAnimationTime += deltaTime;
        
        // 1秒後にゲームオーバー画面を表示
        if (this.gameOverAnimationTime >= 1000) {
            this.finalizeGameOver();
        }
    }
    
    createPlayerDeathEffect() {
        if (this.player) {
            // 消滅演出の初期化
            this.player.isDissolving = true;
            this.player.dissolveTime = 0;
            this.player.dissolveParticles = [];
            
            // プレイヤーの体を構成するパーティクルを生成
            for (let i = 0; i < 60; i++) {
                const angle = Math.random() * Math.PI * 2;
                const radius = Math.random() * this.player.radius;
                const speed = 50 + Math.random() * 150;
                
                this.player.dissolveParticles.push({
                    x: this.player.x + Math.cos(angle) * radius,
                    y: this.player.y + Math.sin(angle) * radius,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    size: 2 + Math.random() * 4,
                    alpha: 1,
                    color: `hsl(${200 + Math.random() * 60}, 70%, ${50 + Math.random() * 30}%)`,
                    life: 1000 + Math.random() * 500
                });
            }
            
            // 爆発の衝撃波パーティクル
            for (let i = 0; i < 8; i++) {
                const angle = (Math.PI * 2 * i) / 8;
                const speed = 200 + Math.random() * 100;
                
                this.particles.push(new Particle(
                    this.player.x,
                    this.player.y,
                    Math.cos(angle) * speed,
                    Math.sin(angle) * speed,
                    '#ffffff'
                ));
            }
            
            // 多色の爆発パーティクル
            this.createParticles(this.player.x, this.player.y, '#4a90e2', 50);
            this.createParticles(this.player.x, this.player.y, '#f39c12', 40);
            this.createParticles(this.player.x, this.player.y, '#e74c3c', 30);
            this.createParticles(this.player.x, this.player.y, '#ffffff', 25);
            this.createParticles(this.player.x, this.player.y, '#9b59b6', 20);
            
            // 強い画面震動
            this.screenShake = 1200;
        }
    }
    
    finalizeGameOver() {
        // プレイヤーを消去
        this.player = null;
        
        // ゲーム状態をゲームオーバーに変更
        this.gameState = 'gameOver';
        this.isGameOverPlaying = false;
        
        // 通常のゲームオーバー処理
        const minutes = Math.floor(this.gameTime / 60000);
        const seconds = Math.floor((this.gameTime % 60000) / 1000);
        document.getElementById('final-time').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        document.getElementById('final-score').textContent = this.score;
        
        document.getElementById('game-over-screen').classList.remove('hidden');
        document.getElementById('pause-button').style.display = 'none';
    }
    
    createParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const speed = 50 + Math.random() * 100;
            this.particles.push(new Particle(
                x, y,
                Math.cos(angle) * speed,
                Math.sin(angle) * speed,
                color
            ));
        }
    }
    
    createExperienceOrbs(x, y, totalExp) {
        // 経験値オーブが多すぎる場合は生成しない
        if (this.experienceOrbs.length > 50) {
            // 直接経験値を付与
            this.addExperience(totalExp);
            return;
        }
        
        // 経験値を簡略化（細かい分割をやめる）
        if (totalExp >= 50) {
            this.experienceOrbs.push(new ExperienceOrb(x, y, totalExp, 'large'));
        } else if (totalExp >= 10) {
            this.experienceOrbs.push(new ExperienceOrb(x, y, totalExp, 'medium'));
        } else if (totalExp > 0) {
            this.experienceOrbs.push(new ExperienceOrb(x, y, totalExp, 'small'));
        }
    }
    
    createDeathParticles(x, y) {
        // パーティクルが多すぎる場合は生成しない
        if (this.particles.length > 100) {
            return;
        }
        
        // 敵の消滅エフェクト（数を減らして軽量化）
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 * i) / 6;
            const speed = 80 + Math.random() * 40;
            this.particles.push(new Particle(
                x, y,
                Math.cos(angle) * speed,
                Math.sin(angle) * speed,
                '#ff4444'
            ));
        }
    }
    
    // 画面内判定（カリング用）
    isInViewport(x, y, margin = 0) {
        return x >= -margin && 
               x <= this.canvas.width + margin && 
               y >= -margin && 
               y <= this.canvas.height + margin;
    }

    setupPhysicsWorker() {
        this.physicsWorker.onmessage = (e) => {
            const { type, data } = e.data;
            switch (type) {
                case 'updateComplete':
                    this.handlePhysicsUpdate(data);
                    break;
            }
        };

        // 物理演算ワーカーの初期化
        this.physicsWorker.postMessage({
            type: 'init',
            data: {
                mapWidth: this.mapWidth,
                mapHeight: this.mapHeight
            }
        });
    }

    handlePhysicsUpdate(data) {
        // データが存在しない場合は処理しない
        if (!data) {
            console.warn('Physics worker returned undefined data');
            return;
        }

        const { player, collisions = [], enemies = [], projectiles = [] } = data;

        // プレイヤーの状態更新
        if (this.player && player) {
            this.player.x = player.x;
            this.player.y = player.y;
        }

        // 衝突の処理
        collisions.forEach(collision => {
            if (!collision || !collision.projectile || !collision.enemy) return;
            
            const { projectile, enemy } = collision;
            const targetEnemy = this.enemies.find(e => e.id === enemy.id);
            const targetProjectile = this.projectiles.find(p => p.id === projectile.id);
            
            if (targetEnemy && targetProjectile) {
                targetEnemy.takeDamage(targetProjectile.damage);
                if (!targetProjectile.piercing || targetProjectile.piercingCount >= targetProjectile.piercingLevel) {
                    targetProjectile.shouldRemove = true;
                } else {
                    targetProjectile.piercingCount++;
                }
            }
        });

        // 敵の状態更新
        enemies.forEach(enemyData => {
            if (!enemyData || !enemyData.id) return;
            
            const enemy = this.enemies.find(e => e.id === enemyData.id);
            if (enemy) {
                enemy.x = enemyData.x;
                enemy.y = enemyData.y;
                enemy.hp = enemyData.hp;
            }
        });

        // プロジェクタイルの状態更新
        projectiles.forEach(projData => {
            if (!projData || !projData.id) return;
            
            const proj = this.projectiles.find(p => p.id === projData.id);
            if (proj) {
                proj.x = projData.x;
                proj.y = projData.y;
                proj.shouldRemove = projData.shouldRemove;
            }
        });
    }

    forceSpawnEnemy() {
        this.spawnEnemy();
    }
}

class Player {
    constructor(x, y, gameInstance = null) {
        this.x = x;
        this.y = y;
        this.game = gameInstance;
        this.radius = 60; // 2倍のサイズに
        this.speed = 200;
        this.hp = 100;
        this.maxHp = 100;
        this.damage = 25;
        this.attackCooldown = 500;
        this.lastAttack = 500; // 初期値をattackCooldownに設定して、すぐに攻撃できるようにする
        this.projectileCount = 1;
        this.projectileSize = 1;
        this.projectileSpeed = 1; // 弾の速度倍率
        this.attackRange = 800; // デフォルト射程距離（2倍に拡大）
        
        // 新しい能力フラグ
        this.piercing = false;
        this.piercingLevel = 0; // 貫通レベル（0〜5）
        this.homing = false;
        this.areaAttack = false;
        this.vampiric = false;
        this.vampiricLevel = 0; // ヴァンパイアレベル（0〜10）
        this.shield = false;
        this.shieldTime = 0;
        this.magnetism = false;
        this.magnetismLevel = 0; // マグネティックオーラレベル（0〜3）
        this.splitting = false;
        this.freezing = false;
        this.multiShot = 1;
        this.multiCastLevel = 0; // マルチキャストのレベル
        this.hasHoming = false; // ホーミング取得フラグ // 同時発射数（1〜5）
        this.expMultiplier = 1;
        
        // アニメーション用
        this.animationTime = 0;
        this.bobOffset = 0;
        this.squishScale = 1;
        this.isMoving = false;
        this.lastMovement = { x: 0, y: 0 };
        this.facingDirection = 1; // 1 = 右向き, -1 = 左向き
        
        // ダメージ無敵時間
        this.invulnerableTime = 0;
        this.invulnerableDuration = 1000; // 1秒間無敵
        
        // ダメージエフェクト
        this.damageFlashTime = 0;
        
        // 画像の読み込み
        this.loadCharacterImage();
    }
    
    loadCharacterImage() {
        // 直接画像パスを指定
        this.image = new Image();
        this.image.src = 'assets/images/players/player_1.png';
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
            console.log(`プレイヤー画像が正常に読み込まれました: ${this.image.src}`);
        };
        this.image.onerror = (err) => {
            console.error(`プレイヤー画像の読み込みに失敗しました: ${this.image.src} - デフォルト描画を使用します。`, err);
            this.imageLoaded = false;
        };
    }
    
    update(deltaTime, keys, enemies, canAttack = true) {
        // アニメーション時間更新
        this.animationTime += deltaTime;
        
        // 移動
        let dx = 0;
        let dy = 0;
        
        if (keys['w'] || keys['arrowup']) dy -= 1;
        if (keys['s'] || keys['arrowdown']) dy += 1;
        if (keys['a'] || keys['arrowleft']) dx -= 1;
        if (keys['d'] || keys['arrowright']) dx += 1;
        
        // 正規化
        if (dx !== 0 || dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;
        }
        
        // 移動アニメーション
        if (dx !== 0 || dy !== 0) {
            this.isMoving = true;
        } else {
            this.isMoving = false;
        }
        
        // 自動攻撃
        if (canAttack) {
            this.autoAttack(deltaTime, enemies);
        }

        return { dx, dy };
    }
    
    autoAttack(deltaTime, enemies) {
        this.lastAttack += deltaTime;
        
        if (this.lastAttack >= this.attackCooldown && enemies.length > 0) {
            const nearestEnemy = this.findNearestEnemy(enemies);
            if (nearestEnemy) {
                this.attack(nearestEnemy);
                this.lastAttack = 0;
            }
        }
    }
    
    findNearestEnemy(enemies) {
        let nearest = null;
        let nearestDistance = Infinity;
        
        enemies.forEach(enemy => {
            const dx = enemy.x - this.x;
            const dy = enemy.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < nearestDistance && distance <= this.attackRange) {
                nearestDistance = distance;
                nearest = enemy;
            }
        });
        
        return nearest;
    }
    
    attack(target) {
        
        const angle = Math.atan2(target.y - this.y, target.x - this.x);
        
        // すべての弾を同時に生成して発射タイミングを合わせる
        const projectilesToCreate = [];
        
        // 1. マルチプルサルヴォ弾（正面弾を含む統合処理）
        const attackCount = this.multiShot;
        const offset = 18; // 弾の間隔
        const perpX = -Math.sin(angle);
        const perpY = Math.cos(angle);
        
        for (let attack = 0; attack < attackCount; attack++) {
            for (let i = 0; i < this.projectileCount; i++) {
                const spreadAngle = (i - (this.projectileCount - 1) / 2) * 0.2;
                const projectileAngle = angle + spreadAngle;
                
                let startX, startY;
                
                if (attackCount === 1) {
                    // 単発の場合は中央
                    startX = this.x;
                    startY = this.y;
                } else if (attackCount % 2 === 1) {
                    // 奇数個：中央の弾を基準
                    const position = attack - Math.floor(attackCount / 2);
                    startX = this.x + perpX * offset * position;
                    startY = this.y + perpY * offset * position;
                } else {
                    // 偶数個：弾と弾の中心を基準
                    const position = attack - (attackCount - 1) / 2;
                    startX = this.x + perpX * offset * position;
                    startY = this.y + perpY * offset * position;
                }
                
                // 攻撃力を弾数で分散（1発目のみフルダメージ）
                const adjustedDamage = attackCount === 1 ? this.damage : this.damage / Math.pow(2, this.multiShot - 1);
                
                projectilesToCreate.push({
                    x: startX,
                    y: startY,
                    dirX: Math.cos(projectileAngle),
                    dirY: Math.sin(projectileAngle),
                    damage: adjustedDamage,
                    player: this
                });
            }
        }
        
        // 1-2. マルチキャストによる斜め弾（レベルに応じて増加）
        if (this.multiCastLevel > 0) {
            const diagonalDamage = this.damage / 3; // 1/3の威力
            const angleOffset = Math.PI / 6; // 30度の角度
            
            for (let level = 1; level <= this.multiCastLevel; level++) {
                const currentOffset = angleOffset * level;
                
                // 右斜め上
                projectilesToCreate.push({
                    x: this.x,
                    y: this.y,
                    dirX: Math.cos(angle + currentOffset),
                    dirY: Math.sin(angle + currentOffset),
                    damage: diagonalDamage,
                    player: this
                });
                
                // 左斜め上
                projectilesToCreate.push({
                    x: this.x,
                    y: this.y,
                    dirX: Math.cos(angle - currentOffset),
                    dirY: Math.sin(angle - currentOffset),
                    damage: diagonalDamage,
                    player: this
                });
            }
        }
        
        // 2. すべての弾を一度に生成
        if (!this.game || !this.game.projectiles) {
            return;
        }
        
        projectilesToCreate.forEach(projectileData => {
            const projectile = new Projectile(
                projectileData.x,
                projectileData.y,
                projectileData.dirX,
                projectileData.dirY,
                projectileData.damage,
                projectileData.player
            );
            this.game.projectiles.push(projectile);
        });
        
        // 3. 範囲攻撃
        if (this.areaAttack && this.game && this.game.enemies) {
            this.game.enemies.forEach(enemy => {
                const dx = enemy.x - this.x;
                const dy = enemy.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance < 100) {
                    enemy.takeDamage(this.damage * 0.5);
                    if (this.game.createParticles) {
                        this.game.createParticles(enemy.x, enemy.y, '#ff6b6b', 4);
                    }
                }
            });
        }
    }
    
    takeDamage(amount) {
        if (!this.shield && this.invulnerableTime <= 0) {
            this.hp -= amount;
            this.invulnerableTime = this.invulnerableDuration; // 無敵時間設定
            this.damageFlashTime = 300; // ダメージフラッシュ効果
            
            // 画面震動（軽く）
            game.screenShake = 150;
            
            // 死亡判定（ゲームオーバー演出は別で処理）
            if (this.hp <= 0) {
                // ここでは何もしない（ゲームループで処理）
            }
        }
    }
    

    
    heal(amount) {
        this.hp = Math.min(this.maxHp, this.hp + amount);
    }
    
    render(ctx) {
        // Canvas状態をリセット
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        
        // 消滅演出処理
        if (this.isDissolving) {
            this.updateDissolveEffect(ctx);
            return; // 消滅中は通常の描画をしない
        }
        
        // マグネティック範囲エフェクト（軽量化）
        if (this.magnetism && this.magnetismLevel > 0) {
            const magnetRange = 100 + (this.magnetismLevel - 1) * 50;
            // 30FPSでパルス計算
            const pulseTime = Math.floor(Date.now() / 33);
            ctx.save();
            ctx.globalAlpha = 0.15 + Math.sin(pulseTime * 0.05) * 0.1;
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 1;
            ctx.setLineDash([8, 8]);
            ctx.beginPath();
            ctx.arc(this.x, this.y - this.radius * 0.3, magnetRange, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        
        // プレイヤーの影（足元に配置）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + this.radius * 0.8, this.radius * 0.4, this.radius * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.imageLoaded) {
            // ダメージフラッシュ効果（赤色フィルターのみ）
            if (this.damageFlashTime > 0) {
                ctx.save();
                ctx.filter = 'hue-rotate(180deg) saturate(2) brightness(1.2)';
            }
            
            // 無敵時間中の高速点滅効果
            if (this.invulnerableTime > 0) {
                ctx.globalAlpha = Math.sin(this.animationTime / 50) * 0.5 + 0.5; // より高速な点滅
            }
            
            // 画像を描画（揺れアニメーション付き）
            const size = this.radius * 2;
            
            ctx.save();
            ctx.translate(this.x, this.y);
            
            if (this.facingDirection === -1) {
                ctx.scale(-1, 1);
            }
            
            ctx.drawImage(
                this.image,
                -size / 2,
                -size, 
                size,
                size
            );
            ctx.restore();
            
            // ダメージフラッシュのフィルターをリセット
            if (this.damageFlashTime > 0) {
                ctx.restore();
            }
            
            ctx.globalAlpha = 1; // 透明度をリセット
        } else {
            // デフォルト描画（画像が読み込まれていない場合）
            // ダメージフラッシュ効果
            let fillColor = '#4a90e2';
            if (this.damageFlashTime > 0) {
                fillColor = '#ff6666'; // 赤色にフラッシュ
            }
            
            // 無敵時間中の高速点滅効果
            if (this.invulnerableTime > 0) {
                ctx.globalAlpha = Math.sin(this.animationTime / 50) * 0.5 + 0.5; // より高速な点滅
            }
            
            ctx.fillStyle = fillColor;
            ctx.beginPath();
            ctx.arc(this.x, this.y - this.radius * 0.3 + this.bobOffset, this.radius, 0, Math.PI * 2); // 円を上に移動
            ctx.fill();
            
            // プレイヤーの境界線
            ctx.strokeStyle = '#357abd';
            ctx.lineWidth = 4; // 線の太さを大きなサイズに合わせて調整
            ctx.stroke();
            
            // プレイヤーの中心点
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(this.x, this.y - this.radius * 0.3 + this.bobOffset, 8, 0, Math.PI * 2); // 中心点も大きく、位置調整
            ctx.fill();
            
            ctx.globalAlpha = 1; // 透明度をリセット
        }
        
        // シールド効果
        if (this.shield) {
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 6; // 大きなキャラクターに合わせて線を太く
            ctx.beginPath();
            ctx.arc(this.x, this.y - this.radius * 0.3 + this.bobOffset, this.radius + 20, 0, Math.PI * 2); // シールド位置調整
            ctx.stroke();
            
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 30; // より強いグロー
            ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }
    
    updateDissolveEffect(ctx) {
        if (!this.dissolveParticles) return;
        
        this.dissolveTime += 16; // 約60FPSでの更新
        
        // パーティクルの更新と描画
        this.dissolveParticles = this.dissolveParticles.filter(particle => {
            // パーティクルの位置更新
            particle.x += particle.vx * 0.016;
            particle.y += particle.vy * 0.016;
            particle.vy += 50 * 0.016; // 重力効果
            
            // フェードアウト
            particle.alpha = Math.max(0, 1 - this.dissolveTime / particle.life);
            
            // パーティクル描画
            if (particle.alpha > 0) {
                ctx.save();
                ctx.globalAlpha = particle.alpha;
                ctx.fillStyle = particle.color;
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            
            return particle.alpha > 0;
        });
    }
}

class Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        this.x = x;
        this.y = y;
        this.radius = 12; // 元のサイズに戻す
        
        // レベルと時間を考慮した強化（ノーマル敵は弱く設定、速度は固定）
        const levelBonus = (game.level - 1) * 0.1; // レベルボーナスを小さく
        this.speed = 40; // 固定速度
        this.hp = Math.max(1, Math.floor(2 + gameTimeSeconds * 0.3 + levelBonus * 1)); // 最大3程度のHP
        this.maxHp = this.hp;
        this.damage = Math.floor(1 + gameTimeSeconds * 0.05 + levelBonus * 0.5); // ダメージも低く
        this.expValue = Math.floor(8 + gameTimeSeconds * 0.5);
        this.scoreValue = Math.floor(8 + gameTimeSeconds * 0.5);
        
        // 状態効果
        this.frozen = false;
        this.frozenTime = 0;
        this.originalSpeed = this.speed;
        
        // 敵のタイプ
        this.type = 'normal';
        this.name = 'スライムブロブ'; // 敵の名前
        this.color = '#e74c3c';
        this.strokeColor = '#c0392b';
        this.isElite = false;
        this.facingDirection = 1; // 1: 左向き, -1: 右向き
        
        // 敵の画像読み込み
        this.image = new Image();
        this.image.src = 'assets/images/enemies/enemy_1.png';
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
        };
        
        // スライムっぽい動きのためのアニメーション変数
        this.animationTime = Math.random() * 1000; // ランダムな開始時間
        this.bounceOffset = 0;
        this.squishScale = 1;
    }
    
    update(deltaTime, player) {
        // アニメーション時間更新
        this.animationTime += deltaTime;
        
        // 冷凍効果更新
        if (this.frozen && this.frozenTime > 0) {
            this.frozenTime -= deltaTime;
            if (this.frozenTime <= 0) {
                this.frozen = false;
                this.speed = this.originalSpeed;
            }
        }
        
        // スライムっぽいバウンスアニメーション
        this.bounceOffset = Math.sin(this.animationTime / 300) * 3; // 上下のバウンス
        this.squishScale = 1 + Math.sin(this.animationTime / 200) * 0.1; // 伸縮アニメーション
    }
    
    takeDamage(amount) {
        this.hp -= amount;
    }

    
    render(ctx) {
        // Canvas状態をリセット
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        
        // 敵の影（スライムアニメーションに対応）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        const shadowScale = this.squishScale || 1;
        ctx.ellipse(this.x + 1, this.y + 1, this.radius * shadowScale, this.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.imageLoaded && this.image) {
            // 画像を使用した描画（5倍サイズ + スライムアニメーション + 反転対応 + エリート強化）
            let baseSize = this.radius * 10; // 1/2に縮小
            
            // エリート敵は2.5倍大きく
            if (this.isElite) {
                baseSize *= 2.5;
            }
            
            const animatedWidth = baseSize * this.squishScale;
            const animatedHeight = baseSize * (2 - this.squishScale); // 反比例でスクイッシュ
            const animatedY = this.y + this.bounceOffset;
            
            ctx.save();
            
            // エリート敵の特殊エフェクト（金色の強化 + 光る効果）
            // エリート敵の特殊エフェクト (金色の強化)
            if (this.isElite) {
                ctx.filter = 'brightness(1.5) contrast(1.2)';
            }
            // 冷凍効果の場合は青いフィルターを適用
            if (this.frozen) {
                ctx.filter = 'hue-rotate(180deg) saturate(2) brightness(0.8)';
            }
            
            // 画像の反転処理
            if (this.facingDirection === -1) {
                ctx.scale(-1, 1);
                ctx.drawImage(
                    this.image,
                    -this.x - animatedWidth / 2,
                    animatedY - animatedHeight / 2,
                    animatedWidth,
                    animatedHeight
                );
            } else {
                ctx.drawImage(
                    this.image,
                    this.x - animatedWidth / 2,
                    animatedY - animatedHeight / 2,
                    animatedWidth,
                    animatedHeight
                );
            }
            
            ctx.restore();
        }            
        
        
        // HPバー（画像サイズに合わせて調整）
        if (this.hp < this.maxHp) {
            const barWidth = this.radius * 10; // 画像サイズに合わせて調整
            const barHeight = 6; // バーの高さ調整
            const barY = this.y - this.radius * 5 - 10; // 画像の上に配置
            
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(this.x - barWidth / 2, barY, barWidth, barHeight);
            
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - barWidth / 2, barY, (this.hp / this.maxHp) * barWidth, barHeight);
        }
    }
}

// 高速だが脆い敵（スピードアタッカー）
class FastEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.type = 'fast';
        this.name = 'ラッシュプリン'; // 高速敵の名前
        this.color = '#f39c12';
        this.strokeColor = '#e67e22';
        this.radius = 8;
        this.speed = 240; // さらに高速に（120→240、2倍）
        this.hp = Math.floor(this.hp * 0.3); // HPは30%（より脆く）
        this.maxHp = this.hp;
        this.damage = Math.floor(this.damage * 1.2); // ダメージ1.2倍に抑制
        this.expValue = Math.floor(this.expValue * 1.3);
        this.scoreValue = Math.floor(this.scoreValue * 1.3);
        
        
        // ラッシュプリン専用画像
        this.image.src = 'assets/images/enemies/enemy_2.png';
        
        // ジグザグ動き用の変数
        this.moveTimer = 0;
        this.zigzagDirection = 1; // 1または-1でジグザグの方向
        this.changeDirTimer = 0;
        this.isMoving = true; // 走る・止まるの状態
        this.pauseTimer = 0;
        this.moveDuration = 200; // 200ms走る（斜め移動用）
        this.pauseDuration = 150; // 150ms止まる（斜め移動用）
    }
    
    update(deltaTime, player) {
        // 基本更新をスキップしてカスタム移動を実装
        this.animationTime += deltaTime;
        
        // 冷凍効果更新
        if (this.frozen && this.frozenTime > 0) {
            this.frozenTime -= deltaTime;
            if (this.frozenTime <= 0) {
                this.frozen = false;
                this.speed = this.originalSpeed;
            }
        }
        
        // ジグザグ動き（走る・止まる・方向転換）
        this.moveTimer += deltaTime;
        this.changeDirTimer += deltaTime;
        this.pauseTimer += deltaTime;
        
        // 走る・止まるの切り替え
        if (this.isMoving) {
            if (this.pauseTimer >= this.moveDuration) {
                this.isMoving = false;
                this.pauseTimer = 0;
            }
                 } else {
             if (this.pauseTimer >= this.pauseDuration) {
                 this.isMoving = true;
                 this.pauseTimer = 0;
                 // 止まった後の再開時にジグザグ方向を変更（斜め移動パターン）
                 this.zigzagDirection *= -1;
                 // 追加のランダム要素で予測をより困難に
                 if (Math.random() < 0.3) {
                     this.zigzagDirection *= -1; // 30%の確率でさらに反転
                 }
             }
         }
        
        // 100ms毎にジグザグ方向を変更（より頻繁に）
        if (this.changeDirTimer >= 100) {
            this.changeDirTimer = 0;
            this.zigzagDirection *= -1;
        }
        
        // 移動処理（走っているときのみ）
        if (this.isMoving) {
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance > 0) {
                // プレイヤーに向かう基本方向
                const baseX = dx / distance;
                const baseY = dy / distance;
                
                // ジグザグ要素（基本方向に垂直な成分を追加）
                const perpX = -baseY; // 垂直方向
                const perpY = baseX;
                
                // 激しいジグザグ動き（基本30% + ジグザグ70%、3倍の幅）
                const finalX = baseX * 0.3 + perpX * this.zigzagDirection * 2.4;
                const finalY = baseY * 0.3 + perpY * this.zigzagDirection * 2.4;
                
                const moveX = finalX * this.speed * deltaTime / 1000;
                const moveY = finalY * this.speed * deltaTime / 1000;
                
                this.x += moveX;
                this.y += moveY;
                
                // 移動方向に応じて向きを更新（逆転）
                if (Math.abs(moveX) > 0.1) {
                    if (moveX > 0) {
                        this.facingDirection = 1; // 右移動時は通常
                    } else {
                        this.facingDirection = -1; // 左移動時は反転
                    }
                }
            }
        }
    }
    
    render(ctx) {
        // Canvas状態をリセット
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        
        // 敵の影（通常の影、スライムアニメーションなし）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(this.x + 1, this.y + 1, this.radius, this.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.imageLoaded && this.image) {
            // 画像を使用した描画（アニメーションなし + 反転対応 + エリート強化）
            let baseSize = this.radius * 10; // 1/2に縮小
            
            // エリート敵は2.5倍大きく
            ctx.save();
            
            // エリート敵の特殊エフェクト（金色の強化 + 光る効果）
            // エリート敵の特殊エフェクト (金色の強化)
            if (this.isElite) {
                ctx.filter = 'brightness(1.5) contrast(1.2)';
            }
            // 冷凍効果の場合は青いフィルターを適用
            if (this.frozen) {
                ctx.filter = 'hue-rotate(180deg) saturate(2) brightness(0.8)';
            }
            
            // 画像の反転処理
            if (this.facingDirection === -1) {
                ctx.scale(-1, 1);
                ctx.drawImage(
                    this.image,
                    -this.x - baseSize / 2,
                    this.y - baseSize / 2,
                    baseSize,
                    baseSize
                );
            } else {
                ctx.drawImage(
                    this.image,
                    this.x - baseSize / 2,
                    this.y - baseSize / 2,
                    baseSize,
                    baseSize
                );
            }
            
            ctx.restore();
        }            
        
        
        // HPバー（画像サイズに合わせて調整）
        if (this.hp < this.maxHp) {
            const barWidth = this.radius * 8;
            const barHeight = 4;
            const barX = this.x - barWidth / 2;
            const barY = this.y - this.radius * 6;
            
            // HPバー背景
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(barX, barY, barWidth, barHeight);
            
            // HPバー
            const hpRatio = this.hp / this.maxHp;
            ctx.fillStyle = hpRatio > 0.6 ? '#2ecc71' : hpRatio > 0.3 ? '#f39c12' : '#e74c3c';
            ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);
        }
    }
}

// 移動は遅いがHPが高い敵（タンク）
class TankEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.type = 'tank';
        this.name = 'アイアンゲル'; // タンク敵の名前
        this.color = '#2c3e50';
        this.strokeColor = '#34495e';
        this.radius = 18;
        this.speed = 20; // 固定の低速度
        this.hp = Math.floor(this.hp * 2); // HP2倍に抑制
        this.maxHp = this.hp;
        this.damage = Math.floor(this.damage * 1.5); // ダメージ1.5倍に抑制
        this.expValue = Math.floor(this.expValue * 2);
        this.scoreValue = Math.floor(this.scoreValue * 2);
        
        
        // アイアンゲル専用画像
        this.image.src = 'assets/images/enemies/enemy_3.png';
    }
    
    render(ctx) {
        super.render(ctx);
        // 装甲エフェクトは削除（画像のみ表示）
    }
}

// 遠距離攻撃をする敵（シューター）
class ShooterEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.type = 'shooter';
        this.name = 'ヴォイドガンナー'; // シューター敵の名前
        this.color = '#9b59b6';
        this.strokeColor = '#8e44ad';
        this.radius = 14;
        this.speed = 30; // 固定の中速度
        this.hp = Math.floor(this.hp * 0.6); // HP60%に減少
        this.maxHp = this.hp;
        this.damage = Math.floor(this.damage * 0.7); // 近接ダメージ70%
        this.expValue = Math.floor(this.expValue * 1.5);
        this.scoreValue = Math.floor(this.scoreValue * 1.5);
        
        // 射撃関連
        this.shootCooldown = 2000 + Math.random() * 1000; // 2-3秒間隔
        this.lastShot = 0;
        this.shootRange = 960; // プレイヤー射程800の1.2倍
        this.bulletDamage = Math.floor(this.damage * 1.5);
        
        // 射撃状態管理
        this.isCharging = false; // チャージ中フラグ
        this.chargeTime = 0; // チャージ経過時間
        this.chargeDuration = 500; // 0.5秒のチャージ時間
        
        // ヴォイドガンナー専用画像
        this.image.src = 'assets/images/enemies/enemy_4.png';
        
        // カサカサした動き用の変数
        this.moveTimer = 0;
        this.moveDirection = { x: 0, y: 0 };
        this.changeDirTimer = 0;
    }
    
    update(deltaTime, player) {
        // 基本更新をスキップしてカスタム移動を実装
        this.animationTime += deltaTime;
        
        // 冷凍効果更新
        if (this.frozen && this.frozenTime > 0) {
            this.frozenTime -= deltaTime;
            if (this.frozenTime <= 0) {
                this.frozen = false;
                this.speed = this.originalSpeed;
            }
        }
        
        // スライムアニメーションは削除
        
        // カサカサした動き
        this.moveTimer += deltaTime;
        this.changeDirTimer += deltaTime;
        
        // 150ms毎に小さな方向変更（より頻繁）
        if (this.changeDirTimer >= 150) {
            this.changeDirTimer = 0;
            const randomAngle = Math.random() * Math.PI * 2;
            this.moveDirection.x += Math.cos(randomAngle) * 0.4;
            this.moveDirection.y += Math.sin(randomAngle) * 0.4;
            
            // 方向を正規化
            const length = Math.sqrt(this.moveDirection.x ** 2 + this.moveDirection.y ** 2);
            if (length > 0) {
                this.moveDirection.x /= length;
                this.moveDirection.y /= length;
            }
        }
        
        // 射撃処理とチャージシステム
        this.lastShot += deltaTime;
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // チャージ中の処理
        if (this.isCharging) {
            this.chargeTime += deltaTime;
            
            // チャージ中はプレイヤーの方向を向く
            if (dx !== 0) {
                if (dx > 0) {
                    this.facingDirection = 1; // プレイヤーが右にいる場合は右向き
                } else {
                    this.facingDirection = -1; // プレイヤーが左にいる場合は左向き
                }
            }
            
            if (this.chargeTime >= this.chargeDuration) {
                // チャージ完了、弾を発射
                this.shoot(player);
                this.isCharging = false;
                this.chargeTime = 0;
                this.lastShot = 0;
            }
        } else {
            // 射撃クールダウンと射程内チェック
            if (this.lastShot >= this.shootCooldown && distance <= this.shootRange) {
                // チャージ開始
                this.isCharging = true;
                this.chargeTime = 0;
            }
        }
        
        // カスタム移動（チャージ中は停止、それ以外は射程距離を保ちながらカサカサ動く）
        if (!this.isCharging && distance > 0) {
            let targetDistance = this.shootRange * 0.6; // 最適射撃距離
            let moveX = 0;
            let moveY = 0;
            
            if (distance > targetDistance + 50) {
                // 近づく
                const baseX = dx / distance;
                const baseY = dy / distance;
                const finalX = baseX * 0.6 + this.moveDirection.x * 0.4;
                const finalY = baseY * 0.6 + this.moveDirection.y * 0.4;
                moveX = finalX * this.speed * deltaTime / 1000;
                moveY = finalY * this.speed * deltaTime / 1000;
            } else if (distance < targetDistance - 50) {
                // 離れる
                const baseX = -dx / distance;
                const baseY = -dy / distance;
                const finalX = baseX * 0.6 + this.moveDirection.x * 0.4;
                const finalY = baseY * 0.6 + this.moveDirection.y * 0.4;
                moveX = finalX * this.speed * deltaTime / 1500;
                moveY = finalY * this.speed * deltaTime / 1500;
            } else {
                // 横移動（カサカサ）
                moveX = this.moveDirection.x * this.speed * deltaTime / 1200;
                moveY = this.moveDirection.y * this.speed * deltaTime / 1200;
            }
            
            this.x += moveX;
            this.y += moveY;
            
            // 移動方向に応じて向きを更新（逆転）
            if (Math.abs(moveX) > 0.1) {
                if (moveX > 0) {
                    this.facingDirection = 1; // 右移動時は通常
                } else {
                    this.facingDirection = -1; // 左移動時は反転
                }
            }
        }
    }
    
    shoot(player) {
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        game.enemyProjectiles = game.enemyProjectiles || [];
        game.enemyProjectiles.push(new EnemyProjectile(
            this.x,
            this.y,
            Math.cos(angle),
            Math.sin(angle),
            this.bulletDamage
        ));
    }
    
    render(ctx) {
        // Canvas状態をリセット
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        
        // 敵の影（通常の影、スライムアニメーションなし）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(this.x + 1, this.y + 1, this.radius, this.radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        if (this.imageLoaded && this.image) {
            // 画像を使用した描画（アニメーションなし + 反転対応 + エリート強化）
            let baseSize = this.radius * 10; // 1/2に縮小
            
            // エリート敵は2.5倍大きく
            ctx.save();
            
            // エリート敵の特殊エフェクト（金色の強化 + 光る効果）
            // エリート敵の特殊エフェクト (金色の強化)
            if (this.isElite) {
                ctx.filter = 'brightness(1.5) contrast(1.2)';
            }
            // 冷凍効果の場合は青いフィルターを適用
            if (this.frozen) {
                ctx.filter = 'hue-rotate(180deg) saturate(2) brightness(0.8)';
            }
            
            // 画像の反転処理
            if (this.facingDirection === -1) {
                ctx.scale(-1, 1);
                ctx.drawImage(
                    this.image,
                    -this.x - baseSize / 2,
                    this.y - baseSize / 2,
                    baseSize,
                    baseSize
                );
            } else {
                ctx.drawImage(
                    this.image,
                    this.x - baseSize / 2,
                    this.y - baseSize / 2,
                    baseSize,
                    baseSize
                );
            }
            
            ctx.restore();
            
        }        
        
        // HPバー（画像サイズに合わせて調整）
        if (this.hp < this.maxHp) {
            const barWidth = this.radius * 8;
            const barHeight = 4;
            const barX = this.x - barWidth / 2;
            const barY = this.y - this.radius * 6;
            
            // HPバー背景
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(barX, barY, barWidth, barHeight);
            
            // HPバー
            const hpRatio = this.hp / this.maxHp;
            ctx.fillStyle = hpRatio > 0.6 ? '#2ecc71' : hpRatio > 0.3 ? '#f39c12' : '#e74c3c';
            ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);
        }
        
        // チャージエフェクト
        if (this.isCharging) {
            const chargeProgress = this.chargeTime / this.chargeDuration;
            
            // 力をためるエフェクト（パルス状の円）
            const pulseRadius = this.radius * 5 + Math.sin(this.chargeTime / 50) * 10;
            ctx.strokeStyle = `rgba(138, 43, 226, ${0.8 * chargeProgress})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x, this.y, pulseRadius, 0, Math.PI * 2);
            ctx.stroke();
            
            // 内側の集中エフェクト
            const innerRadius = this.radius * 3 * (1 - chargeProgress);
            ctx.strokeStyle = `rgba(147, 112, 219, ${chargeProgress})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y, innerRadius, 0, Math.PI * 2);
            ctx.stroke();
            
            // チャージ完了間近の警告エフェクト
            if (chargeProgress > 0.7) {
                ctx.strokeStyle = `rgba(255, 0, 0, ${(chargeProgress - 0.7) * 3})`;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius * 6, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }
}

class Projectile {
    constructor(x, y, dirX, dirY, damage, player) {
        
        this.x = x;
        this.y = y;
        this.dirX = dirX;
        this.dirY = dirY;
        this.speed = 500 * (player ? player.projectileSpeed : 1);
        this.damage = damage;
        this.radius = 4 * (player ? player.projectileSize : 1);
        this.shouldRemove = false;
        this.maxDistance = 400 * (player ? player.projectileSpeed : 1); // 速度に応じて射程も調整
        this.traveledDistance = 0;
        this.piercing = player ? player.piercing : false;
        this.piercingLevel = player ? player.piercingLevel : 0; // 最大貫通数
        this.piercingCount = 0; // 現在の貫通数
        this.homing = player ? player.homing : false;
        this.splitting = player ? player.splitting : false;
        this.freezing = player ? player.freezing : false;
        this.hitEnemies = new Set(); // 貫通用
        this.targetEnemy = null; // 追尾弾用：最初にターゲットした敵
        this.isHoming = false; // 追尾状態のフラグ
        this.homingTimer = 0; // ホーミング開始までの時間
        this.alpha = 1.0; // 透明度（1.0 = 完全不透明、0.0 = 完全透明）
        this.maxLifetime = this.maxDistance / this.speed * 1000; // 最大生存時間（ミリ秒）
        
        // 弾の画像読み込み
        this.image = new Image();
        this.image.src = 'assets/images/projectiles/bullet_1.png';
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
            console.log('Projectile image loaded successfully');
        };
        this.image.onerror = () => {
            console.log('Projectile image failed to load, using fallback');
            this.imageLoaded = false;
        };
    }
    
    update(deltaTime) {
        // ホーミングタイマーを進める
        if (this.homing) {
            this.homingTimer += deltaTime;
        }
        
        // 0.5秒後にホーミング開始（より近い敵をターゲット）
        if (this.homing && !this.isHoming && this.homingTimer >= 500 && this.player && this.player.game && this.player.game.enemies.length > 0) {
            this.targetEnemy = this.findNearestEnemy();
            if (this.targetEnemy) {
                this.isHoming = true;
                // ターゲットに向けて方向を設定（一度だけ）
                const dx = this.targetEnemy.x - this.x;
                const dy = this.targetEnemy.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance > 0) {
                    this.dirX = dx / distance;
                    this.dirY = dy / distance;
                }
            }
        }
        
        const moveDistance = this.speed * deltaTime / 1000;
        this.x += this.dirX * moveDistance;
        this.y += this.dirY * moveDistance;
        this.traveledDistance += moveDistance;
        
        // 透明度の更新（射程の70%を過ぎたら徐々にフェード）
        const distanceRatio = this.traveledDistance / this.maxDistance;
        if (distanceRatio > 0.7) {
            // 70%以降で徐々に透明に（1.0 → 0.0）、より遅くフェード開始
            this.alpha = Math.max(0, (1 - distanceRatio) / 0.3); // より滑らかなフェード
        }
        
        // 画面外または最大距離に達したら削除
        if (this.player && this.player.game && this.player.game.canvas) {
            if (this.x < 0 || this.x > this.player.game.canvas.width || 
                this.y < 0 || this.y > this.player.game.canvas.height ||
                this.traveledDistance > this.maxDistance) {
                this.shouldRemove = true;
            }
        } else {
            // ゲームインスタンスがない場合は距離のみで判定
            if (this.traveledDistance > this.maxDistance) {
                this.shouldRemove = true;
            }
        }
    }
    
    findNearestEnemy() {
        let nearest = null;
        let nearestDistance = Infinity;
        
        if (this.player && this.player.game && this.player.game.enemies) {
            this.player.game.enemies.forEach(enemy => {
                const dx = enemy.x - this.x;
                const dy = enemy.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearest = enemy;
                }
            });
        }
        
        return nearest;
    }
    
    render(ctx) {
        // 透明度を適用
        ctx.save();
        ctx.globalAlpha = this.alpha;
        

        
        if (this.imageLoaded && this.image) {
            // 画像を使用した描画（約3.3倍サイズ = 10倍 / 3）
            const size = this.radius * 20 / 3; // 1/3に縮小
            
            // 弾の回転角度を計算（左下が正面になるように）
            const angle = Math.atan2(this.dirY, this.dirX) + Math.PI / 4 + Math.PI; // 45度オフセット + 180度回転
            
            ctx.translate(this.x, this.y);
            ctx.rotate(angle);
            ctx.drawImage(
                this.image,
                -size / 2,
                -size / 2,
                size,
                size
            );
            ctx.restore(); // 回転と移動をリセット
            ctx.save(); // 透明度を維持
        } else {
            // デフォルト描画（フォールバック）
            ctx.shadowColor = '#f39c12';
            ctx.shadowBlur = 10;
            
            ctx.fillStyle = '#f39c12';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
            
            // Shadowをリセット
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
            
            ctx.strokeStyle = '#e67e22';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        
        ctx.restore(); // 透明度をリセット
    }
}

class EnemyProjectile {
    constructor(x, y, dirX, dirY, damage) {
        this.x = x;
        this.y = y;
        this.dirX = dirX;
        this.dirY = dirY;
        this.speed = 200; // 速度を下げる（300→200）
        this.damage = damage;
        this.radius = 6;
        this.shouldRemove = false;
        this.maxDistance = 1200; // プレイヤー射程800の1.5倍
        this.traveledDistance = 0;
        this.alpha = 1.0; // 透明度
    }
    
    update(deltaTime) {
        const moveDistance = this.speed * deltaTime / 1000;
        this.x += this.dirX * moveDistance;
        this.y += this.dirY * moveDistance;
        this.traveledDistance += moveDistance;
        
        // 透明度の更新（射程の70%を過ぎたら徐々にフェード）
        const distanceRatio = this.traveledDistance / this.maxDistance;
        if (distanceRatio > 0.7) {
            // 70%以降で徐々に透明に（1.0 → 0.0）、より遅くフェード開始
            this.alpha = Math.max(0, (1 - distanceRatio) / 0.3); // より滑らかなフェード
        }
        
        // 画面外または最大距離に達したら削除
        if (this.traveledDistance > this.maxDistance) {
            this.shouldRemove = true;
        }
    }
    
    render(ctx) {
        // 透明度を適用
        ctx.save();
        ctx.globalAlpha = this.alpha;
        
        ctx.shadowColor = '#e74c3c';
        ctx.shadowBlur = 8;
        
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        
        ctx.restore(); // 透明度をリセット
    }
}

// 経験値オーブクラス
class ExperienceOrb {
    constructor(x, y, value, size = 'small') {
        this.x = x;
        this.y = y;
        this.value = value; // 経験値
        this.size = size; // 'small', 'medium', 'large'
        this.radius = size === 'large' ? 12 : size === 'medium' ? 8 : 5;
        this.alpha = 1.0;
        this.bobTime = Math.random() * Math.PI * 2;
        this.bobOffset = 0;
        this.attractSpeed = 0;
        this.isBeingAttracted = false;
        
        // 画像読み込み
        this.image = new Image();
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
        };
        this.image.src = 'assets/images/projectiles/ex_points_1.png';
    }
    
                update(deltaTime, player) {
        // ボブアニメーション（軽量化：30FPSで更新）
        const frameTime = Math.floor(Date.now() / 33); // 33ms = 30FPS
        this.bobOffset = Math.sin(frameTime * 0.1) * 2;
            
            if (player) {
                const dx = player.x - this.x;
                const dy = (player.y - player.radius * 0.3) - this.y; // プレイヤー画像の中央に合わせる
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                // プレイヤーに接触したら回収（デフォルト動作）
                if (distance < player.radius + this.radius) {
                    return true; // 削除フラグ
                }
                
                // マグネティック効果チェック
                if (player.magnetism && player.magnetismLevel > 0) {
                    const magnetRange = 100 + (player.magnetismLevel - 1) * 50; // レベル1:100, レベル2:150, レベル3:200
                    
                    if (distance < magnetRange) {
                        this.isBeingAttracted = true;
                        this.attractSpeed = Math.min(this.attractSpeed + deltaTime * 0.01, 8);
                        
                        // プレイヤーの画像中央に向かって移動
                        const moveX = (dx / distance) * this.attractSpeed * deltaTime;
                        const moveY = (dy / distance) * this.attractSpeed * deltaTime;
                        this.x += moveX;
                        this.y += moveY;
                    } else {
                        this.isBeingAttracted = false;
                        this.attractSpeed = 0;
                    }
                } else {
                    this.isBeingAttracted = false;
                    this.attractSpeed = 0;
                }
            }
            
            return false;
        }
    
    render(ctx) {
        // 発光エフェクトを完全に削除してパフォーマンス優先
        const glowColor = this.size === 'large' ? '#ffd700' : this.size === 'medium' ? '#00ff88' : '#88ff00';
        
        // メイン描画（変換なし）
        if (this.imageLoaded && this.image) {
            const scale = this.size === 'large' ? 1.5 : this.size === 'medium' ? 1.0 : 0.7;
            const size = 24 * scale;
            ctx.drawImage(
                this.image, 
                this.x - size/2, 
                this.y + this.bobOffset - size/2, 
                size, 
                size
            );
        } else {
            // フォールバック描画
            ctx.fillStyle = glowColor;
            ctx.beginPath();
            ctx.arc(this.x, this.y + this.bobOffset, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

class Particle {
    constructor(x, y, vx, vy, color) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = 1.0;
        this.maxLife = 1.0;
        this.size = 2 + Math.random() * 3;
        this.shouldRemove = false;
    }
    
    update(deltaTime) {
        this.x += this.vx * deltaTime / 1000;
        this.y += this.vy * deltaTime / 1000;
        this.life -= deltaTime / 1000;
        
        // 重力効果
        this.vy += 50 * deltaTime / 1000;
        
        // 摩擦
        this.vx *= 0.98;
        this.vy *= 0.98;
        
        if (this.life <= 0) {
            this.shouldRemove = true;
        }
    }
    
    render(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}



// ゲーム開始
const game = new Game(); 
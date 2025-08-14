(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // 同一画像を背景タイルとキャラクターに使用
  const sharedImage = new Image();
  sharedImage.src = 'assets/images/backgrounds/field_1.png';

  const keys = Object.create(null);
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // シンプルなワールドとカメラ
  const world = { width: 4096, height: 4096, tile: 128 };
  const camera = { x: 0, y: 0 };

  // プレイヤー（同一画像を拡大して描画）
  const player = {
    x: world.width / 2,
    y: world.height / 2,
    speed: 280,
    radius: 48
  };

  let last = performance.now();

  function update(dt) {
    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy -= 1;
    if (keys['s'] || keys['arrowdown']) dy += 1;
    if (keys['a'] || keys['arrowleft']) dx -= 1;
    if (keys['d'] || keys['arrowright']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
      player.x += dx * player.speed * dt;
      player.y += dy * player.speed * dt;

      // 境界制限
      player.x = Math.max(player.radius, Math.min(world.width - player.radius, player.x));
      player.y = Math.max(player.radius, Math.min(world.height - player.radius, player.y));
    }

    // カメラはプレイヤーを中央に保つ
    camera.x = player.x - canvas.width / 2;
    camera.y = player.y - canvas.height / 2;

    // カメラ境界制限
    camera.x = Math.max(0, Math.min(world.width - canvas.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height - canvas.height, camera.y));
  }

  function drawBackground() {
    if (!sharedImage.complete) return;
    const tile = world.tile;
    const startX = Math.floor(camera.x / tile) * tile;
    const startY = Math.floor(camera.y / tile) * tile;
    const endX = Math.ceil((camera.x + canvas.width) / tile) * tile;
    const endY = Math.ceil((camera.y + canvas.height) / tile) * tile;

    for (let x = startX; x < endX; x += tile) {
      for (let y = startY; y < endY; y += tile) {
        ctx.drawImage(sharedImage, x - camera.x, y - camera.y, tile, tile);
      }
    }
  }

  function drawPlayer() {
    if (!sharedImage.complete) return;
    const size = player.radius * 2;
    ctx.save();
    ctx.translate(Math.floor(player.x - camera.x), Math.floor(player.y - camera.y));
    ctx.drawImage(sharedImage, -size / 2, -size, size, size);
    ctx.restore();
    // 影
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.ellipse(player.x - camera.x, player.y - camera.y + player.radius * 0.6, player.radius * 0.6, player.radius * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    drawPlayer();

    requestAnimationFrame(loop);
  }

  if (sharedImage.decode) {
    sharedImage.decode().catch(() => {}).finally(() => requestAnimationFrame(loop));
  } else {
    sharedImage.onload = () => requestAnimationFrame(loop);
    sharedImage.onerror = () => requestAnimationFrame(loop);
  }
})();



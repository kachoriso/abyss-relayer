// Physics Worker - バックグラウンドで物理演算を実行

// 衝突判定
function checkCollision(obj1, obj2) {
    const dx = obj1.x - obj2.x;
    const dy = obj1.y - obj2.y;
    const distanceSq = dx * dx + dy * dy;
    const radiusSum = obj1.radius + obj2.radius;
    return distanceSq < radiusSum * radiusSum;
}

// 空間分割グリッドクラス
class SpatialGrid {
    constructor(width, height, cellSize) {
        this.cellSize = cellSize;
        this.cols = Math.ceil(width / cellSize);
        this.rows = Math.ceil(height / cellSize);
        this.grid = new Array(this.cols * this.rows).fill().map(() => []);
    }

    // オブジェクトをグリッドに追加
    insert(obj) {
        const cell = this.getCellIndex(obj.x, obj.y);
        if (cell !== -1) {
            this.grid[cell].push(obj);
        }
    }

    // グリッドをクリア
    clear() {
        this.grid.forEach(cell => cell.length = 0);
    }

    // 座標からセルインデックスを取得
    getCellIndex(x, y) {
        const col = Math.floor(x / this.cellSize);
        const row = Math.floor(y / this.cellSize);
        if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
            return -1;
        }
        return row * this.cols + col;
    }

    // 指定範囲内のオブジェクトを取得
    query(x, y, radius) {
        const results = [];
        const cellRadius = Math.ceil(radius / this.cellSize);
        const startCol = Math.max(0, Math.floor((x - radius) / this.cellSize));
        const endCol = Math.min(this.cols - 1, Math.floor((x + radius) / this.cellSize));
        const startRow = Math.max(0, Math.floor((y - radius) / this.cellSize));
        const endRow = Math.min(this.rows - 1, Math.floor((y + radius) / this.cellSize));

        for (let row = startRow; row <= endRow; row++) {
            for (let col = startCol; col <= endCol; col++) {
                const cell = this.grid[row * this.cols + col];
                results.push(...cell);
            }
        }

        return results;
    }
}

// グローバル変数としてグリッドを宣言
let grid = null;

// メインスレッドからのメッセージを処理
self.onmessage = function(e) {
    const { type, data } = e.data;

    switch (type) {
        case 'init':
            // 空間分割グリッドの初期化
            grid = new SpatialGrid(data.mapWidth, data.mapHeight, 100);
            self.postMessage({ type: 'initialized' });
            break;

        case 'update':
            // フォールバック用にプレイヤーデータ参照を確保
            let safePlayer = null;
            try {
                // 衝突判定と物理演算の更新
                const { player, enemies = [], projectiles = [], deltaTime } = data;
                safePlayer = player || null;
                
                // プレイヤーの移動
                if (player) {
                    const moveX = player.dx * player.speed * deltaTime / 1000;
                    const moveY = player.dy * player.speed * deltaTime / 1000;
                    player.x += moveX;
                    player.y += moveY;

                    // TODO: マップ境界処理を追加
                }
                
                // グリッドが初期化されていない場合は初期化
                if (!grid) {
                    console.warn('Grid not initialized, initializing with default values');
                    grid = new SpatialGrid(10000, 10000, 100);
                    self.postMessage({ type: 'initialized' });
                }

                // 敵の移動
                if (Array.isArray(enemies)) {
                    enemies.forEach(enemy => {
                        if (!enemy || typeof enemy.x !== 'number' || typeof enemy.y !== 'number') return;
                        
                        const dx = player.x - enemy.x;
                        const dy = player.y - enemy.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);
                        
                        if (distance > 0) {
                            const speed = (enemy.speed || 50) * deltaTime / 1000;
                            enemy.x += (dx / distance) * speed;
                            enemy.y += (dy / distance) * speed;
                        }
                    });
                }
                
                // グリッドをクリア
                grid.clear();
    
                // 敵とプロジェクタイルをグリッドに追加
                if (Array.isArray(enemies)) {
                    enemies.forEach(enemy => {
                        if (enemy && typeof enemy.x === 'number' && typeof enemy.y === 'number') {
                            grid.insert(enemy);
                        }
                    });
                }
                
                if (Array.isArray(projectiles)) {
                    projectiles.forEach(proj => {
                        if (proj && typeof proj.x === 'number' && typeof proj.y === 'number') {
                            grid.insert(proj);
                        }
                    });
                }
                
                // プロジェクタイルの更新（移動）
                if (Array.isArray(projectiles)) {
                    projectiles.forEach(proj => {
                        if (!proj || typeof proj.x !== 'number' || typeof proj.y !== 'number') return;
                        
                        // プロジェクタイルの移動
                        if (proj.dirX !== undefined && proj.dirY !== undefined) {
                            const speed = (proj.speed || 500) * deltaTime / 1000;
                            proj.x += proj.dirX * speed;
                            proj.y += proj.dirY * speed;
                        }
                    });
                }
    
                // 衝突判定
                const collisions = [];
                if (Array.isArray(projectiles)) {
                    projectiles.forEach(proj => {
                        if (!proj || typeof proj.x !== 'number' || typeof proj.y !== 'number') return;
                        
                        const nearbyEnemies = grid.query(proj.x, proj.y, (proj.radius || 10) + 50);
                        nearbyEnemies.forEach(enemy => {
                            if (!enemy || typeof enemy.x !== 'number' || typeof enemy.y !== 'number') return;
                            
                            const dx = enemy.x - proj.x;
                            const dy = enemy.y - proj.y;
                            const distance = Math.sqrt(dx * dx + dy * dy);
                            if (distance < (proj.radius || 10) + (enemy.radius || 20)) {
                                collisions.push({ 
                                    projectile: { 
                                        id: proj.id,
                                        damage: proj.damage,
                                        piercing: proj.piercing,
                                        piercingLevel: proj.piercingLevel,
                                        piercingCount: proj.piercingCount
                                    }, 
                                    enemy: { 
                                        id: enemy.id
                                    } 
                                });
                            }
                        });
                    });
                }
    
                // 結果を返送
                self.postMessage({
                    type: 'updateComplete',
                    data: {
                        player,
                        collisions,
                        enemies: Array.isArray(enemies) ? enemies.map(e => ({
                            id: e.id,
                            x: e.x,
                            y: e.y,
                            hp: e.hp
                        })) : [],
                        projectiles: Array.isArray(projectiles) ? projectiles.map(p => ({
                            id: p.id,
                            x: p.x,
                            y: p.y,
                            shouldRemove: p.shouldRemove
                        })) : []
                    }
                });
            } catch (error) {
                console.error('Error in physics worker:', error);
                self.postMessage({
                    type: 'updateComplete',
                    data: {
                        // エラー時も可能ならプレイヤー座標を返す
                        player: safePlayer,
                        collisions: [],
                        enemies: [],
                        projectiles: []
                    }
                });
            }
            break;
    }
}; 
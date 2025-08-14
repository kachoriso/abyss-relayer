// カメラシステムとマップ管理
class CameraSystem {
    constructor(canvas, mapWidth, mapHeight) {
        this.canvas = canvas;
        this.mapWidth = mapWidth;
        this.mapHeight = mapHeight;
        this.x = 0;
        this.y = 0;
        this.targetX = 0;
        this.targetY = 0;
        this.smoothing = 0.1; // カメラの追従速度（0.1 = 10%ずつ近づく）
    }

    // プレイヤーを追従
    follow(player) {
        // プレイヤーを中心に表示するための目標位置を計算
        this.targetX = player.x - this.canvas.width / 2;
        this.targetY = player.y - this.canvas.height / 2;

        // 滑らかに移動
        this.x += (this.targetX - this.x) * this.smoothing;
        this.y += (this.targetY - this.y) * this.smoothing;

        // マップの境界でカメラを制限
        this.x = Math.max(0, Math.min(this.x, this.mapWidth - this.canvas.width));
        this.y = Math.max(0, Math.min(this.y, this.mapHeight - this.canvas.height));
    }

    // カメラの変換を適用
    apply(ctx) {
        ctx.translate(-this.x, -this.y);
    }

    // 座標が表示範囲内かどうかを判定（余白付き）
    isInView(x, y, margin = 100) {
        return x >= this.x - margin &&
               x <= this.x + this.canvas.width + margin &&
               y >= this.y - margin &&
               y <= this.y + this.canvas.height + margin;
    }

    // ワールド座標をスクリーン座標に変換
    worldToScreen(x, y) {
        return {
            x: x - this.x,
            y: y - this.y
        };
    }

    // スクリーン座標をワールド座標に変換
    screenToWorld(x, y) {
        return {
            x: x + this.x,
            y: y + this.y
        };
    }
}

// マップ生成システム
class MapGenerator {
    constructor(width, height, tileSize = 64) {
        this.width = width;
        this.height = height;
        this.tileSize = tileSize;
        this.tilesX = Math.ceil(width / tileSize);
        this.tilesY = Math.ceil(height / tileSize);
        
        // マップデータ
        this.tiles = [];
        this.decorations = [];
        this.walls = [];
        
        this.generate();
    }
    
    generate() {
        // タイルマップを初期化
        for (let y = 0; y < this.tilesY; y++) {
            this.tiles[y] = [];
            for (let x = 0; x < this.tilesX; x++) {
                this.tiles[y][x] = 0; // 0 = 通行可能
            }
        }
        
        // ランダムな形状の部屋を生成
        this.generateRooms();
        
        // 装飾オブジェクトを配置
        this.placeDecorations();
        
        // 壁の境界を計算
        this.calculateWalls();
    }
    
    generateRooms() {
        // マップの形状パターン（より複雑なものを追加）
        const patterns = [
            'rectangular',  // 長方形
            'circular',     // 円形
            'cave',         // 洞窟風
            'cross',        // 十字型
            'donut',        // ドーナツ型
            'maze',         // 迷路
            'rooms',        // 部屋と通路
            'archipelago'   // 島々
        ];
        
        const pattern = patterns[Math.floor(Math.random() * patterns.length)];
        
        switch (pattern) {
            case 'rectangular':
                this.generateRectangular();
                break;
            case 'circular':
                this.generateCircular();
                break;
            case 'cave':
                this.generateCave();
                break;
            case 'cross':
                this.generateCross();
                break;
            case 'donut':
                this.generateDonut();
                break;
            case 'maze':
                this.generateMaze();
                break;
            case 'rooms':
                this.generateRoomsAndCorridors();
                break;
            case 'archipelago':
                this.generateArchipelago();
                break;
        }
        
        // 追加の複雑さを加える
        this.addComplexity();
        
        // プレイヤーの開始位置に安全地帯を作成
        this.createSafeZone();
    }
    
    generateRectangular() {
        // 基本的な長方形の部屋
        const margin = 5;
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                if (x < margin || x >= this.tilesX - margin ||
                    y < margin || y >= this.tilesY - margin) {
                    this.tiles[y][x] = 1; // 壁
                }
            }
        }
        
        // ランダムな凹凸を追加
        for (let i = 0; i < 10; i++) {
            const x = margin + Math.floor(Math.random() * (this.tilesX - margin * 2));
            const y = margin + Math.floor(Math.random() * (this.tilesY - margin * 2));
            const size = 2 + Math.floor(Math.random() * 4);
            
            for (let dy = -size; dy <= size; dy++) {
                for (let dx = -size; dx <= size; dx++) {
                    if (Math.sqrt(dx * dx + dy * dy) <= size) {
                        const tx = x + dx;
                        const ty = y + dy;
                        if (tx >= 0 && tx < this.tilesX && ty >= 0 && ty < this.tilesY) {
                            this.tiles[ty][tx] = 1;
                        }
                    }
                }
            }
        }
    }
    
    generateCircular() {
        // 円形の部屋
        const centerX = this.tilesX / 2;
        const centerY = this.tilesY / 2;
        const radius = Math.min(this.tilesX, this.tilesY) / 2 - 5;
        
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                const distance = Math.sqrt(
                    Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2)
                );
                if (distance > radius) {
                    this.tiles[y][x] = 1; // 壁
                }
            }
        }
    }
    
    generateCave() {
        // 洞窟風の有機的な形状
        // ノイズベースの生成
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                const noise = this.perlinNoise(x * 0.1, y * 0.1);
                this.tiles[y][x] = noise > 0.3 ? 1 : 0;
            }
        }
        
        // 中央を開ける
        const centerX = this.tilesX / 2;
        const centerY = this.tilesY / 2;
        const clearRadius = 10;
        
        for (let y = -clearRadius; y <= clearRadius; y++) {
            for (let x = -clearRadius; x <= clearRadius; x++) {
                if (x * x + y * y <= clearRadius * clearRadius) {
                    const tx = Math.floor(centerX + x);
                    const ty = Math.floor(centerY + y);
                    if (tx >= 0 && tx < this.tilesX && ty >= 0 && ty < this.tilesY) {
                        this.tiles[ty][tx] = 0;
                    }
                }
            }
        }
    }
    
    generateCross() {
        // 十字型の部屋
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                this.tiles[y][x] = 1; // デフォルトは壁
            }
        }
        
        // 横の通路
        const corridorHeight = 15;
        const yStart = Math.floor((this.tilesY - corridorHeight) / 2);
        for (let y = yStart; y < yStart + corridorHeight; y++) {
            for (let x = 5; x < this.tilesX - 5; x++) {
                this.tiles[y][x] = 0;
            }
        }
        
        // 縦の通路
        const corridorWidth = 15;
        const xStart = Math.floor((this.tilesX - corridorWidth) / 2);
        for (let y = 5; y < this.tilesY - 5; y++) {
            for (let x = xStart; x < xStart + corridorWidth; x++) {
                this.tiles[y][x] = 0;
            }
        }
    }
    
    generateDonut() {
        // ドーナツ型の部屋
        const centerX = this.tilesX / 2;
        const centerY = this.tilesY / 2;
        const outerRadius = Math.min(this.tilesX, this.tilesY) / 2 - 5;
        const innerRadius = outerRadius / 2;
        
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                const distance = Math.sqrt(
                    Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2)
                );
                if (distance > outerRadius || distance < innerRadius) {
                    this.tiles[y][x] = 1; // 壁
                }
            }
        }
    }
    
    // 簡易パーリンノイズ
    perlinNoise(x, y) {
        const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        return n - Math.floor(n);
    }
    
    // 迷路生成
    generateMaze() {
        // 全てを壁で埋める
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                this.tiles[y][x] = 1;
            }
        }
        
        // 再帰的バックトラッキングで迷路を生成
        const stack = [];
        const startX = 1;
        const startY = 1;
        this.tiles[startY][startX] = 0;
        stack.push({ x: startX, y: startY });
        
        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            const neighbors = this.getUnvisitedNeighbors(current.x, current.y, 2);
            
            if (neighbors.length > 0) {
                const next = neighbors[Math.floor(Math.random() * neighbors.length)];
                const wallX = current.x + (next.x - current.x) / 2;
                const wallY = current.y + (next.y - current.y) / 2;
                
                this.tiles[wallY][wallX] = 0;
                this.tiles[next.y][next.x] = 0;
                stack.push(next);
            } else {
                stack.pop();
            }
        }
        
        // いくつかの壁をランダムに削除して通路を広げる
        for (let i = 0; i < 200; i++) {
            const x = 2 + Math.floor(Math.random() * (this.tilesX - 4));
            const y = 2 + Math.floor(Math.random() * (this.tilesY - 4));
            if (this.tiles[y][x] === 1) {
                this.tiles[y][x] = 0;
            }
        }
    }
    
    // 隣接する未訪問セルを取得
    getUnvisitedNeighbors(x, y, distance) {
        const neighbors = [];
        const directions = [
            { dx: 0, dy: -distance },
            { dx: distance, dy: 0 },
            { dx: 0, dy: distance },
            { dx: -distance, dy: 0 }
        ];
        
        for (const dir of directions) {
            const nx = x + dir.dx;
            const ny = y + dir.dy;
            
            if (nx > 0 && nx < this.tilesX - 1 && 
                ny > 0 && ny < this.tilesY - 1 &&
                this.tiles[ny][nx] === 1) {
                neighbors.push({ x: nx, y: ny });
            }
        }
        
        return neighbors;
    }
    
    // 部屋と通路の生成
    generateRoomsAndCorridors() {
        // 全てを壁で埋める
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                this.tiles[y][x] = 1;
            }
        }
        
        // 部屋を配置
        const rooms = [];
        const roomCount = 15 + Math.floor(Math.random() * 10);
        
        for (let i = 0; i < roomCount; i++) {
            const roomWidth = 8 + Math.floor(Math.random() * 15);
            const roomHeight = 8 + Math.floor(Math.random() * 15);
            const x = 2 + Math.floor(Math.random() * (this.tilesX - roomWidth - 4));
            const y = 2 + Math.floor(Math.random() * (this.tilesY - roomHeight - 4));
            
            // 部屋を配置
            const room = { x, y, width: roomWidth, height: roomHeight, centerX: x + roomWidth / 2, centerY: y + roomHeight / 2 };
            rooms.push(room);
            
            for (let ry = y; ry < y + roomHeight; ry++) {
                for (let rx = x; rx < x + roomWidth; rx++) {
                    if (rx < this.tilesX && ry < this.tilesY) {
                        this.tiles[ry][rx] = 0;
                    }
                }
            }
        }
        
        // 部屋同士を通路で接続
        for (let i = 0; i < rooms.length - 1; i++) {
            const roomA = rooms[i];
            const roomB = rooms[i + 1];
            this.createCorridor(
                Math.floor(roomA.centerX), 
                Math.floor(roomA.centerY),
                Math.floor(roomB.centerX),
                Math.floor(roomB.centerY)
            );
        }
        
        // いくつかの追加通路でループを作る
        for (let i = 0; i < 5; i++) {
            const roomA = rooms[Math.floor(Math.random() * rooms.length)];
            const roomB = rooms[Math.floor(Math.random() * rooms.length)];
            if (roomA !== roomB) {
                this.createCorridor(
                    Math.floor(roomA.centerX), 
                    Math.floor(roomA.centerY),
                    Math.floor(roomB.centerX),
                    Math.floor(roomB.centerY)
                );
            }
        }
    }
    
    // 通路を作成
    createCorridor(x1, y1, x2, y2) {
        const width = 3; // 通路の幅
        
        // 水平通路
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        for (let x = minX; x <= maxX; x++) {
            for (let w = -Math.floor(width/2); w <= Math.floor(width/2); w++) {
                if (y1 + w >= 0 && y1 + w < this.tilesY && x >= 0 && x < this.tilesX) {
                    this.tiles[y1 + w][x] = 0;
                }
            }
        }
        
        // 垂直通路
        const minY = Math.min(y1, y2);
        const maxY = Math.max(y1, y2);
        for (let y = minY; y <= maxY; y++) {
            for (let w = -Math.floor(width/2); w <= Math.floor(width/2); w++) {
                if (x2 + w >= 0 && x2 + w < this.tilesX && y >= 0 && y < this.tilesY) {
                    this.tiles[y][x2 + w] = 0;
                }
            }
        }
    }
    
    // 島々の生成
    generateArchipelago() {
        // 全てを壁（水）で埋める
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                this.tiles[y][x] = 1;
            }
        }
        
        // 大きな島を生成
        const islandCount = 8 + Math.floor(Math.random() * 8);
        
        for (let i = 0; i < islandCount; i++) {
            const centerX = Math.floor(Math.random() * this.tilesX);
            const centerY = Math.floor(Math.random() * this.tilesY);
            const radius = 10 + Math.floor(Math.random() * 20);
            
            // 不規則な形の島を生成
            for (let y = -radius; y <= radius; y++) {
                for (let x = -radius; x <= radius; x++) {
                    const distance = Math.sqrt(x * x + y * y);
                    const noise = this.perlinNoise((centerX + x) * 0.1, (centerY + y) * 0.1);
                    
                    if (distance < radius * (0.7 + noise * 0.3)) {
                        const tileX = centerX + x;
                        const tileY = centerY + y;
                        if (tileX >= 0 && tileX < this.tilesX && 
                            tileY >= 0 && tileY < this.tilesY) {
                            this.tiles[tileY][tileX] = 0;
                        }
                    }
                }
            }
        }
        
        // 橋で島を接続
        for (let i = 0; i < islandCount / 2; i++) {
            const x1 = Math.floor(Math.random() * this.tilesX);
            const y1 = Math.floor(Math.random() * this.tilesY);
            const x2 = Math.floor(Math.random() * this.tilesX);
            const y2 = Math.floor(Math.random() * this.tilesY);
            
            this.createBridge(x1, y1, x2, y2);
        }
    }
    
    // 橋を作成
    createBridge(x1, y1, x2, y2) {
        const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = Math.floor(x1 + (x2 - x1) * t);
            const y = Math.floor(y1 + (y2 - y1) * t);
            
            // 橋の幅
            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    const bx = x + dx;
                    const by = y + dy;
                    if (bx >= 0 && bx < this.tilesX && by >= 0 && by < this.tilesY) {
                        this.tiles[by][bx] = 0;
                    }
                }
            }
        }
    }
    
    // マップに追加の複雑さを加える
    addComplexity() {
        // ランダムな障害物を追加
        const obstacleCount = 50 + Math.floor(Math.random() * 100);
        
        for (let i = 0; i < obstacleCount; i++) {
            const x = Math.floor(Math.random() * this.tilesX);
            const y = Math.floor(Math.random() * this.tilesY);
            const size = 1 + Math.floor(Math.random() * 3);
            
            // 小さな壁の塊を追加
            for (let dy = -size; dy <= size; dy++) {
                for (let dx = -size; dx <= size; dx++) {
                    if (Math.random() > 0.3) { // ランダムな形
                        const tx = x + dx;
                        const ty = y + dy;
                        if (tx >= 0 && tx < this.tilesX && ty >= 0 && ty < this.tilesY) {
                            // 既に通行可能な場所にのみ配置
                            if (this.tiles[ty][tx] === 0 && Math.random() > 0.7) {
                                this.tiles[ty][tx] = 1;
                            }
                        }
                    }
                }
            }
        }
        
        // エッジを滑らかにする
        this.smoothEdges();
    }
    
    // エッジを滑らかにする
    smoothEdges() {
        const newTiles = [];
        
        for (let y = 0; y < this.tilesY; y++) {
            newTiles[y] = [];
            for (let x = 0; x < this.tilesX; x++) {
                const wallCount = this.countWallNeighbors(x, y);
                
                if (this.tiles[y][x] === 1) {
                    // 壁の場合、周囲に壁が少なければ削除
                    newTiles[y][x] = wallCount >= 4 ? 1 : 0;
                } else {
                    // 通路の場合、周囲に壁が多ければ追加
                    newTiles[y][x] = wallCount >= 6 ? 1 : 0;
                }
            }
        }
        
        this.tiles = newTiles;
    }
    
    // 隣接する壁の数を数える
    countWallNeighbors(x, y) {
        let count = 0;
        
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                
                const nx = x + dx;
                const ny = y + dy;
                
                if (nx < 0 || nx >= this.tilesX || ny < 0 || ny >= this.tilesY) {
                    count++; // 境界外は壁として扱う
                } else if (this.tiles[ny][nx] === 1) {
                    count++;
                }
            }
        }
        
        return count;
    }
    
    // プレイヤー開始位置に安全地帯を作成
    createSafeZone() {
        // マップ中央に大きな円形の安全地帯を作成
        const centerX = Math.floor(this.tilesX / 2);
        const centerY = Math.floor(this.tilesY / 2);
        const safeRadius = 15; // 安全地帯の半径（タイル単位）
        
        for (let y = -safeRadius; y <= safeRadius; y++) {
            for (let x = -safeRadius; x <= safeRadius; x++) {
                const distance = Math.sqrt(x * x + y * y);
                if (distance <= safeRadius) {
                    const tileX = centerX + x;
                    const tileY = centerY + y;
                    
                    if (tileX >= 0 && tileX < this.tilesX && 
                        tileY >= 0 && tileY < this.tilesY) {
                        this.tiles[tileY][tileX] = 0; // 通行可能にする
                    }
                }
            }
        }
    }
    
    placeDecorations() {
        // 装飾オブジェクトの種類
        const decorTypes = [
            { type: 'rock', size: 30, color: '#666666' },
            { type: 'tree', size: 40, color: '#228B22' },
            { type: 'bush', size: 20, color: '#556B2F' },
            { type: 'crystal', size: 25, color: '#9370DB' },
            { type: 'bones', size: 15, color: '#F5DEB3' }
        ];
        
        // ランダムに装飾を配置（大きなマップに合わせて増やす）
        const decorCount = 500 + Math.floor(Math.random() * 1000);
        
        for (let i = 0; i < decorCount; i++) {
            const x = Math.random() * this.width;
            const y = Math.random() * this.height;
            const tileX = Math.floor(x / this.tileSize);
            const tileY = Math.floor(y / this.tileSize);
            
            // 通行可能な場所にのみ配置
            if (tileX >= 0 && tileX < this.tilesX && 
                tileY >= 0 && tileY < this.tilesY &&
                this.tiles[tileY][tileX] === 0) {
                
                const decor = decorTypes[Math.floor(Math.random() * decorTypes.length)];
                this.decorations.push({
                    x: x,
                    y: y,
                    type: decor.type,
                    size: decor.size * (0.8 + Math.random() * 0.4),
                    color: decor.color,
                    rotation: Math.random() * Math.PI * 2
                });
            }
        }
    }
    
    calculateWalls() {
        // 壁の境界線を計算
        for (let y = 0; y < this.tilesY; y++) {
            for (let x = 0; x < this.tilesX; x++) {
                if (this.tiles[y][x] === 1) {
                    // 隣接する通行可能タイルをチェック
                    const neighbors = [
                        { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
                        { dx: 0, dy: -1 }, { dx: 0, dy: 1 }
                    ];
                    
                    for (const neighbor of neighbors) {
                        const nx = x + neighbor.dx;
                        const ny = y + neighbor.dy;
                        
                        if (nx >= 0 && nx < this.tilesX && 
                            ny >= 0 && ny < this.tilesY &&
                            this.tiles[ny][nx] === 0) {
                            
                            this.walls.push({
                                x: x * this.tileSize,
                                y: y * this.tileSize,
                                width: this.tileSize,
                                height: this.tileSize,
                                side: neighbor
                            });
                            break;
                        }
                    }
                }
            }
        }
    }
    
    // 指定座標が通行可能かチェック
    isWalkable(x, y) {
        const tileX = Math.floor(x / this.tileSize);
        const tileY = Math.floor(y / this.tileSize);
        
        if (tileX < 0 || tileX >= this.tilesX || 
            tileY < 0 || tileY >= this.tilesY) {
            return false;
        }
        
        return this.tiles[tileY][tileX] === 0;
    }
    
    // 壁との衝突をチェック
    checkWallCollision(x, y, radius) {
        // 四隅をチェック
        const points = [
            { x: x - radius, y: y - radius },
            { x: x + radius, y: y - radius },
            { x: x - radius, y: y + radius },
            { x: x + radius, y: y + radius }
        ];
        
        for (const point of points) {
            if (!this.isWalkable(point.x, point.y)) {
                return true;
            }
        }
        
        return false;
    }
    
    // マップを描画
    render(ctx, camera, groundTileImage = null) {
        // 視界内のタイルのみ描画
        const startX = Math.floor(camera.x / this.tileSize);
        const startY = Math.floor(camera.y / this.tileSize);
        const endX = Math.ceil((camera.x + camera.canvas.width) / this.tileSize);
        const endY = Math.ceil((camera.y + camera.canvas.height) / this.tileSize);
        
        // 床タイル
        for (let y = Math.max(0, startY); y <= Math.min(endY, this.tilesY - 1); y++) {
            for (let x = Math.max(0, startX); x <= Math.min(endX, this.tilesX - 1); x++) {
                if (this.tiles[y][x] === 0) {
                    if (groundTileImage) {
                        // field_1.pngを使用してタイル描画
                        ctx.drawImage(
                            groundTileImage,
                            x * this.tileSize,
                            y * this.tileSize,
                            this.tileSize,
                            this.tileSize
                        );
                    } else {
                        // フォールバック：市松模様
                        if ((x + y) % 2 === 0) {
                            ctx.fillStyle = '#2d4a2b';
                        } else {
                            ctx.fillStyle = '#254020';
                        }
                        ctx.fillRect(
                            x * this.tileSize,
                            y * this.tileSize,
                            this.tileSize,
                            this.tileSize
                        );
                    }
                }
            }
        }
        
        // 装飾を描画
        this.decorations.forEach(decor => {
            if (camera.isInView(decor.x, decor.y)) {
                ctx.save();
                ctx.translate(decor.x, decor.y);
                ctx.rotate(decor.rotation);
                
                switch (decor.type) {
                    case 'rock':
                        this.drawRock(ctx, decor);
                        break;
                    case 'tree':
                        this.drawTree(ctx, decor);
                        break;
                    case 'bush':
                        this.drawBush(ctx, decor);
                        break;
                    case 'crystal':
                        this.drawCrystal(ctx, decor);
                        break;
                    case 'bones':
                        this.drawBones(ctx, decor);
                        break;
                }
                
                ctx.restore();
            }
        });
        
        // 壁を描画
        ctx.fillStyle = '#1a1a1a';
        for (let y = Math.max(0, startY); y <= Math.min(endY, this.tilesY - 1); y++) {
            for (let x = Math.max(0, startX); x <= Math.min(endX, this.tilesX - 1); x++) {
                if (this.tiles[y][x] === 1) {
                    // 壁の立体感
                    const wallX = x * this.tileSize;
                    const wallY = y * this.tileSize;
                    
                    // ベース
                    ctx.fillStyle = '#2a2a2a';
                    ctx.fillRect(wallX, wallY, this.tileSize, this.tileSize);
                    
                    // 上面
                    ctx.fillStyle = '#3a3a3a';
                    ctx.fillRect(wallX, wallY, this.tileSize, this.tileSize * 0.3);
                    
                    // グリッド線
                    ctx.strokeStyle = '#1a1a1a';
                    ctx.strokeRect(wallX, wallY, this.tileSize, this.tileSize);
                }
            }
        }
    }
    
    // 装飾オブジェクトの描画関数
    drawRock(ctx, decor) {
        ctx.fillStyle = decor.color;
        ctx.beginPath();
        ctx.moveTo(-decor.size/2, decor.size/3);
        ctx.lineTo(-decor.size/3, -decor.size/3);
        ctx.lineTo(decor.size/3, -decor.size/3);
        ctx.lineTo(decor.size/2, decor.size/3);
        ctx.closePath();
        ctx.fill();
        
        // 影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.ellipse(0, decor.size/2, decor.size/2, decor.size/4, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawTree(ctx, decor) {
        // 幹
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(-decor.size/8, 0, decor.size/4, decor.size/2);
        
        // 葉
        ctx.fillStyle = decor.color;
        ctx.beginPath();
        ctx.arc(0, -decor.size/4, decor.size/2, 0, Math.PI * 2);
        ctx.fill();
        
        // 影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.ellipse(0, decor.size/2, decor.size/3, decor.size/6, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawBush(ctx, decor) {
        ctx.fillStyle = decor.color;
        
        // 複数の円で茂みを表現
        for (let i = 0; i < 3; i++) {
            const offsetX = (i - 1) * decor.size/3;
            ctx.beginPath();
            ctx.arc(offsetX, 0, decor.size/2, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.ellipse(0, decor.size/3, decor.size/2, decor.size/5, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawCrystal(ctx, decor) {
        ctx.fillStyle = decor.color;
        ctx.globalAlpha = 0.8;
        
        // クリスタルの形
        ctx.beginPath();
        ctx.moveTo(0, -decor.size);
        ctx.lineTo(-decor.size/3, 0);
        ctx.lineTo(0, decor.size/2);
        ctx.lineTo(decor.size/3, 0);
        ctx.closePath();
        ctx.fill();
        
        // ハイライト
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.moveTo(0, -decor.size);
        ctx.lineTo(-decor.size/6, -decor.size/3);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.globalAlpha = 1.0;
        
        // 影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.ellipse(0, decor.size/2, decor.size/4, decor.size/8, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawBones(ctx, decor) {
        ctx.strokeStyle = decor.color;
        ctx.lineWidth = 3;
        
        // 骨の形
        ctx.beginPath();
        ctx.moveTo(-decor.size/2, 0);
        ctx.lineTo(decor.size/2, 0);
        ctx.stroke();
        
        // 両端
        ctx.fillStyle = decor.color;
        ctx.beginPath();
        ctx.arc(-decor.size/2, -3, 4, 0, Math.PI * 2);
        ctx.arc(-decor.size/2, 3, 4, 0, Math.PI * 2);
        ctx.arc(decor.size/2, -3, 4, 0, Math.PI * 2);
        ctx.arc(decor.size/2, 3, 4, 0, Math.PI * 2);
        ctx.fill();
    }
} 
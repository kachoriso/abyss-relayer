# 画像実装ガイド

このガイドでは、新しい画像アセット（弾、敵、フィールド背景）をゲームに統合する手順を説明します。

## 📁 新しいディレクトリ構造

```
assets/images/
├── README.md              # メインガイド
├── players/               # プレイヤーキャラクター画像
│   ├── README.md         # プレイヤー画像ガイド
│   └── player_1.png      # メインキャラクター1
├── enemies/               # 敵キャラクター画像
│   ├── README.md         # 敵画像ガイド
│   ├── normal.png        # ノーマル敵
│   ├── fast.png          # 高速敵
│   ├── tank.png          # タンク敵
│   └── shooter.png       # シューター敵
├── projectiles/           # 弾・投射物画像
│   ├── README.md         # 弾画像ガイド
│   ├── default.png       # 基本弾
│   ├── piercing.png      # 貫通弾
│   ├── homing.png        # 追尾弾
│   └── enemy_bullet.png  # 敵弾
└── backgrounds/           # 背景画像
    ├── README.md         # 背景画像ガイド
    ├── field_default.png # デフォルトフィールド
    ├── dungeon_stone.png # 石のダンジョン
    └── tile_grass.png    # 草地タイル
```

## 🔧 実装手順

### 1. 弾の画像実装

**Projectile クラスの修正** (`game.js`)
```javascript
class Projectile {
    constructor(x, y, dirX, dirY, damage, player) {
        // 既存のコード...
        
        // 弾の種類に応じた画像選択
        this.image = new Image();
        this.imageLoaded = false;
        
        // アップグレードに応じた画像選択
        if (player && player.piercing) {
            this.image.src = 'assets/images/projectiles/piercing.png';
        } else if (player && player.homing) {
            this.image.src = 'assets/images/projectiles/homing.png';
        } else if (player && player.freezing) {
            this.image.src = 'assets/images/projectiles/freezing.png';
        } else {
            this.image.src = 'assets/images/projectiles/default.png';
        }
        
        this.image.onload = () => {
            this.imageLoaded = true;
        };
    }
    
    render(ctx) {
        if (this.imageLoaded) {
            // 画像を使用した描画
            const size = this.radius * 2;
            ctx.drawImage(
                this.image,
                this.x - size / 2,
                this.y - size / 2,
                size,
                size
            );
        } else {
            // デフォルト描画（既存のコード）
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = '#ffff00';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
```

### 2. 敵の画像実装

**Enemy クラス系の修正** (`game.js`)
```javascript
class Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        // 既存のコード...
        
        // 敵タイプに応じた画像読み込み
        this.image = new Image();
        this.image.src = 'assets/images/enemies/normal.png';
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
        };
    }
    
    render(ctx) {
        if (this.imageLoaded) {
            // 画像を使用した描画
            const size = this.radius * 2;
            ctx.drawImage(
                this.image,
                this.x - size / 2,
                this.y - size / 2,
                size,
                size
            );
            
            // エリート敵の場合は金色の枠を追加
            if (this.isElite) {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else {
            // デフォルト描画（既存のコード）
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = this.frozen ? '#7dd3fc' : this.color;
            ctx.strokeStyle = this.isElite ? '#ffd700' : (this.frozen ? '#0ea5e9' : this.strokeColor);
            ctx.lineWidth = this.isElite ? 3 : 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }
}

// サブクラスも同様に更新
class FastEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.image.src = 'assets/images/enemies/fast.png';
    }
}

class TankEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.image.src = 'assets/images/enemies/tank.png';
    }
}

class ShooterEnemy extends Enemy {
    constructor(x, y, gameTimeSeconds = 0) {
        super(x, y, gameTimeSeconds);
        this.image.src = 'assets/images/enemies/shooter.png';
    }
}
```

### 3. 敵弾の画像実装

**EnemyProjectile クラスの修正** (`game.js`)
```javascript
class EnemyProjectile {
    constructor(x, y, dirX, dirY, damage) {
        // 既存のコード...
        
        // 敵弾の画像読み込み
        this.image = new Image();
        this.image.src = 'assets/images/projectiles/enemy_bullet.png';
        this.imageLoaded = false;
        this.image.onload = () => {
            this.imageLoaded = true;
        };
    }
    
    render(ctx) {
        if (this.imageLoaded) {
            // 画像を使用した描画
            const size = this.radius * 2;
            ctx.drawImage(
                this.image,
                this.x - size / 2,
                this.y - size / 2,
                size,
                size
            );
        } else {
            // デフォルト描画（既存のコード）
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
```

### 4. フィールド背景の実装

**Game クラスの修正** (`game.js`)
```javascript
class Game {
    constructor() {
        // 既存のコード...
        
        // 背景画像の読み込み（複数対応）
        this.backgroundImages = [];
        this.backgroundImageLoaded = false;
        this.currentBackground = 0;
        
        // 複数の背景画像を読み込み
        const backgroundFiles = [
            'field_default.png',
            'dungeon_stone.png',
            'field_forest.png'
        ];
        
        this.loadBackgrounds(backgroundFiles);
    }
    
    loadBackgrounds(files) {
        let loadedCount = 0;
        
        files.forEach((file, index) => {
            const img = new Image();
            img.src = `assets/images/backgrounds/${file}`;
            img.onload = () => {
                loadedCount++;
                if (loadedCount === files.length) {
                    this.backgroundImageLoaded = true;
                    // ランダムに背景を選択
                    this.currentBackground = Math.floor(Math.random() * this.backgroundImages.length);
                }
            };
            img.onerror = () => {
                loadedCount++;
                if (loadedCount === files.length) {
                    this.backgroundImageLoaded = false;
                }
            };
            this.backgroundImages.push(img);
        });
    }
    
    render() {
        const ctx = this.ctx;
        
        // 背景の描画
        if (this.backgroundImageLoaded && this.backgroundImages.length > 0) {
            // 画像背景
            ctx.drawImage(
                this.backgroundImages[this.currentBackground],
                0, 0,
                this.canvas.width,
                this.canvas.height
            );
        } else {
            // デフォルト背景（既存のグラデーション）
            const gradient = ctx.createRadialGradient(
                this.canvas.width / 2, this.canvas.height / 2, 0,
                this.canvas.width / 2, this.canvas.height / 2, this.canvas.width / 2
            );
            gradient.addColorStop(0, '#1a1a2e');
            gradient.addColorStop(0.5, '#16213e');
            gradient.addColorStop(1, '#0f3460');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }
        
        // 既存の描画コード（プレイヤー、敵、弾など）...
    }
}
```

## 🚀 段階的実装の推奨順序

### フェーズ1: 背景実装
1. `backgrounds/field_default.png` を配置
2. Game クラスに背景読み込み機能を追加
3. テストして動作確認

### フェーズ2: 敵実装
1. `enemies/normal.png` を配置
2. Enemy クラスに画像読み込み機能を追加
3. 他の敵タイプも順次実装

### フェーズ3: 弾実装
1. `projectiles/default.png` を配置
2. Projectile クラスに画像読み込み機能を追加
3. 特殊弾タイプも順次実装

## 🔄 実装後の確認事項

1. **ブラウザ開発者ツールでエラー確認**
2. **画像ファイルの読み込み確認**
3. **ゲーム動作の軽快性確認**
4. **視覚的バランスの確認**

各フェーズごとにテストしながら進めることを強く推奨します。 
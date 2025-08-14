// オブジェクトプールクラス
class ObjectPool {
    constructor() {
        this.pools = new Map();
    }

    // プールからオブジェクトを取得または新規作成
    get(type, createFn) {
        if (!this.pools.has(type)) {
            this.pools.set(type, []);
        }

        const pool = this.pools.get(type);
        const obj = pool.length > 0 ? pool.pop() : createFn();
        obj.isActive = true;
        return obj;
    }

    // オブジェクトをプールに返却
    release(type, obj) {
        if (!this.pools.has(type)) {
            this.pools.set(type, []);
        }

        obj.isActive = false;
        this.pools.get(type).push(obj);
    }

    // プール内のオブジェクトをすべて解放
    clear(type) {
        if (this.pools.has(type)) {
            this.pools.get(type).length = 0;
        }
    }

    // すべてのプールをクリア
    clearAll() {
        this.pools.clear();
    }
}

// プロジェクタイル用プール
class ProjectilePool extends ObjectPool {
    constructor() {
        super();
        this.type = 'projectile';
    }

    create(x, y, dirX, dirY, damage, player) {
        return this.get(this.type, () => new Projectile(x, y, dirX, dirY, damage, player));
    }

    release(projectile) {
        super.release(this.type, projectile);
    }
}

// パーティクル用プール
class ParticlePool extends ObjectPool {
    constructor() {
        super();
        this.type = 'particle';
    }

    create(x, y, vx, vy, color) {
        return this.get(this.type, () => new Particle(x, y, vx, vy, color));
    }

    release(particle) {
        super.release(this.type, particle);
    }
}

// エネミープロジェクタイル用プール
class EnemyProjectilePool extends ObjectPool {
    constructor() {
        super(
            // 作成関数
            () => ({
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                damage: 0,
                radius: 0,
                speed: 0,
                angle: 0,
                distanceTraveled: 0,
                maxDistance: 0,
                shouldRemove: false,
                alpha: 1.0,
                imageLoaded: false,
                image: null
            }),
            // リセット関数
            (obj, x, y, targetX, targetY, damage) => {
                obj.x = x;
                obj.y = y;
                obj.damage = damage;
                obj.radius = 8;
                obj.speed = 200;
                
                const dx = targetX - x;
                const dy = targetY - y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                obj.vx = (dx / distance) * obj.speed;
                obj.vy = (dy / distance) * obj.speed;
                obj.angle = Math.atan2(dy, dx);
                obj.distanceTraveled = 0;
                obj.maxDistance = 1200;
                obj.shouldRemove = false;
                obj.alpha = 1.0;
            },
            30 // 初期プールサイズ
        );
    }
}

// 経験値オーブ用プール
class ExperienceOrbPool extends ObjectPool {
    constructor() {
        super();
        this.type = 'experienceOrb';
    }

    create(x, y, value, size) {
        return this.get(this.type, () => new ExperienceOrb(x, y, value, size));
    }

    release(orb) {
        super.release(this.type, orb);
    }
}

// プール管理クラス
class PoolManager {
    constructor() {
        this.projectilePool = new ProjectilePool();
        this.particlePool = new ParticlePool();
        this.enemyProjectilePool = new EnemyProjectilePool();
        this.experienceOrbPool = new ExperienceOrbPool();
    }
    
    // デバッグ情報を取得
    getStats() {
        return {
            projectiles: {
                active: this.projectilePool.getActiveCount(),
                pooled: this.projectilePool.getPoolCount()
            },
            particles: {
                active: this.particlePool.getActiveCount(),
                pooled: this.particlePool.getPoolCount()
            },
            enemyProjectiles: {
                active: this.enemyProjectilePool.getActiveCount(),
                pooled: this.enemyProjectilePool.getPoolCount()
            },
            experienceOrbs: {
                active: this.experienceOrbPool.getActiveCount(),
                pooled: this.experienceOrbPool.getPoolCount()
            }
        };
    }
} 
// LOD (Level of Detail) システム
// 距離に応じて描画品質を調整してパフォーマンスを最適化

class LODSystem {
    constructor() {
        this.distanceLevels = {
            close: 300,    // 近距離（フルクオリティ）
            medium: 600,   // 中距離（中クオリティ）
            far: 1000     // 遠距離（低クオリティ）
        };
    }

    // オブジェクトのLODレベルを計算
    calculateLOD(objectX, objectY, playerX, playerY) {
        const distance = Math.sqrt(
            Math.pow(objectX - playerX, 2) + 
            Math.pow(objectY - playerY, 2)
        );

        if (distance <= this.distanceLevels.close) {
            return 'high';
        } else if (distance <= this.distanceLevels.medium) {
            return 'medium';
        } else {
            return 'low';
        }
    }

    // LODレベルに応じたレンダリング設定を取得
    getRenderSettings(lodLevel) {
        switch (lodLevel) {
            case 'high':
                return {
                    shadowBlur: 10,
                    particleCount: 1.0,  // 100%
                    animationFPS: 60,
                    imageQuality: 1.0    // 100%
                };
            case 'medium':
                return {
                    shadowBlur: 5,
                    particleCount: 0.5,  // 50%
                    animationFPS: 30,
                    imageQuality: 0.7    // 70%
                };
            case 'low':
                return {
                    shadowBlur: 0,
                    particleCount: 0.2,  // 20%
                    animationFPS: 15,
                    imageQuality: 0.5    // 50%
                };
        }
    }

    // アニメーションフレームをスキップすべきかどうかを判定
    shouldSkipFrame(lodLevel, frameCount) {
        const settings = this.getRenderSettings(lodLevel);
        const frameInterval = Math.floor(60 / settings.animationFPS);
        return frameCount % frameInterval !== 0;
    }
} 
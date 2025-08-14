// デバッグモードシステム
class DebugMode {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.panel = null;
        this.shortcuts = new Map();
        
        // デバッグ設定
        this.settings = {
            enemyLevel: 1,
            enemySpawnMultiplier: 1.0,
            invincible: false,
            oneHitKill: false,
            unlimitedExp: false,
            showHitboxes: false,
            showStats: false,
            timeScale: 1.0,
            autoFire: true,
            enemyTypes: {
                normal: true,
                fast: true,
                tank: true,
                shooter: true
            }
        };
        
        this.init();
    }
    
    init() {
        // デバッグパネルの作成
        this.createDebugPanel();
        
        // キーボードショートカットの設定
        this.setupKeyboardShortcuts();
        
        // デバッグコマンドの登録
        this.registerDebugCommands();
    }
    
    createDebugPanel() {
        // デバッグパネルのHTML
        const panelHTML = `
            <div id="debug-panel" style="
                position: fixed;
                top: 50%;
                left: 10px;
                transform: translateY(-50%);
                background: rgba(0, 0, 0, 0.95);
                color: #00ff00;
                padding: 20px;
                border: 2px solid #00ff00;
                border-radius: 8px;
                font-family: 'Courier New', monospace;
                font-size: 12px;
                max-height: 80vh;
                overflow-y: auto;
                display: none;
                z-index: 10000;
                min-width: 350px;
                max-width: 400px;
                box-shadow: 0 0 20px rgba(0, 255, 0, 0.3);
            ">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3 style="margin: 0; color: #00ff00;">🔧 デバッグモード</h3>
                    <button id="debug-close-btn" style="
                        background: transparent;
                        border: 1px solid #00ff00;
                        color: #00ff00;
                        width: 24px;
                        height: 24px;
                        cursor: pointer;
                        font-size: 16px;
                        line-height: 1;
                        padding: 0;
                        border-radius: 4px;
                        transition: all 0.2s;
                    ">×</button>
                </div>
                
                <!-- プレイヤー設定 -->
                <div class="debug-section">
                    <h4>👤 プレイヤー設定</h4>
                    <div class="debug-checkbox-group">
                        <label class="debug-checkbox"><input type="checkbox" id="debug-invincible"> 無敵モード</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-onehit"> 一撃必殺</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-unlimited-exp"> 無限経験値</label>
                    </div>
                    <div class="debug-slider-group">
                        <label class="debug-slider">
                            <span>移動速度:</span>
                            <input type="range" id="debug-player-speed" min="50" max="500" value="100">
                            <span class="debug-value" id="debug-player-speed-value">100</span>
                        </label>
                        <label class="debug-slider">
                            <span>攻撃力倍率:</span>
                            <input type="range" id="debug-damage-mult" min="1" max="10" value="1">
                            <span class="debug-value" id="debug-damage-mult-value">1</span>x
                        </label>
                    </div>
                </div>
                
                <!-- 敵設定 -->
                <div class="debug-section">
                    <h4>👾 敵設定</h4>
                    <div class="debug-input-group">
                        <label class="debug-input">
                            <span>敵レベル:</span>
                            <input type="number" id="debug-enemy-level" min="1" max="100" value="1">
                        </label>
                    </div>
                    <div class="debug-slider-group">
                        <label class="debug-slider">
                            <span>出現倍率:</span>
                            <input type="range" id="debug-spawn-rate" min="0" max="5" step="0.1" value="1">
                            <span class="debug-value" id="debug-spawn-rate-value">1.0</span>x
                        </label>
                    </div>
                    <h5>敵タイプ有効/無効</h5>
                    <div class="debug-checkbox-group enemy-types">
                        <label class="debug-checkbox"><input type="checkbox" id="debug-enemy-normal" checked> スライムブロブ</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-enemy-fast" checked> ラッシュプリン</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-enemy-tank" checked> アイアンゲル</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-enemy-shooter" checked> ヴォイドガンナー</label>
                    </div>
                    <div class="debug-button-group">
                        <button id="debug-spawn-enemy" class="debug-btn primary">敵をスポーン</button>
                        <button id="debug-clear-enemies" class="debug-btn danger">全敵削除</button>
                    </div>
                </div>
                
                <!-- アップグレード -->
                <div class="debug-section">
                    <h4>⬆️ アップグレード</h4>
                    <select id="debug-upgrade-select" class="debug-select">
                        <option value="">-- アップグレードを選択 --</option>
                    </select>
                    <div class="debug-button-group">
                        <button id="debug-add-upgrade" class="debug-btn primary">取得</button>
                        <button id="debug-level-up" class="debug-btn success">レベルアップ</button>
                    </div>
                    <div class="debug-button-group">
                        <button id="debug-max-upgrades" class="debug-btn warning">全て最大化</button>
                        <button id="debug-reset-upgrades" class="debug-btn danger">リセット</button>
                    </div>
                </div>
                
                <!-- ゲーム設定 -->
                <div class="debug-section">
                    <h4>⚙️ ゲーム設定</h4>
                    <div class="debug-slider-group">
                        <label class="debug-slider">
                            <span>ゲーム速度:</span>
                            <input type="range" id="debug-time-scale" min="0.1" max="5" step="0.1" value="1">
                            <span class="debug-value" id="debug-time-scale-value">1.0</span>x
                        </label>
                    </div>
                    <div class="debug-checkbox-group">
                        <label class="debug-checkbox"><input type="checkbox" id="debug-show-hitbox"> ヒットボックス表示</label>
                        <label class="debug-checkbox"><input type="checkbox" id="debug-show-stats"> 統計情報表示</label>
                    </div>
                    <div class="debug-button-group">
                        <button id="debug-add-exp" class="debug-btn primary">経験値+1000</button>
                        <button id="debug-heal-full" class="debug-btn success">HP全回復</button>
                    </div>
                </div>
                
                <!-- ショートカット一覧 -->
                <div class="debug-section">
                    <h4>⌨️ ショートカット</h4>
                    <div style="font-size: 11px; line-height: 1.4;">
                        <code>F1</code> - デバッグパネル表示/非表示<br>
                        <code>F2</code> - 無敵モード切替<br>
                        <code>F3</code> - 一撃必殺切替<br>
                        <code>F4</code> - レベルアップ<br>
                        <code>F5</code> - 敵全削除<br>
                        <code>F6</code> - HP全回復<br>
                        <code>F7</code> - ゲーム速度リセット<br>
                        <code>F8</code> - ヒットボックス表示<br>
                        <code>1-9</code> - アップグレード即取得
                    </div>
                </div>
                
                <!-- 統計情報 -->
                <div id="debug-stats" class="debug-section" style="display: none;">
                    <h4>📊 統計情報</h4>
                    <div id="debug-stats-content" style="font-size: 11px;"></div>
                </div>
            </div>
            
            <style>
                #debug-close-btn:hover {
                    background: #00ff00;
                    color: #000;
                }
                
                .debug-section {
                    margin-bottom: 20px;
                    padding-bottom: 20px;
                    border-bottom: 1px solid rgba(0, 255, 0, 0.3);
                }
                
                .debug-section:last-child {
                    border-bottom: none;
                }
                
                .debug-section h4 {
                    margin: 0 0 12px 0;
                    color: #00ff00;
                    font-size: 14px;
                    font-weight: bold;
                }
                
                .debug-section h5 {
                    margin: 10px 0 8px 0;
                    color: #00ff00;
                    font-size: 12px;
                    opacity: 0.8;
                }
                
                .debug-checkbox-group {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    margin-bottom: 12px;
                }
                
                .debug-checkbox-group.enemy-types {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                }
                
                .debug-checkbox {
                    display: flex;
                    align-items: center;
                    cursor: pointer;
                    padding: 4px 8px;
                    border-radius: 4px;
                    transition: background 0.2s;
                }
                
                .debug-checkbox:hover {
                    background: rgba(0, 255, 0, 0.1);
                }
                
                .debug-checkbox input {
                    margin-right: 8px;
                    cursor: pointer;
                }
                
                .debug-slider-group {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    margin-bottom: 12px;
                }
                
                .debug-slider {
                    display: grid;
                    grid-template-columns: 100px 1fr 50px;
                    align-items: center;
                    gap: 10px;
                }
                
                .debug-slider span:first-child {
                    font-size: 12px;
                }
                
                .debug-slider input[type="range"] {
                    width: 100%;
                    cursor: pointer;
                }
                
                .debug-value {
                    text-align: right;
                    font-weight: bold;
                    color: #00ff00;
                }
                
                .debug-input-group {
                    margin-bottom: 12px;
                }
                
                .debug-input {
                    display: grid;
                    grid-template-columns: 100px 1fr;
                    align-items: center;
                    gap: 10px;
                }
                
                .debug-input input[type="number"] {
                    background: rgba(0, 255, 0, 0.1);
                    border: 1px solid #00ff00;
                    color: #00ff00;
                    padding: 6px;
                    border-radius: 4px;
                    font-family: 'Courier New', monospace;
                    width: 100%;
                }
                
                .debug-select {
                    width: 100%;
                    background: rgba(0, 255, 0, 0.1);
                    color: #00ff00;
                    border: 1px solid #00ff00;
                    padding: 8px;
                    border-radius: 4px;
                    font-family: 'Courier New', monospace;
                    font-size: 12px;
                    margin-bottom: 10px;
                    cursor: pointer;
                }
                
                .debug-select option {
                    background: #000;
                    padding: 4px;
                }
                
                .debug-select option:disabled {
                    color: #666;
                    cursor: not-allowed;
                }
                
                .debug-select optgroup {
                    background: #000;
                    color: #00ff00;
                    font-weight: bold;
                    font-style: normal;
                }
                
                .debug-select optgroup option {
                    font-weight: normal;
                    padding-left: 12px;
                }
                
                .debug-button-group {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 8px;
                    margin-top: 8px;
                }
                
                .debug-btn {
                    background: rgba(0, 255, 0, 0.2);
                    color: #00ff00;
                    border: 1px solid #00ff00;
                    padding: 8px 12px;
                    cursor: pointer;
                    font-family: 'Courier New', monospace;
                    font-size: 12px;
                    border-radius: 4px;
                    transition: all 0.2s;
                    font-weight: bold;
                }
                
                .debug-btn:hover {
                    background: rgba(0, 255, 0, 0.3);
                    transform: translateY(-1px);
                    box-shadow: 0 2px 8px rgba(0, 255, 0, 0.3);
                }
                
                .debug-btn:active {
                    transform: translateY(0);
                }
                
                .debug-btn.primary {
                    background: rgba(0, 150, 255, 0.2);
                    border-color: #0096ff;
                    color: #0096ff;
                }
                
                .debug-btn.primary:hover {
                    background: rgba(0, 150, 255, 0.3);
                    box-shadow: 0 2px 8px rgba(0, 150, 255, 0.3);
                }
                
                .debug-btn.success {
                    background: rgba(0, 255, 0, 0.2);
                    border-color: #00ff00;
                    color: #00ff00;
                }
                
                .debug-btn.warning {
                    background: rgba(255, 200, 0, 0.2);
                    border-color: #ffc800;
                    color: #ffc800;
                }
                
                .debug-btn.warning:hover {
                    background: rgba(255, 200, 0, 0.3);
                    box-shadow: 0 2px 8px rgba(255, 200, 0, 0.3);
                }
                
                .debug-btn.danger {
                    background: rgba(255, 0, 0, 0.2);
                    border-color: #ff0000;
                    color: #ff0000;
                }
                
                .debug-btn.danger:hover {
                    background: rgba(255, 0, 0, 0.3);
                    box-shadow: 0 2px 8px rgba(255, 0, 0, 0.3);
                }
                
                #debug-stats-content {
                    background: rgba(0, 255, 0, 0.05);
                    padding: 10px;
                    border-radius: 4px;
                    line-height: 1.6;
                }
                
                /* カスタムスクロールバー */
                #debug-panel::-webkit-scrollbar {
                    width: 8px;
                }
                
                #debug-panel::-webkit-scrollbar-track {
                    background: rgba(0, 255, 0, 0.1);
                    border-radius: 4px;
                }
                
                #debug-panel::-webkit-scrollbar-thumb {
                    background: rgba(0, 255, 0, 0.5);
                    border-radius: 4px;
                }
                
                #debug-panel::-webkit-scrollbar-thumb:hover {
                    background: rgba(0, 255, 0, 0.7);
                }
            </style>
        `;
        
        // パネルを追加
        const div = document.createElement('div');
        div.innerHTML = panelHTML;
        document.body.appendChild(div.firstElementChild);
        
        this.panel = document.getElementById('debug-panel');
    }
    
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (!this.enabled && e.key === 'F1') {
                e.preventDefault();
                this.toggle();
                return;
            }
            
            if (!this.enabled) return;
            
            switch(e.key) {
                case 'F1':
                    e.preventDefault();
                    this.toggle();
                    break;
                case 'F2':
                    e.preventDefault();
                    this.toggleInvincible();
                    break;
                case 'F3':
                    e.preventDefault();
                    this.toggleOneHitKill();
                    break;
                case 'F4':
                    e.preventDefault();
                    this.levelUp();
                    break;
                case 'F5':
                    e.preventDefault();
                    this.clearAllEnemies();
                    break;
                case 'F6':
                    e.preventDefault();
                    this.healFull();
                    break;
                case 'F7':
                    e.preventDefault();
                    this.resetTimeScale();
                    break;
                case 'F8':
                    e.preventDefault();
                    this.toggleHitboxes();
                    break;
            }
            
            // 数字キーでアップグレード
            if (e.key >= '1' && e.key <= '9') {
                e.preventDefault();
                const index = parseInt(e.key) - 1;
                this.quickUpgrade(index);
            }
        });
    }
    
    registerDebugCommands() {
        // 閉じるボタン
        document.getElementById('debug-close-btn').addEventListener('click', () => {
            this.toggle();
        });
        
        // プレイヤー設定
        document.getElementById('debug-invincible').addEventListener('change', (e) => {
            this.settings.invincible = e.target.checked;
        });
        
        document.getElementById('debug-onehit').addEventListener('change', (e) => {
            this.settings.oneHitKill = e.target.checked;
        });
        
        document.getElementById('debug-unlimited-exp').addEventListener('change', (e) => {
            this.settings.unlimitedExp = e.target.checked;
        });
        
        document.getElementById('debug-player-speed').addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            document.getElementById('debug-player-speed-value').textContent = value;
            if (this.game.player) {
                this.game.player.speed = value;
            }
        });
        
        document.getElementById('debug-damage-mult').addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            document.getElementById('debug-damage-mult-value').textContent = value;
            if (this.game.player) {
                this.game.player.damageMultiplier = value;
            }
        });
        
        // 敵設定
        document.getElementById('debug-enemy-level').addEventListener('change', (e) => {
            this.settings.enemyLevel = parseInt(e.target.value);
        });
        
        document.getElementById('debug-spawn-rate').addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.settings.enemySpawnMultiplier = value;
            document.getElementById('debug-spawn-rate-value').textContent = value.toFixed(1);
        });
        
        // 敵タイプ設定
        ['normal', 'fast', 'tank', 'shooter'].forEach(type => {
            document.getElementById(`debug-enemy-${type}`).addEventListener('change', (e) => {
                this.settings.enemyTypes[type] = e.target.checked;
            });
        });
        
        // ボタンイベント
        document.getElementById('debug-spawn-enemy').addEventListener('click', () => {
            this.spawnEnemyAtMouse();
        });
        
        document.getElementById('debug-clear-enemies').addEventListener('click', () => {
            this.clearAllEnemies();
        });
        
        document.getElementById('debug-add-upgrade').addEventListener('click', () => {
            const select = document.getElementById('debug-upgrade-select');
            if (select.value) {
                this.addUpgrade(select.value);
            }
        });
        
        document.getElementById('debug-level-up').addEventListener('click', () => {
            this.levelUp();
        });
        
        document.getElementById('debug-max-upgrades').addEventListener('click', () => {
            this.maxAllUpgrades();
        });
        
        document.getElementById('debug-reset-upgrades').addEventListener('click', () => {
            this.resetUpgrades();
        });
        
        document.getElementById('debug-add-exp').addEventListener('click', () => {
            this.addExperience(1000);
        });
        
        document.getElementById('debug-heal-full').addEventListener('click', () => {
            this.healFull();
        });
        
        // ゲーム設定
        document.getElementById('debug-time-scale').addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.settings.timeScale = value;
            document.getElementById('debug-time-scale-value').textContent = value.toFixed(1);
        });
        
        document.getElementById('debug-show-hitbox').addEventListener('change', (e) => {
            this.settings.showHitboxes = e.target.checked;
        });
        
        document.getElementById('debug-show-stats').addEventListener('change', (e) => {
            this.settings.showStats = e.target.checked;
            document.getElementById('debug-stats').style.display = e.target.checked ? 'block' : 'none';
        });
    }
    
    toggle() {
        this.enabled = !this.enabled;
        this.panel.style.display = this.enabled ? 'block' : 'none';
        
        if (this.enabled) {
            // パネルが表示された後に選択肢を更新
            setTimeout(() => {
                this.populateUpgradeSelect();
            }, 10);
            console.log('🔧 デバッグモード有効化');
        } else {
            console.log('🔧 デバッグモード無効化');
        }
    }
    
    populateUpgradeSelect() {
        const select = document.getElementById('debug-upgrade-select');
        if (!select) {
            console.error('デバッグ: アップグレード選択要素が見つかりません');
            return;
        }
        
        select.innerHTML = '<option value="">-- アップグレードを選択 --</option>';
        
        console.log('デバッグ: Game インスタンス', this.game);
        console.log('デバッグ: upgrades配列', this.game.upgrades);
        console.log('デバッグ: upgrades配列の長さ', this.game.upgrades ? this.game.upgrades.length : 'undefined');
        
        if (this.game.upgrades && this.game.upgrades.length > 0) {
            // レアリティで分類
            const groupedUpgrades = {
                common: [],
                rare: [],
                epic: []
            };
            
            this.game.upgrades.forEach((upgrade, index) => {
                const rarity = upgrade.rarity || 'common';
                if (!groupedUpgrades[rarity]) {
                    groupedUpgrades[rarity] = [];
                }
                groupedUpgrades[rarity].push({ upgrade, index });
            });
            
            // レアリティごとにoptgroupを作成
            const rarityLabels = {
                common: 'コモン',
                rare: 'レア',
                epic: 'エピック'
            };
            
            ['common', 'rare', 'epic'].forEach(rarity => {
                if (groupedUpgrades[rarity] && groupedUpgrades[rarity].length > 0) {
                    const optgroup = document.createElement('optgroup');
                    optgroup.label = rarityLabels[rarity] || rarity;
                    
                    groupedUpgrades[rarity].forEach(({ upgrade, index }) => {
                        const option = document.createElement('option');
                        option.value = index;
                        
                        // 説明を取得（関数の場合は実行）
                        let description = upgrade.description;
                        if (typeof description === 'function') {
                            try {
                                description = description();
                            } catch (e) {
                                console.error('説明関数の実行エラー:', e);
                                description = '説明を取得できません';
                            }
                        }
                        
                        // アップグレード名と簡易説明を表示
                        option.textContent = `${upgrade.name} - ${description}`;
                        
                        // 最大レベルの場合は[MAX]を追加
                        if (upgrade.isMaxed && upgrade.isMaxed()) {
                            option.textContent += ' [MAX]';
                            option.disabled = true;
                        }
                        
                        optgroup.appendChild(option);
                    });
                    
                    select.appendChild(optgroup);
                }
            });
            
            console.log('デバッグ: アップグレード選択肢を', select.options.length - 1, '個追加しました');
        } else {
            console.warn('デバッグ: アップグレード配列が空です');
            const option = document.createElement('option');
            option.textContent = 'アップグレードが見つかりません';
            option.disabled = true;
            select.appendChild(option);
        }
    }
    
    // デバッグ機能
    toggleInvincible() {
        this.settings.invincible = !this.settings.invincible;
        document.getElementById('debug-invincible').checked = this.settings.invincible;
        console.log(`無敵モード: ${this.settings.invincible ? 'ON' : 'OFF'}`);
    }
    
    toggleOneHitKill() {
        this.settings.oneHitKill = !this.settings.oneHitKill;
        document.getElementById('debug-onehit').checked = this.settings.oneHitKill;
        console.log(`一撃必殺: ${this.settings.oneHitKill ? 'ON' : 'OFF'}`);
    }
    
    toggleHitboxes() {
        this.settings.showHitboxes = !this.settings.showHitboxes;
        document.getElementById('debug-show-hitbox').checked = this.settings.showHitboxes;
    }
    
    levelUp() {
        if (this.game.player) {
            this.game.player.experience = this.game.player.experienceToNext;
            console.log('レベルアップ！');
        }
    }
    
    clearAllEnemies() {
        this.game.enemies = [];
        this.game.enemyProjectiles = [];
        console.log('全敵削除');
    }
    
    healFull() {
        if (this.game.player) {
            this.game.player.hp = this.game.player.maxHp;
            console.log('HP全回復');
        }
    }
    
    resetTimeScale() {
        this.settings.timeScale = 1.0;
        document.getElementById('debug-time-scale').value = 1;
        document.getElementById('debug-time-scale-value').textContent = '1.0';
    }
    
    addExperience(amount) {
        if (this.game.player) {
            this.game.player.experience += amount;
            console.log(`経験値 +${amount}`);
        }
    }
    
    addUpgrade(index) {
        const upgrade = this.game.upgrades[index];
        if (upgrade && upgrade.effect) {
            upgrade.effect.call(this.game);
            this.game.acquiredUpgrades.push(upgrade.name);
            console.log(`アップグレード取得: ${upgrade.name}`);
        }
    }
    
    quickUpgrade(index) {
        if (index < this.game.upgrades.length) {
            this.addUpgrade(index);
        }
    }
    
    maxAllUpgrades() {
        this.game.upgrades.forEach((upgrade, index) => {
            if (!upgrade.isMaxed || !upgrade.isMaxed()) {
                for (let i = 0; i < 10; i++) {
                    this.addUpgrade(index);
                    if (upgrade.isMaxed && upgrade.isMaxed()) break;
                }
            }
        });
        console.log('全アップグレード最大化');
    }
    
    resetUpgrades() {
        if (this.game.player) {
            // プレイヤーステータスリセット
            this.game.player.damage = 10;
            this.game.player.attackSpeed = 1000;
            this.game.player.speed = 100;
            this.game.player.maxHp = 100;
            this.game.player.hp = 100;
            this.game.player.attackRange = 800;
            this.game.player.projectileCount = 1;
            this.game.player.multiShot = 1;
            this.game.player.multiCastLevel = 0;
            this.game.player.piercing = false;
            this.game.player.piercingLevel = 0;
            this.game.player.homing = false;
            this.game.player.hasHoming = false;
            this.game.player.freezing = false;
            this.game.player.splitting = false;
            this.game.player.vampiric = false;
            this.game.player.vampiricLevel = 0;
            this.game.player.magnetism = false;
            this.game.player.magnetismLevel = 0;
            this.game.player.shield = false;
            this.game.player.projectileSpeed = 1;
            
            this.game.acquiredUpgrades = [];
            console.log('アップグレードリセット');
        }
    }
    
    spawnEnemyAtMouse() {
        const types = [];
        if (this.settings.enemyTypes.normal) types.push('normal');
        if (this.settings.enemyTypes.fast) types.push('fast');
        if (this.settings.enemyTypes.tank) types.push('tank');
        if (this.settings.enemyTypes.shooter) types.push('shooter');
        
        if (types.length === 0) return;
        
        const type = types[Math.floor(Math.random() * types.length)];
        const x = Math.random() * this.game.canvas.width;
        const y = Math.random() * this.game.canvas.height;
        
        let enemy;
        switch(type) {
            case 'fast':
                enemy = new FastEnemy(x, y, this.game);
                break;
            case 'tank':
                enemy = new TankEnemy(x, y, this.game);
                break;
            case 'shooter':
                enemy = new ShooterEnemy(x, y, this.game);
                break;
            default:
                enemy = new Enemy(x, y, this.game);
        }
        
        // デバッグレベル適用
        const levelMultiplier = Math.pow(1.1, this.settings.enemyLevel - 1);
        enemy.hp *= levelMultiplier;
        enemy.maxHp *= levelMultiplier;
        enemy.damage *= levelMultiplier;
        
        this.game.enemies.push(enemy);
    }
    
    updateStats() {
        if (!this.settings.showStats) return;
        
        const statsContent = document.getElementById('debug-stats-content');
        if (!statsContent) return;
        
        const stats = `
            FPS: ${Math.round(1000 / 16)}<br>
            敵数: ${this.game.enemies.length}<br>
            弾数: ${this.game.projectiles.length}<br>
            敵弾数: ${this.game.enemyProjectiles.length}<br>
            パーティクル: ${this.game.particles.length}<br>
            経験値オーブ: ${this.game.experienceOrbs.length}<br>
            ゲーム時間: ${Math.floor(this.game.gameTime / 1000)}秒<br>
            プレイヤーLv: ${this.game.player ? this.game.player.level : 0}<br>
            スコア: ${this.game.score}
        `;
        
        statsContent.innerHTML = stats;
    }
    
    // ヒットボックス描画
    drawHitboxes(ctx) {
        if (!this.settings.showHitboxes) return;
        
        ctx.save();
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        
        // プレイヤー
        if (this.game.player) {
            ctx.beginPath();
            ctx.arc(this.game.player.x, this.game.player.y, this.game.player.radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        // 敵
        ctx.strokeStyle = '#ff0000';
        this.game.enemies.forEach(enemy => {
            ctx.beginPath();
            ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
            ctx.stroke();
        });
        
        // 弾
        ctx.strokeStyle = '#ffff00';
        this.game.projectiles.forEach(proj => {
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
            ctx.stroke();
        });
        
        // 敵弾
        ctx.strokeStyle = '#ff00ff';
        this.game.enemyProjectiles.forEach(proj => {
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
            ctx.stroke();
        });
        
        ctx.restore();
    }
    
    // ゲームループへの統合
    applyDebugEffects() {
        if (!this.enabled) return;
        
        // 無敵モード
        if (this.settings.invincible && this.game.player) {
            this.game.player.invulnerableTime = 1000;
        }
        
        // 一撃必殺
        if (this.settings.oneHitKill && this.game.player) {
            this.game.player.damage = 999999;
        }
        
        // 無限経験値
        if (this.settings.unlimitedExp && this.game.player) {
            this.game.player.experience = this.game.player.experienceToNext - 1;
        }
        
        // 統計更新
        this.updateStats();
    }
} 
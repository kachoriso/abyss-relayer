# 画像アセット配置ガイド

このディレクトリには「Abyss Relayer」で使用される画像ファイルを配置します。

## ディレクトリ構造

```
assets/images/
├── README.md              # このファイル
├── players/               # プレイヤーキャラクター画像
│   ├── README.md
│   ├── player_1.png       # メインキャラクター1
│   ├── player_2.png       # サブキャラクター2
│   └── player_mage.png    # 魔法使いキャラクター
├── enemies/               # 敵キャラクター画像
│   ├── README.md
│   ├── normal.png         # ノーマル敵
│   ├── fast.png           # 高速敵
│   ├── tank.png           # タンク敵
│   └── shooter.png        # シューター敵
├── projectiles/           # 弾・投射物画像
│   ├── README.md
│   ├── default.png        # 基本弾
│   ├── piercing.png       # 貫通弾
│   ├── homing.png         # 追尾弾
│   └── enemy_bullet.png   # 敵弾
└── backgrounds/           # 背景画像
    ├── README.md
    ├── field_default.png  # デフォルトフィールド
    ├── dungeon_stone.png  # 石のダンジョン
    └── tile_grass.png     # 草地タイル
```

## カテゴリ別ガイド

### 🧙 プレイヤーキャラクター
- **場所**: `assets/images/players/`
- **形式**: `player_X.png` または `player_{type}.png`
- **現在**: `player_1.png` 使用中
- **詳細**: `players/README.md` 参照

### 👹 敵キャラクター
- **場所**: `assets/images/enemies/`
- **形式**: `{type}.png` (normal, fast, tank, shooter)
- **仕様**: 64x64px〜128x128px, PNG推奨
- **詳細**: `enemies/README.md` 参照

### 💫 弾・投射物
- **場所**: `assets/images/projectiles/`
- **形式**: `{type}.png` (default, piercing, homing等)
- **仕様**: 16x16px〜64x64px, PNG推奨
- **詳細**: `projectiles/README.md` 参照

### 🏞️ 背景
- **場所**: `assets/images/backgrounds/`
- **形式**: `{theme}_{type}.png`
- **仕様**: 1200x800px または タイル用小サイズ
- **詳細**: `backgrounds/README.md` 参照

## 配置手順

1. **カテゴリを決定**
   - プレイヤー → `players/`
   - 敵 → `enemies/`
   - 弾 → `projectiles/`
   - 背景 → `backgrounds/`

2. **ファイル名を確認**
   - 各ディレクトリのREADMEで命名規則を確認
   - 英数字とアンダースコアのみ使用

3. **適切なディレクトリに配置**
   ```
   /Users/kato/dev/abyss-relayer/assets/images/[category]/
   ```

4. **実装依頼**
   - 「○○の画像を配置しました」とお知らせください
   - 自動的にゲームに統合するコードを追加します

## 実装の優先順位

### 🥇 高優先度（視覚的インパクト大）
1. **背景画像** - ゲーム全体の雰囲気向上
2. **敵キャラクター** - 戦闘体験の向上
3. **追加プレイヤー** - キャラクター選択の幅拡大

### 🥈 中優先度（ゲームプレイ向上）
1. **基本弾** - 攻撃の視覚的改善
2. **特殊弾** - アップグレードの差別化
3. **敵弾** - 被弾回避の明確化

### 🥉 低優先度（将来拡張）
1. **追加背景** - ステージバリエーション
2. **ボス敵** - 特別な戦闘体験
3. **エフェクト** - 演出強化

## 技術的詳細

- **サポート形式**: PNG, JPG, WebP
- **透明背景**: PNG推奨（キャラクター、弾、敵）
- **最適化**: 適度にファイルサイズを圧縮
- **フォールバック**: 画像読み込み失敗時は既存図形を使用

## 現在の実装状況

- ✅ **プレイヤー**: 画像実装済み（player_1.png）
- ✅ **弾**: 画像実装済み（bullet_1.png、3.3倍サイズ表示、回転対応）
- ✅ **敵**: 画像実装済み（enemy_1.png、5倍サイズ表示）
- ✅ **背景**: タイル画像実装済み（field_1.png、小タイルパターン）

どのカテゴリから配置を始めますか？各専用ディレクトリのREADMEで詳細な仕様をご確認いただけます！ 
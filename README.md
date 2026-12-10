# ドパガキキイッパツ

スマホ1台でみんなで遊べる（1人 vs CPU対戦も対応）、3D物理爆散・黒ひげ系パーティーゲームです。

## プレイURL

https://yu-os.github.io/kurogeki1patsu/

※ HTTPS配信＆PWA対応のため、スマホブラウザから「ホーム画面に追加」するとアプリのように全画面で遊べます。

## 主な特徴

- **ローカル対戦 & 1人vsCPUモード**: 2〜8人の1台回し対戦に加え、1タップで「あなた vs CPU」や人間・CPU混在対戦が可能（1発アウト即終了 / サバイバル脱落制の両対応）
- **選べる6種の剣**: 王道海賊剣・レーザーブレード・国産長ネギ・ピコピコハンマー・巨大バナナ・黄金の聖剣（見た目・SE・パーティクル・物理挙動が変化）
- **シュールキャラ & 写真顔貼付**: 内蔵キャラ5種に加え、スマホの写真・カメラ画像を端末内処理のみで3Dキャラの顔に貼付可能
- **3D物理爆散 & 演出**: Three.js + Rapier3D による曲面木樽の爆散、全身ラグドール物理、押し込み連動カメラ＆寸止め・フェイント演出、Web Audio API による合成SE・ボイス風SE・3段階進化BGM

## 技術スタック

- React + TypeScript + Vite + Tailwind CSS
- Three.js（`RoomEnvironment` + `UnrealBloomPass`）
- Rapier3D（`@dimforge/rapier3d-compat`）
- Web Audio API（完全クライアントサイド・外部音声アセット不要）

## ローカル開発

```bash
npm install
npm run dev
```

ビルド確認:

```bash
npm run build
```

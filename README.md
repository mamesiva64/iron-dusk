# IRON DUSK

**[ブラウザで遊ぶ · Play now](https://mamesiva64.github.io/iron-dusk/)**

PC・スマホ対応の3D戦車ゲームです。ウェーブ1は夕暮れ、2は日没直後、3以降は月夜の市街戦です。外壁が崩れた穴から建物の奥が見え、坂道や瓦礫を乗り越えると左右の履帯が地形に沿って動きます。次々と現れる敵を相手に、何ウェーブまで生き残れるか挑戦してください。

| タイトル · Title | プレイ画面 · Gameplay |
| --- | --- |
| ![夕焼けの市街地と戦車、ヘリを描いたタイトル画面](https://raw.githubusercontent.com/mamesiva64/iron-dusk/7019e3a67564f10ea723bf5ad6deb6f165f7e796/docs/images/title.jpg) | ![月明かりと街灯が照らすウェーブ3の市街地](https://raw.githubusercontent.com/mamesiva64/iron-dusk/7019e3a67564f10ea723bf5ad6deb6f165f7e796/docs/images/gameplay.jpg) |

Fight through dusk in Wave 1 and twilight in Wave 2. From Wave 3 onward, the city is lit by moonlight, streetlights and windows. Buildings break apart in sections, and individual wheels follow the rubble under each track. Play in a WebGL 2 browser on desktop or mobile.

**原作 / Original**　[@mamesiva64](https://x.com/mamesiva64) · [IRON DUSK](https://mamesiva64.github.io/iron-dusk/) · [GitHub](https://github.com/mamesiva64/iron-dusk)

## 制作の流れと使用技術 · How it was made

IRON DUSK は、AIと対話しながら少しずつ作ったゲームです。試作をブラウザで動かし、「段差で転輪が一つずつ上がってほしい」「ビルを段階的に壊したい」といった要望を伝え、実装とプレイテストを重ねました。夜の市街戦やスマホの左右スティック操作も、こうしたやり取りから生まれました。

Development took many rounds of conversation with AI. Each browser playtest led to more specific requests, like making individual wheels rise over bumps or letting buildings collapse in stages. Night battles and twin-stick controls on mobile grew out of the same process.

| 用途 · Role | 使用したもの · Tools and techniques |
| --- | --- |
| AI開発支援 · Coding and testing | GPT-6.3-Astra |
| タイトル画・ロゴ・テクスチャ · Title art, logo and textures | 画像生成スキル · Image generation skill |
| 戦車・ヘリ・建物の3Dモデル · 3D models | JavaScriptでThree.jsの立体を組み合わせて生成 · Built in JavaScript from Three.js geometry |
| 3D描画 · Rendering | Three.js r187 / WebGL 2 |
| 窓の疑似室内表現 · Simulated interiors | **Interior Mapping**（視点に応じて窓越しに見える室内の奥行きをGLSLで再現） · A GLSL shader simulates depth inside rooms as the camera moves. |
| ガラスの反射・画面効果 · Glass reflections and post-processing | GLSLシェーダー · GLSL shaders |
| 効果音 · Sound effects | 効果音ラボ（Sound Effect Lab） / Freesound（YleArkisto） |
| 公開 · Hosting | GitHub Pages |

## スマホ · Mobile

横画面推奨。左スティックで移動・旋回、右スティックで照準を動かします。右は押すと発射、長押しで連射します。照準だけ動かすにはスティックの外をドラッグしてください。右上の「Ⅱ」で一時停止できます。

iPhoneではSafariの「共有」から「ホーム画面に追加」を選び、「ウェブアプリとして開く」があればオンにして追加します。ホーム画面の戦車アイコンから起動できます。

Use the left stick to drive and the right stick to aim and fire. Hold to keep firing or drag outside the sticks to aim without firing. Tap Ⅱ to pause. On iPhone, choose **Share → Add to Home Screen** in Safari and enable **Open as Web App** if shown.

<img src="https://raw.githubusercontent.com/mamesiva64/iron-dusk/7019e3a67564f10ea723bf5ad6deb6f165f7e796/docs/images/mobile.jpg" alt="Mobile controls with the steering stick on the left and the aiming and firing stick on the right" width="580">

## PC · Desktop

| Input | English | 日本語 |
| --- | --- | --- |
| W / S | Move | 前後進 |
| A / D | Turn | 旋回 |
| Mouse / click | Aim / fire | 照準・発射 |
| M | Mute | 消音 |
| Esc | Pause and access settings | 一時停止・設定 |
| R after game over | Return to title | タイトルへ戻る |

## 設定 · Settings

タイトル画面と一時停止画面で直接、日本語・英語、画質、画面の揺れを変更できます。揺れは 0% でオフになります。設定はブラウザに保存されます。シネマティック画質では、光のにじみや光芒、周辺減光、接地部分の陰影が加わります。

The title and pause screens let you switch languages, choose graphics quality and adjust camera shake. Set shake to 0% to disable it. Low mode disables dynamic shadows. Cinematic mode adds ambient occlusion, bloom, light shafts and a vignette.

## 利用条件 · Terms of use

プレイ動画の投稿・実況配信は自由です。ゲーム本体・コード・画像等の外部へのコピー、再配布、別サイトでの公開は改変版も含めて無断ではできません。[利用条件の全文](LICENSE)

Gameplay videos and livestreams are welcome. Copying the game, code or artwork elsewhere, redistributing it or hosting it on another site requires prior permission, including for modified versions. [Full terms](LICENSE)

## Credits

- Three.js r187, © 2010–2026 Three.js Authors. MIT license included in index.html.
- Effects from [Sound Effect Lab](https://soundeffect-lab.info/) under its [terms of use](https://soundeffect-lab.info/agreement/). The audio is incorporated for in-game playback. Do not redistribute these effects separately.
- [Panssarivaunut maastossa / Tanks on terrain, tracks creaking](https://freesound.org/people/YleArkisto/sounds/386661/) by YleArkisto, Finnish Broadcasting Company. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Looped with variable playback speed and volume.
- AI-generated title illustration and textures. The vehicles and environment are fictional.

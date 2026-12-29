# Canvas UI・Flex・Pointer入力

Canvas UIはPixi上に描画するHUDやゲーム操作ボタンです。既存のDOM版`Panel`・`Label`・`Button`・`HoldButton`はそのまま利用できます。フォーム・文字入力・文書の選択にはDOM版を選び、Canvasに重ねるゲームUIには`Canvas`で始まるAPIを使います。

```ts verify
import {
  Action,
  CanvasButton,
  CanvasColumn,
  CanvasHoldButton,
  CanvasLabel,
  CanvasPanel,
  CanvasRow,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
  PointerClick,
} from "@simpludify/web";
const game = new Game<"title" | "play">();
const Actions = defineActions({ Move: Action.axis2D() });
game.scene("title", ({ canvasUI }) => {
  canvasUI(
    CanvasColumn(
      [
        CanvasLabel("Ready?", { fontSize: 30 }),
        CanvasButton("Start", () => game.changeScene("play")),
      ],
      { gap: 20, align: "center", justify: "center" },
    ),
  );
});
game.scene("play", ({ actions, canvasUI, pointer, add }) => {
  const controls = actions(Actions, { Move: KeyboardBindings.WASD });
  add(Character({ movement: controls.reader(Actions.Move) }));
  const right = CanvasHoldButton("Right", (held) => {
    source.set(Actions.Move, held ? { x: 1, y: 0 } : { x: 0, y: 0 });
  });
  const source = controls.createSource(right);
  const selected = CanvasLabel("Select the field");
  canvasUI(
    CanvasColumn(
      [
        CanvasRow(
          [selected, CanvasButton("Menu", () => game.changeScene("title"))],
          {
            gap: 12,
            wrap: true,
          },
        ),
        CanvasPanel([], { grow: 1 }),
        right,
      ],
      { padding: 12, gap: 10 },
    ),
  );
  pointer.events.on(PointerClick, (event) => {
    selected.setText(
      `World ${Math.round(event.world.x)}, ${Math.round(event.world.y)}`,
    );
  });
});
await game.run("title");
```

`actions`は当該SceneとGameのInputSystemを使う生成ヘルパーです。既存ActionControllerの合成・フレーム確定・型・リバインド・Pause時のリセットは変えません。独立して長押しできるボタンごとに`createSource(node)`を作ると、別のタッチやキーボードの入力まで解除せずに済みます。Runtime単体では従来どおり明示的なActionControllerを使えます。

## 座標とレイアウト

UIはホストのCSSピクセル÷`ui.scale`（既定1）で配置され、Camera・ズーム・ワールドのFit領域・DPRから独立しています。`CanvasRow`／`CanvasColumn`、`gap`・`padding`、数値／割合の幅と高さ、`grow`・`shrink`、`align`・`alignSelf`・`justify`、明示的な`wrap`、矩形`clip`に対応します。背景・文字色はRGB整数、fontSizeはUI単位です。

幅と高さが数値で決まったパネル内で文字や寸法が変わると、条件を満たす最も近い祖先の割り当て領域だけを再配置できます。構成や表示状態、共通フォント、UIスケールの変更、局所化できない変更ではルートから再計算します。画面サイズの変更では、変化した軸が固定寸法で割合による制約もなければ、既存の配置を使って表示範囲を更新します。Flexの配置中に元の矩形とスクロール範囲を確定し、再配置後に座標を投影するのはスクロールや表示位置のずれがある部分木だけです。幅と高さが両方とも数値の葉では、`setText` による折り返し、クリップ、描画、読み上げ名の更新を局所化できます。ホバー・押下・フォーカスの表示変更も対象の部分木だけを同期します。ルート全体を再配置する場合、描画レイヤーの構成が変わる場合、ネイティブ入力欄の交換や重なりの再計算が必要な場合、キャッシュの利用条件が変わる場合は、Webがツリー全体を同期します。変更のないフレームでは配置と同期を省略します。

Flexの配置中に入力順を記録して矩形をまとめ、移動した部分木には投影後の座標を使います。初回の構築時間と記憶量は実体化したノード数に比例します。配置後の最初の当たり判定やTab移動から索引を使えます。通常の画面では、構成や順序が変わるまで同じ順序を再利用します。ポインターから外れた範囲は飛ばし、候補のクリップと入力可否を描画順の逆から確認します。Tabは現在の位置から次の候補を探します。多数の要素が重なる場合や無効な操作対象が連続する場合は、要素数に比例した処理が残ります。

各要素の入力可否の変更は次の当たり判定までまとめます。少数の変更では該当範囲だけを、大量の変更では索引全体を1回更新します。祖先の有効状態は候補ごとに確認します。

`ui.diagnostics` の `regionLayouts` は `layouts` のうち部分的な再配置の回数です。`indexBuilds` は索引の構築回数、`indexVisits` は収集と範囲更新の訪問数、`hitTests` は検索回数、`hitVisits` は調べたグループと項目の合計です。`focusVisits` はTabの移動先候補数、`projectionVisits` は座標を更新した要素数です。`PixiRenderer.canvasDiagnostics` の `fullSyncs` は全体同期の回数、`syncVisits` は描画とDOMに共通で渡したボックス数です。GPUの描画時間は含みません。画面外に完全に隠れた要素のPixiオブジェクトは解放し、再び表示するときに元の描画順へ戻します。通常の画面では補助DOMを維持します。

割合サイズを使う親には明示サイズを与え、内容サイズとの循環を避けてください。`minWidth`・`maxWidth`・`minHeight`・`maxHeight`は数値または親の内容領域に対する割合で指定します。Grow/Shrink中に制約へ達した要素を固定し、残りをほかの要素へ再配分します。矛盾する場合はminを優先し、minの合計が親を超える場合ははみ出しを許容します。0は有効で、負数・無限大・NaNは拒否します。margin・absolute・Grid・reverseは対象外です。Wrapはノードの折り返しで、文字の折り返しは既定で有効な`textWrap`が担当します。縮められない子ははみ出す場合があるため、必要な場所にclipを指定します。角丸の背景もヒット領域は矩形です。

## 仮想リスト

`CanvasVirtualList(options, style?)` は固定行高の縦リストです。RuntimeとWebから利用でき、ルートにも子要素にも配置できます。可変行高のフォームや、すべての行を補助DOMに残したい画面には、通常の `CanvasScroll` が適しています。

<!-- playground: 2 -->
```ts verify
import { CanvasButton, CanvasVirtualList } from "@simpludify/runtime";

let selected = -1;
const list = CanvasVirtualList(
  {
    count: 100_000,
    rowHeight: 36,
    overscan: 2,
    createRow: (index) =>
      CanvasButton(
        String(index + 1),
        () => {
          selected = index;
        },
        { padding: 4 },
      ),
  },
  { width: 240, height: 180, gap: 2 },
);

export const inventory = { list, selection: () => selected };
```

- `count` は0以上の安全な整数、`rowHeight` は正の有限なUI単位です。`overscan` は前後に余分に作る行数で、既定は各1行です。表示領域に上限を設けてください。幅と高さの既定値はともに100%です。行の位置と幅・高さはリストが決めます。行の内部は通常のFlexを使えます。行間と余白はリストの `gap` と `padding` で指定します。行内に収まらない内容にはクリップ付きパネルを使ってください。横スクロール・折り返し・先頭揃え以外の行配置には対応していません。
- `createRow(index)` は0始まりの行番号を受け取り、未所有の新しいツリーを同期的に返します。行の生成中は表示中のUIを変更しないでください。表示範囲に残った行は同じインスタンスを使います。範囲を外れた行は破棄され、保留中の処理もキャンセルされます。保存したい値はデータ側に持たせてください。押下中の部品が別の行に使い回されることはありません。
- `list.children` は実体化した行を順に保持し、`list.getRow(i)` は範囲外では `undefined` を返します。初回配置後に `list.scrollToRow(i)` で対象行を上端へ移動できます。末尾ではスクロール可能な範囲に収まります。新しい行は次の配置後に取得できます。`list.refresh(count?)` は既存の行を破棄して次の配置で再生成します。`list.clear()` は行数を0にします。リストの追加・並べ替え・削除はデータを更新して `refresh` で反映します。
- TabとShift+Tabは論理行順と行内の宣言順を使います。候補を調べるために1行分を追加で生成することがあります。表示専用なら `nextFocusableRow: () => undefined` を指定します。操作可能な行が少ない場合は `nextFocusableRow(from, reverse)` で、指定方向に `from` 自身を含む最も近い候補の行番号を返します。候補がなければ `undefined` です。実際にフォーカスできるかは行の生成後に確認します。省略時は候補のない行を順に調べるため、全行を調べる場合があります。補助DOMは実体化した行だけに存在します。
- 表示する行の入れ替えは構成変更です。画面内の別のパネルを含め、実体化したツリー全体の再配置と同期が必要になる場合があります。離れた位置へ移るとき、途中の行は作りません。負荷は表示範囲・前後の行数・行の複雑さ・同時に配置したUIに依存します。作業ツリーに変更がない状態で `node scripts/benchmark-windowed-ui.mjs` を実行するとモデルを計測できます。

## 自動折り返しと制約付きPanel

```ts verify
import { CanvasPanel, CanvasLabel, CanvasButton } from "@simpludify/web";
const panel = CanvasPanel(
  [
    CanvasLabel(
      "Status / 日本語と English が混在する説明。\nこの改行は保持します。",
    ),
    CanvasButton("次のステージへ / Continue", () => {}, {
      width: "100%",
      minWidth: 120,
      maxWidth: 360,
      minHeight: 48,
    }),
  ],
  {
    width: "80%",
    minWidth: 200,
    maxWidth: 600,
    minHeight: 80,
    padding: 16,
    gap: 12,
  },
);
console.log(panel);
```

幅・高さ・制約はPadding込みです。文字は確定した幅から左右Paddingを引いた領域で折り返し、heightを省略すれば複数行の高さも再計算します。固定heightやmaxHeightで収まらない文字はノードの矩形でクリップします。`textWrap: false`なら自動折り返しを無効にし、明示改行だけを残します。

`Intl.Segmenter`で書記素と単語を扱い、絵文字の結合列・国旗・結合文字を途中で分割しません。英語は単語境界を優先し、長い単語やURLは書記素単位で分割します。日本語は文字間で折り返し、一般的な句読点・括弧・小書き仮名の禁則を可能な範囲で考慮します。完全なUnicode行分割・JIS組版・ハイフネーションには対応しません。1書記素より狭い幅など、成立しない条件では文字を保持して描画をクリップします。

明示改行・空行・行内空白は保持し、自動改行の境界の空白だけを除きます。計測済みの同じ改行文字列とフォントをPixi描画にも使います。各ノードの幅別キャッシュは最大8件で、文字・フォント変更やScene破棄で更新・解放します。独自フォントはUI生成前に読み込んでください。読み込み完了後の自動フォント再計測は未対応です。

## Pointerと優先順位

`PointerDown`・`PointerMove`・`PointerUp`・`PointerCancel`・`PointerEnter`・`PointerLeave`・`PointerClick`を`node.events`またはSceneの`pointer.events`へ登録します。通常のクリックはCanvasButtonのコールバックだけで扱えます。イベントのバブリングはなく、描画順の最前面にある有効な対象へ配信します。Panel/Labelで受け取る場合は`pointerEvents: "auto"`を指定します。既定のコンテナは空白部分を通過させ、`none`は子を含めて入力対象外にします。

Pointerの開始時にUIかワールドを固定し、移動中に相手側へ切り替えません。長押しは対象外へ動かしても続き、クリックは元の対象内で離した場合に成立します。Cancel・Capture喪失・window失焦・非表示化・無効化・破棄で解放します。キャンセル済みの操作は、離すか新しい押下が始まるまで新しいSceneへ配信されません。複数Pointerは独立しています。ワールド入力はCamera適用済みの`event.world`を持ち、表示範囲外での押下は無視します。UIはFitの余白でも操作できます。

離した位置が直前の座標と異なる場合、最後の移動を先に処理します。この移動で例外が起きると元の操作をキャンセルしてエラーを通知します。イベント内でSceneが切り替わった場合、元のUIへの後続のクリックとボタン実行は打ち切ります。同じIDで新しい操作が始まっても元の操作の解放には巻き込みません。

キー入力は接続中のUIに属する操作可能な `pointerEvents: "auto"` の部品だけが受け取ります。切り替え先が破棄済みで購読に失敗しても現在の接続は維持されます。再利用する場合は `reset()` で切り離します。`dispose()` 後は再接続できません。

GameがDOMキャプチャ段階で一度だけルーティングし、Canvas UIのPixiイベントは無効にしています。同じ操作を別の生DOM/Pixiハンドラーでも処理しないでください。既存DOM UIがCanvasを覆う場所ではDOM側が優先します。

## 寿命・Pause・キーボード

`CanvasButton` と `CanvasHoldButton` は文字列または `{ text, accessibleName? }` を受け取ります。表示と計測には `text` を使います。記号だけでは意味が伝わりにくい場合に、操作と対象を示す名前を指定します。`setAccessibleName(name)` は名前だけを変更します。引数を省くと現在の表示文字に戻ります。空文字と空白だけの名前は指定できません。

Web は補助 DOM の該当ボタンだけを更新します。名前だけを変更してもフォーカスを維持し、レイアウト計算や再描画を要求しません。

SceneごとにCanvas UIルートは一つです。ノードは一つの親に属し、removeはその部分木の破棄です。Scene切り替えでUI・イベント・長押し・ActionSource・Pixi表示・DOM補助ボタンを解放します。非同期ボタンにはAbortSignalを渡し、待機中はbusyになります。準備失敗なら候補だけを破棄し、旧Sceneを維持します。

Tab／Shift-TabはRow・Column・入れ子Panelを含むツリーの宣言順／逆順で操作部品へ移動し、Canvasに金色の枠を描きます。非操作コンテナ、無効・非表示の祖先を持つ要素は除外し、読み取り専用の部品は対象に残します。追加・削除・move後も順序を更新し、Scroll内の対象は表示範囲へ移動します。ゲーム領域でTabを押すと最初の対象へ入り、先頭・末尾では通常のブラウザ移動へ戻ります。循環や正のtabindexによる順序指定は行いません。Enter／Spaceで部品を押下・解放します。Pointer操作の所有権とUI論理フォーカス、DOMフォーカス、ゲーム入力は独立しています。Button・Checkboxのクリック、Slider・Scrollのドラッグ／ホイールはWASDを不必要に解除しません。標準DOM Buttonも同じ規則です。ゲームの空き領域を明示的にクリックしたときはゲーム領域へフォーカスし、Enter／Spaceを含むゲームの割り当てを利用できます。この移動では無関係な押下を解除しません。`game.pause/resume`は操作を解除し、Runtimeの入力リセットも維持します。Pause中もUIとPointerは動きます。

ブラウザのフォーカスイベントは表示を取り付けてから購読します。ネイティブ編集欄は後から重なる操作部品とスクロールバーの範囲を除いて表示します。完全に隠した部品が移動した場合も、編集欄自体を作り直さずに再び入力できます。

補助DOMはボタンの名前・状態・キーボード操作を提供する範囲です。Canvas Label全体を文書として読み上げたり、Canvas文書全体の完全なスクリーンリーダー対応を提供したりはしません。文字入力のネイティブIME連携は標準TextInputが提供しますが、実OSでの適合性は別途検証が必要です。実機・Safari・Firefox・OS IMEの適合性は未検証です。

[Canvas trail](../../../examples/canvas-ui/README.md)はSpriteAnimation・Tilemap・Collision・HUD・タッチ・Pause・Scene往復を組み合わせた実行例です。[詳細仕様](canvas-ui.md)・[測定結果](../../benchmarks/canvas-ui-performance.md)・[検証記録](../../archive/canvas-ui-implementation.md)も参照してください。

<div id="core共通uiと動的リスト"></div>

## 環境に依存しない UIと動的リスト

Canvas UIのツリー・Flex計算・ヒットテスト・スクロール・フォーカス・入力配送はRuntimeにあり、WebはPixi描画・文字計測・ブラウザ入力・ネイティブのフォーカス補助を担当します。`CanvasScroll`で範囲を区切り、`add`・`remove`・`move(child, index)`・`clear`でリストを更新できます。`move`はノードを破棄しません。スクロール量は`scrollTo` / `scrollBy`で変更し、レイアウト後の`maxScrollX/Y`へ収まります。

Canvas trailの **UI list lab** は、Runtime APIだけで構築した同じ画面定義をWebとヘッドレステストで使います。項目の選択・追加・削除・並べ替え、ホイール／ボタンでのスクロール、Tab移動による表示範囲外の項目へのフォーカスを試せます。タッチ／マウスドラッグ、慣性、ドラッグできるスクロールバーに対応しています。専用の文字・数値・選択フォームはSettings labで試せます。

`canvasUI`の戻り値で`focus(node)`・`focusNext(reverse?)`を使えます。Runtimeのボタンコールバックと`node.signal`は環境非依存の`CancellationSignal`です。Webの`CanvasButton`コールバックは従来の`AbortSignal`を維持します。DOM/fetchへ`node.signal`を接続する場合はWebの`browserAbortSignal`を使ってください。[Core / Host境界と移行](../host-boundary.md)に詳細をまとめています。Electron・Tauri・Androidのビルドや実機動作は今回追加していません。

## ドラッグ・慣性・スクロールバー

`CanvasScroll`は領域ごとに`dragScroll`・`inertia`（既定値true）と`scrollbar`（auto / always / hidden、既定値auto）を持ち、`setStyle`で実行中にも変更できます。バーをhiddenにしても、許可されたドラッグ・ホイール・キーボード・プログラム操作は使えます。alwaysで内容が収まる場合は、全長の薄いつまみを表示して操作不可とします。

ボタン上から8画面単位以上の有効軸ドラッグになると、元の入力をキャンセルしてスクロール領域が引き継ぎます。HoldButtonは従来どおり押下時に開始し、ドラッグ移行時にその指の寄与を解除します。親子では操作開始時に最も内側の移動可能な領域を選び、指を離すまで固定します。端から親へ移るときは、一度離して次の操作を始めます。複数の領域は別々の指で操作できます。

位置だけの変更ではFlexと文字計測を繰り返しません。Webは既存のフレームから経過秒をRuntimeへ渡し、慣性を更新します。一時停止・フォーカス喪失・非表示・破棄では解除します。[詳細な仕様・キャンセル規則](scrolling.md)と[性能計測の範囲](../../benchmarks/scroll-performance.md)を参照してください。CDPタッチ模擬と実機確認は別で、Android/iOS実機は未検証です。

## 標準入力コンポーネント

`CanvasCheckbox`は真偽値、`CanvasSlider`は数値範囲を扱います。どちらもRuntimeの値・イベント・フォーカスと既存PointerRoutingを使い、ゲーム側でDOM/Pixiを操作せず構築できます。Canvas trailの **Settings lab** で音声、音量、速度、読み取り専用、適用・リセットを試せます。[引数・値・イベント・入力・破棄の契約](canvas-controls.md) を参照してください。

Sliderは操作中の値を即時反映し、中断時も最後の値を保持します。設定全体を取り消したい場合は、アプリケーション側で保存した値をプログラムから戻します。`CanvasSelect`・`CanvasTextInput`・`CanvasNumberInput`も同じ値・フォーカス基盤を使います。文字・数値は編集中の`draft`と確定値`value`を分け、Enterまたは通常のフォーカス移動で確定、Escapeで取り消します。日本語IME変換中のEnter/Escapeはネイティブ入力に任せます。Settings labで難易度・プレイヤー名・数値音量を試せます。[生成・イベント・ネイティブ入力・Host移行・未検証事項](text-input-design.md) を参照してください。実OSの日本語IMEと物理端末のソフトウェアキーボードは未検証です。


## ホバーとキーボード入力の優先規則

Panel・Row・Column・Scrollの背景は、既定ではホバーで明るくなりません。操作部品は従来どおり強調します。`hoverEffect: "auto"`が既定、`"none"`で抑止、`"highlight"`で操作可能な独自Panel等の強調を明示できます。PointerEnter/Leaveやヒットテストは変更しません。Panelでイベントを受けるには別途`pointerEvents: "auto"`を指定します。

| フォーカス先                     | キーの優先規則                                                           |
| -------------------------------- | ------------------------------------------------------------------------ |
| ゲーム領域                       | 有効なActionの割り当て。TabはUI／ブラウザ移動                            |
| 標準Button・HoldButton・Checkbox | Enter／SpaceはUI、それ以外のゲームキーは利用可能                         |
| Slider・Scroll内の部品           | 部品の変更キーや実際にスクロールするキーをUIが消費。それ以外はゲーム入力 |
| TextInput・NumberInput・Select   | ネイティブ編集／選択を優先し、ゲームのキーボード入力を解放               |
| IME変換中・229の処理キー         | ネイティブ入力のみ                                                       |

UIが消費したkeydownをActionへ重複配送しません。keyupはUIが伝播を止めてもゲーム状態を解除します。編集開始、外部へのフォーカス移動、ウィンドウのblur、非表示、Scene／Gameの変更で押下を解放し、押しっぱなしのrepeatでは復元しません。新たなkeydownが必要です。Enter／Escapeで文字を確定／取り消しても編集欄のフォーカスは保ちます。Tabで標準Button等へ移動すると、ゲーム画面を再クリックせずWASDを再開できます。busyになったCanvas ButtonはRuntimeのフォーカス／Tab対象から外れるため、補助ボタンを無効化する前にゲーム領域へフォーカスを引き継ぎ、無関係な押下を保ちます。処理完了時にフォーカスを奪い返しません。DOM Buttonはaria-disabledと重複実行ガードで現在のフォーカスを保ちます。独立したタッチ／プログラムのActionSourceはそれぞれの所有規則を保ちます。

明示的な`ui.focus(node)`の変更をネイティブへ反映し、無関係なホバー再描画でフォーカスを奪い返しません。並べ替えでは編集中のネイティブ要素を取り外さず、選択範囲と変換セッションの同一性を保ちます。実OS日本語IME・物理モバイルキーボード・他ブラウザは未検証です。[英語リファレンスのキーボード・アクセシビリティ詳細](../../en/specs/canvas-ui.md#keyboard-and-accessibility-scope)を参照してください。

<div id="sdk-013の入力改善"></div>

## ラベルの読み上げと数値入力

`CanvasLabel` のテキストは読み上げ用の DOM にも反映されます。`CanvasTextInput({inputMode: "numeric"})` は文字列を正規化せず、数値用のソフトキーボードを要求する設定です。値の検証はゲーム側で行います。実機IME・読み上げソフトでの動作保証とは区別してください。

見出し・状態通知・入力エラーは `CanvasLabel({text: "計画", role: "heading", level: 2})`、`CanvasLabel({text: "計画中", role: "status"})`、`CanvasLabel({text: "", role: "alert"})` で表せます。見出しレベルは1〜6。通知は同じノードを保持し、setTextで更新します。statusはpolite、alertはassertiveのatomic live regionとなります。毎ステップやログ全行を通知対象にしないでください。実際の読み上げは利用環境で別途確認が必要です。

## 表示と読み上げ名を別々に更新する

右矢印を押すと次の行き先が変わります。3 回目は表示文字を使う設定に戻ります。

```ts verify
import { CanvasButton, CanvasColumn, CanvasLabel, Game } from "@simpludify/web";

const game = new Game();
let step = 1;
const current = CanvasLabel("Step 1");
const next = CanvasButton({ text: "→", accessibleName: "ステップ2へ" }, () => {
  step = step === 4 ? 1 : step + 1;
  current.setText(`Step ${step}`);
  next.setText(step === 4 ? "最初に戻る" : "→");
  next.setAccessibleName(step === 4 ? undefined : `ステップ${step + 1}へ`);
});
game.canvasUI(CanvasColumn([current, next], { padding: 32, gap: 12 }));
await game.run();
```

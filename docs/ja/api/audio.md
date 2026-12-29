# 素材・音声と時間

[API 一覧](../api.md) · 読み込み、再生とシーク、波形、入力同期、生成音

最初に[ボタンで音を鳴らす例](#記号ボタンから生成音を鳴らす)を試せます。短いクリック音を生成するので、音声ファイルは不要です。手持ちの素材を鳴らすときは、音声の読み込みが終わるのを待って、ユーザー操作をきっかけに `game.audio.play` を呼びます。再生位置を調べたり変更したりするには、戻り値のボイスを保持してください。入力と再生の同期は[時計の変換](#時計の変換と時刻付き入力)で扱います。

## Asset管理

`game.assets.load({ kind, url })` はすぐに安定したハンドルを返します。最初の利用可能な結果を待つには `handle.ready` を使います。画像では `handle.source` を `Renderable` に、`handle.source.url` を `SpriteSheet` に渡せます。Sceneのセットアップで受け取る `assets` は、そのSceneの完全破棄に連動します。`game.assets.scope()` は同じAPIを持つ個別に破棄可能なスコープを作ります。同じスコープでは、種類と解決済みURLごとに1つのハンドルを返します。別のスコープとはリソースを共有し、参照は個別に解放できます。`handle.release()` は1件、`scope.dispose()` はスコープ全体を解放します。URLはGame生成時のドキュメントの基準URLから解決します。明示ロードはHTTP(S)・data・blob URLに対応します。

```ts
const hero = assets.load({ kind: "image", url: "./hero.png" });
await hero.ready;
actor.add(new Renderable({ source: hero.source }));
```

`new Game({ assets: { cacheEntries, fallback } })` でキャッシュ件数と画像・音声・フォントのFallback URLを指定できます。`cacheEntries` は成功した未使用Assetの最大保持数です。既定値は16で、0では最後の参照が外れた時点で解放します。描画側も独立した参照を持ちます。画像のロード失敗時は設定された `assets.fallback.image`、または内蔵の市松模様を使います。JSONは利用可能な値が得られなければ拒否されます。正常画像が得られると管理対象のsourceを使うVisualを更新します。既定のRendererでは、同じURLの画像の初回ロードを暗黙ロードと共有できます。Fallbackや差し替えの反映には管理対象のsourceを使います。使用中のアトラスフレームが不正になる差し替えは確定前に拒否します。

`handle.reload()` は現在の利用可能な値を維持しながら再読み込みします。通常失敗を一度だけ再試行するには `retry.once` に `"immediate"`、`{ delayMs }` または `{ until: promise }` を指定します。通信エラーやHTTP 408、429、5xxに対する `retry.network` は追加試行回数0〜5です。待機時間を含むロード期限の既定値は30秒です。再試行の設定は要求時に確定します。待機用Promiseの拒否は直ちに捕捉し、その再試行が必要な場合に限り読み込みの失敗として扱います。進行中の処理を共有する場合は、その処理の方針を使います。明示的な再読み込みは通常ロードやバックグラウンド再試行を置き換え、並行する明示的な再読み込み同士は処理を共有します。Fallbackが利用可能になった時点で `ready` が解決し、再試行は背景で継続できます。

`ready` はハンドルの初回結果を表すPromiseです。失敗後の再試行結果は `reload()` をawaitしてください。`handle.onChange(handler)` で確定した世代を購読できます。`value`、`status`、`error`、`loading` は現在の状態を示します。

進捗は `assets.progress`、`assets.onProgress(handler)`、`handle.progress` で取得できます。Game全体では各スコープの稼働中のAssetを重複なく集計します。個別のスコープをバッチ単位としても使えます。完了数には最終的な失敗や利用可能なFallbackも含まれ、ロード中の件数には背景の再試行も含まれます。`onProgress` の戻り値で購読を解除できます。

## Audioとフォント

生成した効果音は `game.assets.createPcm(source)` または Scene の `context.assets.createPcm(source)` で登録します。`PcmSource` の `sampleRate` は 8,000～96,000 Hz の整数です。`channels` は等しい長さの空でない Float32Array を再生順に 1～32 本並べた配列です。各サンプルは有限な −1～1 の値とします。入力不正は同期的に `INVALID_VALUE` で拒否します。登録時にサンプルをコピーするため、呼び出し元の配列は再利用できます。

戻り値は登録ごとに独立した準備済みの `AssetHandle<"audio">` です。`url` は識別子で、再取得できません。`reload()` は `INVALID_VALUE` で拒否されます。再生側は独立した参照を持ち、最後の参照を解放すると待機キャッシュに残りません。再生には通常のブラウザの音声制限が適用されます。

BGM・効果音はどちらも `kind: "audio"` でロードします。`game.audio.play(handle, options)` は再生ごとに独立したインスタンスを返し、`pause()`、`resume()`、`stop()`、`volume`、`loop`、`state` と終了を待つ `finished` を持ちます。再生側もデコード済みデータへの参照を保持します。既定の再生所有者はGameです。保持Sceneは非アクティブになっても再生を維持できます。`owner: scene` や別のLifetimeを指定すると、その所有者の破棄で停止します。

```ts
const theme = game.assets.load({ kind: "audio", url: "./theme.ogg" });
const music = game.audio.play(theme, { group: "music", loop: true });
game.audio.group("music").volume = 0.6;
```

すべての再生は `master` に接続され、`music` と `effects` を標準で利用できます。`game.audio.group(name, { parent, volume, maxVoices })` で独自グループを作成でき、再生と各階層の音量は乗算されます。同時再生は既定で許可されます。グループ上限には子グループと待機・一時停止中の再生を含めます。`play` の `maxVoices` では今回の再生要求についてAsset単位の上限も指定できます。上限を超えると該当する最古の再生が `"replaced"` で終了します。`finished` は `"ended"`、`"stopped"`、`"replaced"`、`"failed"` のいずれかで解決します。

ブラウザが自動再生を制限している間の再生要求は待機します。Gameの信頼されたポインターやキー操作でAudioContextの再開を試みます。Game外のボタンから再開する場合は、その操作から `game.audio.unlock()` を呼べます。音声ロード失敗時は指定したFallback URLか内蔵の無音を使います。初回の再生開始時に現在の音声を選び、一時停止・再開でも同じ音声を使います。

`kind: "font"` はブラウザのFontFaceを登録します。ロード後のフォントスタックは個々のCanvasノードの `fontFamily` に設定できます。`game.setFont(handle)` はDOMとCanvas UIのGame標準フォントとして独立した参照を持ちます。ノードに個別指定したフォントは優先されます。`game.setFont()` でテーマのフォントに戻せます。フォントロード失敗時は指定したFallbackかシステムフォントを使い、最後の参照とキャッシュが解放されると登録を削除します。

## 波形の抽出と再生位置の操作

Web の `waveformPeaks(buffer, bins, { offset?, duration?, channel? })` に、読み込み済みの音源ハンドルから取得した `AudioBuffer` を渡します。戻り値は各区間のサンプルの絶対値の最大値を並べた新しい `Float32Array` です。標準では全チャンネルから最大値を取り、`channel` に 0 始まりの番号を指定するとそのチャンネルだけを集計します。1 を超える値も元の振幅のまま返します。波形は音源や選択範囲が変わったときに計算します。

`bins` は正の安全な整数です。区間数の上限は対象のフレーム数です。開始位置 `offset` の初期値は音源の先頭（0 秒）です。正の秒数 `duration` を指定した場合は、開始時刻が `offset` 以上、`offset + duration` 未満のフレームを集計します。音源の範囲外は除外し、対象がなければ空の配列を返します。引数が不正な場合や対象のサンプルが有限値でない場合は `INVALID_VALUE` を送出します。

`voice.position` は音声デバイスの時計に基づく音源内の秒数です。再生待ちと一時停止中は進まず、ループ時は先頭に戻り、終了後は最後の位置を保ちます。音源が確定する前は指定した位置を返し、終了位置を指定した場合はそこを上限とします。時刻付きの入力との同期やループをまたいだ経過位置には `voice.timeline` を使います。

`voice.seek(seconds)` で音源内の位置を指定します。負数や有限でない値は変更前に `INVALID_VALUE` になります。再生中は同じ音源を新しい再生ノードで予約し直します。待機中と一時停止中は次の予約まで位置を記憶します。終端以降を指定した場合、次の予約時点のループ設定に従って折り返すか、再生を終了します。デバイスが再生を終えた後は、終了通知がまだ届いていなくてもシークで再開しません。所有者、再生倍率、残りの待ち時間、再生時間の消費量を引き継ぎます。フェードは再生経過時間と移動後の終端に合わせます。移動後は `voice.timeline` を再取得してください。指定した秒数から新しい変換区間が始まります。`scheduled` は最初の予約を指し続けます。

**再生終了位置の固定（未リリース）**　`game.audio.play(handle, { offset: 10, endAt: 15 })` は音源の10秒地点から再生し、15秒地点と音源末尾のうち先に来る方で止まります。音源が十分に長ければ、12秒地点に巻き戻すと残りは音源の3秒分で、0.5倍速なら6秒かかります。開始位置より前にも戻れます。終端以降に移動すると再生予約時に終了し、位置は終端で止まります。

`duration` はシークをまたいで実際に再生した音源の秒数を累計します。`endAt` と `duration` はどちらも省略でき、指定できるのは片方だけです。`endAt` は `offset`（初期値 0）より大きい有限値にします。`duration` やループとの併用は、再生開始後の `voice.loop = true` も含め、変更前に `INVALID_VALUE` になります。

## 時計の変換と時刻付き入力

Time・Core・Runtime・Web から利用できる `TimeMapping` は、ある時計の秒数を別の時計の秒数に変換します。`{ sourceTime, localTime, rate? }` で基準を設定し、`map.at(t)` で `localTime + (t - sourceTime) * rate` を求めます。すべて有限値を指定します。倍率の初期値は1です。`map.withRate(t, rate)` は t で時刻が連続する新しい区間を返します。0で静止し、負の倍率で逆方向に進みます。過去のイベントには変更前の区間を使います。変換は不変で、シミュレーションや音声の再生速度には影響しません。

<!-- playground: clock-mapping -->

```ts verify
import { TimeMapping } from "@simpludify/runtime";

const animation = new TimeMapping({ sourceTime: 10, localTime: 0 });
const slow = animation.withRate(12, 0.5);
const frozen = slow.withRate(14, 0);
console.log(slow.at(13), frozen.at(20)); // 2.5, 3
```

既存の `controls.events` の Button 遷移から任意の `time` を読めます。Web のキーボード、マウス、仮想ボタンでは `event.timeStamp / 1000` に由来する単調時計の秒数です。KeyboardSource、MouseSource、ActionSource は `set` の第3引数に有限な時刻を指定できます。比較する入力の原点は揃えてください。時刻が同じ場合や遅着時も受信順を保ち、合成後の状態が変わるときだけ遷移を生成します。複数の入力元が同じボタンを押すと、最初の押下と最後の解放の時刻が残ります。1ステップごとに確定し、入力のクリアや時刻を持たない入力元、リプレイでは時刻が省略されます。`frame()` の保存形式は従来どおりです。フレームより細かい記録が必要なゲームでは、変換後の時刻を別途保存します。

音源の再生には `game.audio.play(handle, { offset: 1.5, delay: 0.25, duration: 2 })` のように指定します。音源内の開始位置と待ち時間は0以上の有限な秒数で、初期値は0です。長さは省略可能な正の有限値で、ループをまたいだ音源上の秒数の上限です。通常再生は音源末尾でも終了します。開始位置が末尾以降なら、通常再生は終了し、ループ再生は折り返します。音源の準備とデバイスの有効化が両方済んでから待ち時間が進み、予約時点で playing になります。一時停止中は残りの待ち時間と再生時間を保ちます。不正な指定は音源の保持や既存の再生の置換より前に例外になります。

`game.audio.play` の `playbackRate` に再生中一定の倍率を指定できます。初期値は1で、float32 に変換しても正の有限値になる数値を使います。不正な値は音源の保持や既存の再生の置換より前に例外になります。音程と時刻変換の傾きも変わります。`offset` と `duration` は音源上の秒数、待ち時間とフェードは一時停止を除く実時間の秒数です。十分な長さの音源に `{ playbackRate: 0.5, duration: 2, fadeOut: 1 }` を指定すると、音源の2秒分を4秒かけて流し、最後の1秒でフェードアウトします。

`fadeIn` と `fadeOut` は音量とは独立した線形フェードです。0以上の有限な秒数を指定します。初期値は両方とも0です。両端が重なる場合は長さを比例配分し、一時停止中は待ち時間やフェードの進行を保ちます。音源末尾、指定した終了位置、再生時間の上限のうち、最初に到達する位置でフェードアウトが終わります。長さの指定がないループは解除後にフェードアウトします。明示的な停止は即座に反映します。

`await voice.scheduled` は最初の予約時に変換を返し、予約前の終了時には undefined を返します。ユーザー操作で音声を有効にしてください。有効化より先に予約の完了を待つと、待機が続くことがあります。`voice.timeline` は動作中のデバイスに再生が予約されている間だけ新しい変換を返します。変換と入力時刻が両方ある場合に `mapping.at(edge.time)` で音源上の時刻を求めます。開始位置を含み、待ち時間中は開始位置より前の値を返し、ループをまたいでも増え続けます。停止やデバイスの中断をまたぐときは再取得してください。過去の変換は区間外でも外挿します。Web は新しい出力時刻を優先します。取得できない場合は音声とブラウザの時計を対にして読み取るため、機器によっては出力遅延が残ります。

## 記号ボタンから生成音を鳴らす

ボタンを押すと短いクリック音が鳴ります。音源は一度だけ作り、押すたびに再生します。

```ts verify
import {
  CanvasButton,
  CanvasColumn,
  Game,
  type PcmSource,
} from "@simpludify/web";

const game = new Game();
const samples = new Float32Array(640);
for (let i = 0; i < samples.length; i++) {
  samples[i] = 0.25 * Math.sin(i * 0.19) * Math.exp(-i / 96);
}
const source: PcmSource = { sampleRate: 32000, channels: [samples] };
const click = game.assets.createPcm(source);
const button = CanvasButton(
  { text: "▶", accessibleName: "クリック音を再生" },
  () => {
    game.audio.play(click, { group: "effects" });
  },
);
game.canvasUI(CanvasColumn([button], { padding: 32 }));
await game.run();
```

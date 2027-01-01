# FlowVid Studio 完成までの全体像(最終更新: 2026-09-14)

> このファイルは、リポジトリ・git履歴・Supabase(本番DB実測)・Vercel設定・ai-rules/READMEを一次調査した結果に基づく。確認できなかった点は「確認できません」と明記している。今後のセッションはまずこのファイルを読むこと。

## 2026年11月16日 記録補完（2026年10月29日〜11月15日）

### 記録範囲と確認の区別
- 原因: 作業完了後のSTATUS.md追記が継続されず、コードの履歴と作業記録が一致していなかった。
- 今回はGitHubのmain向けマージ済みPR一覧と各PR本文を照合し、既記録の#277/#278/#279を除く34件を追記した。照合時main: `a1b3fc46a3d789ecae75eb514050d85694bc8e15`。
- **完了（コード反映）**: 下表のPRはGitHubのmerged_atとmerge_commit_shaによりmainへの反映を確認した。
- **本番反映**: mainへのマージだけでは本番配信・DB・Railwayの反映証拠としない。下の個別記録で確認範囲を分ける。
- **検証**: 過去PR本文のテスト結果は当時の実施報告であり、今回再実行した結果ではない。今回の作業は記録の照合・編集のみで、実決済・生成・DB/設定変更は行っていない。
- 元の記録は削除せず保持した。旧見出しの日付・未確認事項は当時の状態であり、後続PRによる変更は本追記を参照する。
- この補完は上記期間のmain向けマージ済みPRが対象。全期間の作業、未マージ/ローカル作業、Git外の運用操作をすべて網羅したという意味ではない。

### main反映済みの作業一覧
日時はGitHubのマージ時刻（UTC）。詳細・過去のテスト結果はリンク先のPR本文を参照。

| PR | マージ日時（UTC） | 変更内容 | マージコミット |
|---|---|---|---|
| [#313](https://github.com/pina753753-star/seedance-black-studio/pull/313) | 2026-11-15 15:06:49 | アップロード4〜60秒・最大50MBと、生成最大30秒・先頭30秒使用を分離表示。 | `a1b3fc46a3d789ecae75eb514050d85694bc8e15` |
| [#312](https://github.com/pina753753-star/seedance-black-studio/pull/312) | 2026-11-15 14:52:29 | 絵コンテの入力画面・URL/保存状態/確定下書きからの復元も非表示。DOM・専用下書き・APIは保持。 | `53c6112704f8b5a6f7c4bdad60ce01da05e6df88` |
| [#311](https://github.com/pina753753-star/seedance-black-studio/pull/311) | 2026-11-15 14:38:07 | 生成画面の改定告知バナーを全タブで非表示。規約本文等は変更なし。 | `293de77a30f38ef411cee351230e9c83585c073b` |
| [#310](https://github.com/pina753753-star/seedance-black-studio/pull/310) | 2026-11-15 14:31:14 | 参考動画の自己申告チェックを除去し、権利・同意・外部AI送信の説明を規約等に追加。 | `63bb903c5880bf829fb16dbd6c19a12044fc5876` |
| [#309](https://github.com/pina753753-star/seedance-black-studio/pull/309) | 2026-11-15 06:30:18 | www正規URL、共有画像URL、既存2ページのサイトマップを整備。画面本文は維持。 | `d1d9a848a89288fa0f099d2b690c80641fb642c8` |
| [#308](https://github.com/pina753753-star/seedance-black-studio/pull/308) | 2026-11-13 13:39:57 | 既存credits-info.htmlのクロールだけを許可。説明文追加なし。 | `3f927a177e781c0e6a7d94c9664931cf221a1cf1` |
| [#305](https://github.com/pina753753-star/seedance-black-studio/pull/305) | 2026-11-12 02:06:23 | 検索用meta descriptionだけを本人指定文に変更。 | `f72fedc3c5bba69ed41b45eed78ce762ebde1501` |
| [#304](https://github.com/pina753753-star/seedance-black-studio/pull/304) | 2026-11-07 04:31:36 | 専用管理キーでOpenRouterの購入総額−使用総額を取得する残高表示を追加。 | `c55e5227e0c1dbc6b5b38cd34449f2fb19a97684` |
| [#303](https://github.com/pina753753-star/seedance-black-studio/pull/303) | 2026-11-07 02:22:15 | fal残高は専用FAL_BILLING_KEYを優先。拒否時に生成用キーへ再試行しない。 | `cceac47950567c4cb93cee6926224eec333ff893` |
| [#302](https://github.com/pina753753-star/seedance-black-studio/pull/302) | 2026-11-06 23:32:36 | 管理者向けの読取専用API提供元残高一覧を追加。 | `c45ca35df1ab1015169557bfa9ac323e3ae7c252` |
| [#301](https://github.com/pina753753-star/seedance-black-studio/pull/301) | 2026-11-06 12:27:22 | トップの検索・共有用メタ情報を更新。descriptionは後続#305で更新。 | `4a57955b6065b5b8f0e31363b3302efdfb63a37b` |
| [#300](https://github.com/pina753753-star/seedance-black-studio/pull/300) | 2026-11-06 11:44:01 | トップとブランド画像に限ってクロール許可。その他の遮断は維持。 | `a2c6359faf58cd60ffbc17b38ca82ee1c0c5b676` |
| [#299](https://github.com/pina753753-star/seedance-black-studio/pull/299) | 2026-11-06 02:22:16 | 無料クレジットで通常Seedance/公開モーションを利用可能に。非サブスク720p・透かし等は維持。 | `1af18d59ff802c0b772dbb580543d73e0dca6d6d` |
| [#298](https://github.com/pina753753-star/seedance-black-studio/pull/298) | 2026-11-05 21:32:10 | Standard月額で通常Seedance 2.5/Turbo・Klingモーションを利用可能に。 | `cb68e384a86fabceb62989f8678f4e35a6521ed6` |
| [#297](https://github.com/pina753753-star/seedance-black-studio/pull/297) | 2026-11-05 10:51:14 | クレジット補完APIの本人確認と既存残高の競合時保護。 | `c1b2c43ccd2d8ecaba1aba0467a191d3d929ca08` |
| [#296](https://github.com/pina753753-star/seedance-black-studio/pull/296) | 2026-11-05 07:14:12 | H3 Maxの独立絵コンテモードを非表示。リファレンスは維持。 | `281f74364cb88069120f912206d2e4e8f4bd497b` |
| [#295](https://github.com/pina753753-star/seedance-black-studio/pull/295) | 2026-11-05 06:13:17 | 通常価格の年額購入が割引期限で止まる問題を修正。H3ヘルプ料金も訂正。 | `ab75fe13b6fc17267998b04b1ece4b27c9502b9a` |
| [#294](https://github.com/pina753753-star/seedance-black-studio/pull/294) | 2026-11-01 14:36:51 | 検証可能な提供元メタ情報に基づくKling履歴ラベルと、小さいヘルプアイコン。 | `503f60210b73983093ef9a9d005fc51ec24f558d` |
| [#293](https://github.com/pina753753-star/seedance-black-studio/pull/293) | 2026-11-01 13:49:41 | モーションの重複説明・見積を整理し、キーボード対応ヘルプを追加。 | `bdfc611f9066d0accb60aa6a4aa2b211194f6dbb` |
| [#292](https://github.com/pina753753-star/seedance-black-studio/pull/292) | 2026-11-01 13:11:58 | モーション専用固定プロンプトで体の構造と正面全身構図を指示。品質保証ではない。 | `aa9b93b219e8a2673edf3f1591c0cdf53b92e843` |
| [#291](https://github.com/pina753753-star/seedance-black-studio/pull/291) | 2026-11-01 11:41:25 | SDR動画の色レンジ・表示アスペクト比を正規化するworker修正。 | `a11be56ce2b9babf48feee6b154f994afdfb11ed` |
| [#290](https://github.com/pina753753-star/seedance-black-studio/pull/290) | 2026-11-01 09:15:15 | 可変フレームレートの画面録画をCFR30変換前に不当に拒否しないworker修正。 | `e2f285cbc8d0740c505309e9f284078691d92eae` |
| [#289](https://github.com/pina753753-star/seedance-black-studio/pull/289) | 2026-11-01 07:37:19 | モーション動画の独自OpenAI 5フレーム審査を除外。素材分離・画像審査・提供元拒否等は維持。 | `12bf5682b4f8ac9d432de6b821da7e81bc01a442` |
| [#288](https://github.com/pina753753-star/seedance-black-studio/pull/288) | 2026-11-01 07:00:03 | 単体購入モーションBETA、最大30秒・先頭カット・実測秒数見積を追加。 | `2dd35e950ab069018d787dc92309f12f68f876e2` |
| [#287](https://github.com/pina753753-star/seedance-black-studio/pull/287) | 2026-11-01 05:09:44 | H3料金説明をテキスト120・画像等130クレジットに訂正。 | `721a43a543b9f1e301817774c3b82e66cbbf60f5` |
| [#286](https://github.com/pina753753-star/seedance-black-studio/pull/286) | 2026-11-01 03:57:49 | H3テキスト15秒768pを120クレジットに適正化。保存予約額と提示額の照合。 | `298a759859b73ca1de89248ec5a70a9cfdf37298` |
| [#285](https://github.com/pina753753-star/seedance-black-studio/pull/285) | 2026-11-01 00:56:17 | 本番ホストの曲添付UIを一時非表示。既存素材・APIは維持。 | `41fc3108cec0398876d4ea96bac9da0ceaa6b4b1` |
| [#284](https://github.com/pina753753-star/seedance-black-studio/pull/284) | 2026-11-01 00:35:25 | BETA表示整理と通常生成に重複した旧ダンス入口の非表示。 | `753779f4d1f4125de7eab658336316d5f02eb8b8` |
| [#283](https://github.com/pina753753-star/seedance-black-studio/pull/283) | 2026-10-30 01:06:30 | プロンプト不要のKlingモーションタブと一時ポーリング障害の扱いを追加。 | `29303dd71ad6ab0938bf3178fc3ccf9d7e7557ee` |
| [#282](https://github.com/pina753753-star/seedance-black-studio/pull/282) | 2026-10-29 08:23:07 | 生成画面の公開記念価格案内だけを削除。実価格は維持。 | `96d150baab6dc708a89aed2c3c0e204981dc194a` |
| [#281](https://github.com/pina753753-star/seedance-black-studio/pull/281) | 2026-10-29 08:09:29 | 料金ページの公開記念価格案内だけを削除。実価格は維持。 | `6da58df42c1fff70221b1b092b98e2dd09f1f308` |
| [#280](https://github.com/pina753753-star/seedance-black-studio/pull/280) | 2026-10-29 07:52:51 | 480p引き下げ完了告知だけを料金ページから削除。引き下げと履歴は維持。 | `d7aba2d7e2c52fd4efbf3aa3b1b20b03008c7ea8` |
| [#276](https://github.com/pina753753-star/seedance-black-studio/pull/276) | 2026-10-29 01:10:41 | 絵コンテ/動画編集の入口のみを非表示。絵コンテ復元は後続#312で非表示化。 | `f741e96645cf41d6107efd4aa07788102194d535` |
| [#275](https://github.com/pina753753-star/seedance-black-studio/pull/275) | 2026-10-29 00:06:01 | 通常Webで送信された見積を超える控除を課金前に停止。未送信旧クライアントは対象外。 | `ac59400fd783b1ef990155da3847278c3503b46a` |

### 2026年11月15日: 絵コンテ非表示（PR #312）
- 完了: `generate-prod.html`と`tests/browser/dance-kling-e2e.cjs`の2ファイル。入口だけでなくURL、保存モード、確定済み下書きからの絵コンテ画面の復元を止める。
- コード確認: `STORYBOARD_UI_ENABLED=false`、`setMode('storyboard')`を通常テキスト生成へ正規化。`sbTryRestorePrepared`・`sbProceedToCreate`・`resetStoryboardInputs`を停止し、`sbSection`をhiddenで非表示にする。専用下書き・DOM・APIは削除しない。
- 過去の検証報告（PR本文）: 通信モックの1280px/390pxで各5件成功。URL・保存状態・確定下書き・再読み込み・通常タブ・モーション素材の保持/再選択、構文・差分チェック。実課金・有料生成なし。
- 本番反映: 11月15日14:54 UTCのソラの会話報告では反映済み。ただし当時ログイン後の実画面を開けず、非表示の目視確認は未実施だった。今回も本番ログイン後の実画面を再検証していない。
- 残確認: ログイン後の実画面で、旧URL/保存状態から戻っても絵コンテが表示されないこと。新規生成は不要。

### 2026年11月15日: お手本の長さと生成尺の案内（PR #313）
- 完了: `dance-kling.js`と`generate-prod.html`の2ファイル。初期HTMLとJavaScript描画を一致させ、キャッシュ更新用のスクリプトURLを変更。
- 表示: 「アップロード：MP4／MOV・4〜60秒・最大50MB」「生成：最大30秒。30秒を超えるお手本動画は先頭30秒を使用します。」
- 処理上限・価格・生成処理は変更していない。ファイル選択後の検査状態表示も既存どおり。
- 過去の検証報告（PR本文）: 通信モックの390px/1280pxで文言・横はみ出しなし、構文・差分チェック成功。実課金・有料生成なし。
- 本番反映: 11月15日15:08 UTCのソラの会話報告では反映済み。ただしログイン後の実画面は未確認と報告。ユーザーは15:15 UTCに「おけ」と返答したが、これは詳細な実画面検証の証拠とは扱わない。
- 残確認: 本番ログイン後、初期表示とJavaScript更新後で案内が揃っていること。

### 関連する本番反映・残確認
- #305: PR本文に、指定descriptionの本番ブラウザ確認と画面内説明追加なしの確認が記録されている。Google側の採用・検索結果更新は別で、保証しない。
- #308: PR本文に、本番robots.txtの一行追加、料金説明HTMLの反映前との一致、既存の取得禁止維持を確認した記録がある。Google再クロール・掲載・順位は未確認。
- #309: 正規URL/サイトマップ整備はmain反映済み。本追記では本番デプロイの正確な証拠を新規照合していないため、本番実配信の確認済みとは追加認定しない。
- #310: 権利確認チェックの変更はmain反映済み。PR本文では対象94件成功、独立レビュー・Preview確認・モック試験・ビルド成功。認証済み生成画面の実連携は未検証。#311は告知バナーの非表示であり、絵コンテ画面の非表示は#312と区別する。
- #302/#303/#304: 残高一覧・fal専用キー対応・OpenRouter対応はmain反映済み。#304本文では専用管理キー未設定であり、コード反映と実残高取得完了は別。現在の設定値・残高は今回取得していない。
- #298/#299: PR本文は本番SQLの先行適用と定義・権限の確認を報告している。今回DBには接続していないため「PR本文の適用報告」として扱う。実ユーザーの生成・控除・非会員出力の検証完了とはしない。
- #288/#290/#291: mainマージとRailway workerの稼働版は別。各PRの公開時手順・過去の待ち状態を現在の稼働状態と混同せず、現在のworker SHA/health・DB整合は今回未確認。
- #292: プロンプト修正のマージは、体型・背景・構図の再現品質を保証しない。
- #295: 年額購入UIの修正とStripe実決済の確認は別。PR本文では実決済・実請求額は未確認。
- 各PRにある既存テスト失敗・未実施の実機/実API検証は、mainへ入ったという理由で解決扱いにしない。
- 今回の変更対象は本作業記録のみ。HTML/JS/API/DB/料金/鍵/環境変数/設定は変更しない。STATUS.mdは作業者向け資料で、package.jsonの静的ビルド対象（HTML/JS/robots/assets）に含まれないため、生成・認証・決済の実行経路への変更はない。

---

## 2026年10月28日 作業ログ(PR #270でmain反映済み)

### pricing.html 単体購入タブの解約案内の誤解を修正【完了: 説明文修正1件。本番HTML配信とソラ側の本番ブラウザ検証まで】

- 事象: 追加クレジット(単体購入)タブでも、フッターに「解約はいつでもマイページから。」が表示され、サブスクと誤解される状態だった。
- PR #270(説明文の修正1件のみ):
  - フッターを `subscriptionPaymentNote`(従来の解約案内)と `creditPaymentNote`(「クレジットパックは買い切りです。自動更新はなく、解約手続きは不要です。」、初期hidden)の2つのspanに分割。
  - `setView()` 内で、タブに応じて2つのspanの表示を切り替え。
  - 回帰テスト `tests/standalone-payment-note.test.js`(7件)を追加。
  - コード上は、料金・付与クレジット・消費クレジット・Checkout・権限・API・SQL・環境変数・MCP・Klingを変更していない。
  - mainへマージ済み。
  - merge commit: `c9d631b19f2fa89daa436fff88f74e3e89684ba2`
- 公開前の本番deployment: `dpl_3qJn82vpvLzoRhsU7e3Mykzhfnp6`(main `75efb4c`、2026-10-26 23:39:56 UTC作成、READY)。
- 反映後の本番deployment: `dpl_7oTwQroCh6hTWeTbzg22hpjeyqDA`(main `c9d631b`、2026-10-28 09:30:07 UTC作成、READY、production、`pinastudio.jp` / `www.pinastudio.jp` にalias済み)。Vercelの読み取りで確認。
- 確認できたこと(Claude Codeのローカル検証。本番ブラウザ確認とは別):
  - 新規テスト7件成功。修正を外すと6件失敗(回帰検知を確認)。
  - 全体テストの失敗13件はmainでも同一(本変更と無関係)。
  - Playwright(ローカル、390px / 1280px)で、初期表示・`#credit`・`#annual`・タブクリック・Enter操作が期待どおり。既存5パックの価格・購入ボタン・規約リンクはmainと一致。
  - Vercel Preview(`dpl_WQN7ESvq6T93T6sz9FHKcTARiV5H`)がREADYで、配信HTMLに変更が入っていること。
  - 本番 `https://www.pinastudio.jp/pricing.html` の配信HTMLに変更が入っていること(ETagはPreviewと一致)。
- 確認できたこと(本番ブラウザ確認。ソラ側の報告に基づく記録):
  - 確認日時: 2026-10-28 18:33〜18:35 JST。
  - 確認URL: `https://www.pinastudio.jp/pricing.html`。実測画面幅: 1180px。
  - 結果: 初期表示、`#credit` / `#annual` への直接アクセスと再読み込み、クリック・Enterでの往復切替が正常。2つの説明文が混在せず、既存5パックの価格・購入ボタン・規約リンクも確認済み。実購入・生成なし。
  - Claude Codeは、作業環境のネットワーク制限により、本番URLを実ブラウザで確認できていない。
- 未実施: 本番での390px / 1280px確認(ローカルPlaywrightの結果とは別)。
- 実施していないこと: 実購入、有料生成、単体購入の決済E2E、料金改定、管理画面、Klingの確認。本件はこれらの完了を意味しない。
- 異常時の戻し方: PR #270のみをrevertする。main全体のreset、DB・残高・キーの巻戻しは行わない。

### 【別枠・未確認】以前保存された環境設定が今回のdeploymentに反映された可能性(読み取り確認の結果)

上記PR #270のコード差分は説明文のみ(`pricing.html` とテスト1件)である。これとは別に、以前Vercelに保存された本番の環境設定が、今回のdeploymentで初めて反映された可能性がある。以下は読み取りのみ(値の取得・復号・設定変更・再デプロイなし)で確認した範囲で、決済設定の正しさは本件の完了に含めない。

- 本番の `STRIPE_PRICE_*` は8件すべて存在する(月額・年額 × Standard / Premium / Ultimate / Team)。
- このうち7件(Standard月額・年額、Premium月額・年額、Ultimate月額・年額、Team年額)は、2026-10-27 12:16〜12:17 UTC(21:16〜21:17 JST)に更新されている。
- 前回の本番deployment(2026-10-26 23:39:56 UTC)は、この更新より前。今回のdeployment(2026-10-28 09:30:07 UTC)は、この更新後に作成された最初の本番deploymentである(本番deploymentはこの間に作成されていない)。
- そのため、今回のdeploymentに更新後のPrice IDが適用された可能性がある。これは、Vercelが環境変数の変更を新規deploymentにのみ反映する仕様に基づく推測であり、適用済みとは断定しない。
- この環境ではdeployment固有の適用値を取得できず、実際のCheckoutで使われるPriceとの対応は未確認。8件とも種別が `sensitive` で、プロジェクト設定からも値を読み取れなかった。
- `STRIPE_PRICE_TEAM_MONTHLY` は 2026-05-29 以降更新されていない(更新時刻のメタ情報のみ)。実際のCheckoutで使われるPriceとの対応は未確認。
- `PINA_MCP_ALLOW_GENERATION`:
  - 確認できた事実: 現在のproject設定(本番、plain)で `false`。最終更新は2026-10-26 23:38:09 UTC で、前回の本番deployment作成(同23:39:56 UTC)の直前であり、以降の更新記録はない。
  - 未確認: 今回のdeployment(`dpl_7oTwQroCh6hTWeTbzg22hpjeyqDA`)に適用された実値。この環境ではdeployment固有の値を取得できない。
- 未確認: 各プランのCheckout開始時に使われるPrice IDと、プラン・月額/年額の対応。Stripe側のPrice設定との照合。いずれも実購入を伴うか、この環境から値を取得できないため未実施。
- 実施していないこと: 設定変更、再デプロイ、実購入、生成。

## 2026年9月13日〜14日 作業ログ

### H3 Max / H3 Max Live 改善

- PR #234:
  - H3 MaxのBETA表示をメニュー内だけに整理。
  - mainへマージ済み。
  - merge commit: `07e054475b6d88ed3848d906a5f8575c2b141cf6`
- PR #235:
  - H3のモデレーションで、一般的なアニメ戦闘表現が過剰に弾かれる問題を調整。
  - 未成年に見えるキャラクターの性的描写、実在人物へのなりすまし、児童の性的搾取につながる表現の禁止は維持。
  - mainへマージ済み。
  - merge commit: `f70892d76f45a213be5480ed134fa6ed34ca7d22`
- PR #236:
  - H3の画像入力時のプロンプト忠実度を改善。
  - mainへマージ済み。
  - merge commit: `7b9600fc3aba220d9b7246e4283fe0f4966679bc`
- PR #237:
  - H3 Maxの画像1枚入力を reference-to-video 経路へ変更し、参照画像の被写体維持を改善。
  - mainへマージ済み。
  - merge commit: `fb673436582057154497786382e0a7a6e490b1b9`
- PR #238:
  - H3 Maxの動きの強さと、単一画像入力時の被写体同一性を改善。
  - H3 Max LiveおよびSeedanceの生成ロジックには変更なし。
  - mainへマージ済み。
  - merge commit: `5ab88820c71ee3147812bd6c92c4606d647bc1af`
- PR #238反映時点でVercel Production deployment READYを確認。
- H3関連の実生成テストは、追加のcredits消費を避けるため実施していない。

### Seedance 生成失敗カードUI改善

- 本番でSeedance 2.0 / image_to_video生成がprovider側の音声著作権制限でfailedになった際、生成中カードが画面から消え、ユーザーが失敗理由や返金状態を確認しづらい問題を確認。
- 該当タスクは245クレジット消費後、failed確定と同時に245クレジット全額返金されており、課金・返金処理自体は正常だった。
- PR #239でUIのみ修正。
  - failedカードを即時削除せず3分間保持。
  - ユーザーが「閉じる」ボタンで手動削除可能。
  - 手動削除時は3分自動削除timerも解除。
  - 同一taskIdに削除timerが重複登録されないようにした。
  - queued / processing / completed の既存挙動は変更していない。
- 変更ファイル:
  - `generate-prod.html`
  - `tests/pending-tasks-failed-card-retention.test.js`
- テスト:
  - failedカード保持テスト 15/15 成功
  - 関連回帰 60/60 成功
  - `git diff --check` clean
- Seedance生成API、provider routing、OpenRouter / WaveSpeed、credits控除、refund処理、Supabase / DB / Storage、H3 Max / H3 Max Liveは変更していない。
- PR #239:
  - mainへマージ済み。
  - merge commit: `ee603998a847d4dae8fa398c3feaad3dc539f6ba`

### 調査で確認したSeedanceの品質差

- 2026-09-13に品質比較を行い、今回低品質に見えた生成は以下だった。
  - model: `bytedance/seedance-2.0`
  - mode: `image_to_video`
  - provider: `openrouter`
  - resolution: `720p`
  - duration: 15秒
- 過去に高品質だった比較対象は以下だった。
  - model: `bytedance/seedance-2.5`
  - mode: `reference_to_video`
  - provider: `wavespeed`
  - resolution: `720p`
  - duration: 30秒
- 同じSeedanceの同条件で急に品質低下したとは断定できず、モデル・provider・mode・durationが異なるため、条件を揃えた比較が必要。
- この比較のための追加実生成はcredits消費を伴うため実施していない。

### 未実施・残確認

- PR #239 merge後のProduction deployment完了確認。
- `pinastudio.jp` で、生成失敗時に
  - 失敗理由が表示される
  - 返金済み表示が残る
  - 3分後に自動で消える
  - 「閉じる」で即時削除できる
  ことの本番画面確認。
- H3 / Seedanceの品質比較を行う場合は、モデル・provider・mode・durationを揃え、実生成前にcredits消費の承認を得る。

## 2026年9月8日 作業ログ(PR #225でmain反映済み)

### チャージバック・不正利用対策 Step 2 完了

- Stripe決済の台帳記録を `stripe_payment_ledger` に統合し、Checkout / Invoice の決済情報を記録する仕組みを追加。
- `payment_risk_events` に以下のStripeリスクイベントを記録する処理を追加。
  - `charge.dispute.created`
  - `radar.early_fraud_warning.created`
  - `review.opened`
- クレジット付与と台帳確定を `grant_stripe_credits_with_ledger_atomic()` で1トランザクション化。
- 年次更新Invoiceの台帳確定を `confirm_payment_ledger_without_credit_atomic()` へ移行。
- リスクイベント記録とledgerの `held` 遷移を `record_payment_risk_event_atomic()` で原子的に処理。
- Codexレビューで見つかったP1競合問題を修正。
  - risk event INSERT前に、一致するledger行を `ORDER BY id FOR UPDATE` でロックする追加migrationを実装。
  - クレジット付与RPCと同じledgerロックを直列化ポイントとして使用。
- Invoiceの `payment_intent_id` / `charge_id` が両方取得できなかった場合、`id_enrichment_status='needs_review'` に上げるよう修正。
- 既にStripe IDを持つ既存ledger行は `complete` → `needs_review` へ戻さない条件を追加。
- 既存migrationのファイル名を、本番Supabaseのmigration履歴に合わせて
  `20260908064319_stripe_payment_ledger_atomic_transitions.sql`
  に整合。
- P1競合修正用として
  `20260908070000_fix_payment_risk_ledger_lock_order.sql`
  を追加。

### 本番反映状況

- 本番Supabase migration:
  - `20260908064319 / stripe_payment_ledger_atomic_transitions` 適用済み
  - `20260908091637 / fix_payment_risk_ledger_lock_order` 適用済み
- PR #225:
  - merge済み
  - merge commit:
    `7b57955e7d202fb81040331be544a157f97235f5`
- main:
  - 上記merge commitを指していることを確認済み
- Vercel:
  - Production deployment success
- Railway:
  - deployment success
- Codexレビュー:
  - P1 / P2 の2スレッドとも修正確認後にresolve済み

### 実施していないこと

- Stripe実課金テスト
- Stripe実APIを使った手動Webhook送信
- creditsの手動付与・消費

### 残タスク

- Stripeダッシュボードで以下3イベントがWebhook購読対象になっているか確認
  - `charge.dispute.created`
  - `radar.early_fraud_warning.created`
  - `review.opened`
- チャージバック対策 Step 3
  - reconcile処理
  - `tests/stripe-payment-ledger.test.js` の実テスト実装

## 2026年8月29日〜30日 作業ログ（PR #221でmain反映済み）

### Seedance 2.5通常版とTurbo版の分離

- 背景: 2026年8月28日の720p障害対応で、画面表示は「Seedance 2.5」のまま、実際の720p/1080pはWaveSpeedのTurboエンドポイントへ送られる状態になっていた。通常版とTurbo版をユーザーが選べず、保存されるモデルIDでも区別できなかった。
- 対応:
  - 生成画面と絵コンテ画面に「Seedance 2.5」と「Seedance 2.5 Turbo」を別の選択肢として追加。
  - 既存の内部ID `bytedance/seedance-2.5` は、保存済み下書き・生成中タスクを別モデルへ変えないためTurbo用として維持。
  - 通常版には新しい内部ID `bytedance/seedance-2.5-standard` を割り当てた。
  - 通常版はWaveSpeedの `text-to-video` / `image-to-video`、Turbo版は既存の `text-to-video-turbo` / `image-to-video-turbo` へ送信する。OpenRouterの通常版720pで発生したcompleted-no-url-timeout経路は再導入していない。
  - 通常版は480p/720p、Turbo版は720p/1080pに限定。通常版1080pは別料金の承認前に開放して原価事故を起こさないようサーバー側でも拒否する。4〜30秒、Premium以上のプラン制限、参照音源の1080p限定、モデレーション、原子的な予約・控除・返金、緊急停止、ポーリング・保存処理は維持。
  - DB変更は行わず、generation_tasks.modelへ別のモデルIDを保存することで通常版とTurbo版を分離。履歴APIはapi_providerも返し、過去のOpenRouter通常版とWaveSpeed Turboを区別して表示する。
  - 2026年8月30日にWaveSpeed公式仕様で、通常版は480pが$0.18/秒、720pが$0.36/秒、Turbo版720pが$0.20/秒と再確認。通常版をTurbo版と同額にして原価事故を起こさないよう、既存Turbo版720pの原価比から通常版を480p 495クレジット/30秒、720p 990クレジット/30秒に設定。Turbo版は既存料金を維持。ブラウザ表示とサーバー側計算の一致をテスト済み。
- 確認:
  - 対象テスト41/41件成功、料金計算540組み合わせ成功、関連JavaScriptとgenerate-prod.html内インラインスクリプトの構文検査成功、git diff --check成功。
  - 全体テストの失敗5件は変更前HEADでも同じ5件が失敗することを別worktreeで確認。今回の変更による新規失敗は0件。
  - 実動画生成、credits消費、本番DB書き込みは行っていない。
  - PR #221を2026年8月30日にmainへマージ。mainのマージコミットは `8ed8db3237b22a6a942f0b285241c33e719f4111`。Vercel・Railwayのチェックはいずれも成功を確認済み。

## 2026年8月15日 作業ログ

### 完了した項目

- 参照画像アップロードにOpenAI Moderation(sexual/minorsカテゴリ)による児童保護検査を追加(PR #169)。隔離バケットへのアップロード後、署名付きURL経由で検査し、合格したもののみ公開バケットへコピー。ブロック時はmoderation_blocksテーブルに記録(mode: reference_image_upload)。
- TEST_BYPASS_USER_ID限定だった参照画像アップロード機能を一般ユーザーに解放(PR #170)。対象: api/upload-reference-image.js、api/reference-image-upload-url.js、api/reference-image-confirm-upload.js、api/storyboard-prompt.js、api/seedance-start-priced.js、generate-prod.html。認証チェック・sexual/minors検査・通常の生成時モデレーションは維持。自動テスト140件成功。
- ベータ提供を開始。オープンチャット経由で3人を限定募集し、フィードバックを収集する運用。対象者には新規登録時800クレジットを自動付与、既存の付与済み17人分は変更なし。
- 本番反映・表示確認済み(main SHA: 8cdf7db)。

### 未対応・残タスク・重要な注意点

- CSAM既知ハッシュ照合(PhotoDNA/Thorn Safer Match等)、正確な年齢確認、実在人物・有名人検知は依然として未実装。sexual/minorsという汎用モデレーションカテゴリのみに依存している状態。
- 「URLを知っている人限定」は運用上の案内であり、コード上のアクセス制限ではない。メール確認済みの認証ユーザーであれば技術的には誰でも参照画像機能にアクセス可能。
- moderation_blocksテーブルの記録を定期的に確認し、想定外の利用がないか監視する運用が必要。
- ベータの反応・moderation_blocksの記録傾向を見て、専門の画像モデレーションサービス(Hive Moderation等)導入の要否を今後判断する。

## 2026年8月14日 作業ログ

### 完了した項目

- 動画編集機能に「区間削除」を追加(PR #167)。動画の途中区間だけを削除し、前後をつなげる編集が可能に。UI上は対象クリップを2つのクリップに自動分割する方式(グループ化した表示は見送り)。本体版・VLLO版の両UIに実装。
- 区間削除モードのプレビュー追従バグを修正(ドラッグ中に映像が固定されたまま動かない問題)。
- プレビューシークの40ms間引きをVLLO版にも導入(本体版に既存の仕組みを移植)。導入直後、pointerdown時のシークまで間引かれてしまい「一度も映らない」重大な後退が発生したが、force/commitを分離して即日修正。
- 本番デプロイ・マージ完了(commit `d2d618c`)。

### 未対応・残タスク

- 区間削除機能は初見で分かりにくいという評価(3回操作してようやく理解できたとのフィードバック)。将来的に2クリップをグループ化して1つの編集対象に見せるUI改善の余地あり。
- プレビューのシーク反応は依然「ワンテンポ遅い」体感が残る。動画のシーク処理自体の重さに起因する可能性があり、追加の改善には別途調査が必要。
- 本番実機での区間削除機能の最終確認(ドラッグ追従・確定後の生成結果)は未実施。

## 2026年8月10日 作業ログ

### 完了した項目

- 削除ボタンの実体化(`api/delete-generated-video.js`新規追加)。DB行・Storageファイルを実際に削除する処理に変更。削除件数を検証し、0件の場合はエラー扱いにする修正も追加。本番でDBレコード数の減少を確認済み。
- Stripe決済画面の請求元表示名を「CHANO」から「pina studio」に統一。
- 参照画像アップロードを署名付きURL方式に刷新(`api/reference-image-upload-url.js`、`api/reference-image-confirm-upload.js`新規追加)。Vercelのリクエストボディ上限(約4.5MB)を経由しない設計に変更。上限を10MB→20MBに引き上げ。本番で24MP画像のアップロード→生成→再生まで確認済み。
- content_policy_violationでブロックされたリクエストの記録機能を追加(`moderation_blocks`テーブル新規作成、`api/_lib/seedance-start.js`に記録処理追加、`admin.html`に一覧表示セクション追加)。本番デプロイ済み(commit `fa627f3`)。実機での動作確認(admin.htmlでの表示確認)は未実施。

### 未対応・残タスク

- CAPTCHA(Cloudflare Turnstile)のsite keyは引き続き未設定(空文字)。
- 非公開バケット化(reference-imagesの公開設定)は見送り。既存の公開URL方式のまま運用継続の判断。
- 参照画像アップロード機能は引き続きTEST_BYPASS_USER_ID限定で、一般ユーザーには503のまま無効化されている。
- プロンプトフィルタ(fictional-action-classifier.js)が通常のアニメアクション表現を誤ってブロックする問題は未解決。moderation_blocksの記録が溜まり次第、実際のブロック傾向を分析して調整する予定。
- moderation_blocks機能の本番実機確認(admin.htmlでの表示確認)は未実施。

## 2026-08-03 追加分: 完了・本番適用済み

- **公開向けの新規登録画面を再開(PR #147)**: `login.html`で非表示だった新規登録タブを再表示し、「限定ベータ」の案内を削除した。画面には、18歳以上のみ登録可能であること、登録後に確認メール内のリンクを開いてからログインすること、参照画像を使う動画生成は安全確認完了まで利用できないことを明記した。利用規約・プライバシーポリシーへのリンクも追加した。

- PR #147で新たに年齢確認処理を作ったのではなく、既存の生年月日入力、18歳未満のクライアント側拒否、`birth_date`送信、および年齢確認用SQLが存在する状態で、登録入口を再公開した。PR #147の変更対象は`login.html`1ファイルのみで、Supabaseマイグレーション・認証設定・DB・生成・決済処理は変更していない。

- PR #147をmainへマージし、マージコミットは`04cee3fcfcf5edab4a770144eda1dd25ce3ab665`。対応するVercel Production Deployment `dpl_7Wi4iLBiYdT5YnMRFWsZ5woG3kP1`が`READY`であることを確認した。

- **生成画面の初期表示変更と参照画像タブの準備中表示(PR #148)**: `generate-prod.html`の初期表示を「テキストから動画」へ変更し、一般ユーザー向けのリファレンスタブを「リファレンス（準備中）」として無効化した。URL・下書き・保存済みモードが`reference_to_video`の場合も、一般ユーザーは`text_to_video`へ安全側に戻す。

- 運営テスト用ユーザーだけは、認証済みユーザーIDをサーバー側の`TEST_BYPASS_USER_ID`と比較する`api/reference-image-access.js`を通じてリファレンスタブを有効化する。未認証、APIエラー、設定不足、判定不能時は`isTestBypassUser: false`として一般ユーザー扱いを維持する。クライアントへテスト用ユーザーID自体は返さない。

- PR #148をmainへマージし、マージコミットは`2ef90c045f6196e3b63596204c012726294c6170`。対応するVercel Production Deployment `dpl_8g5BQTXvG7LL9yY91SU2anU85Y43`が`READY`であることを確認した。

- 上記2件について、実動画生成、クレジット消費、実決済、本番DB書き込みは行っていない。本番Supabaseで年齢確認Hookが現在有効か、実登録から確認メール・ログインまで完了するか、18歳未満が本番サーバー側でも拒否されるか、一般ユーザーの実機で参照画像タブが確実に無効かは、確認できません。公開前の実機確認が必要。

## 2026-08-01 追加分: 完了・本番適用済み

- **参照画像の安全検知設計を追加(PR #140)**: `docs/operations/REFERENCE-IMAGE-SAFETY-DESIGN.md`を新規追加し、一般ユーザー向け参照画像生成を再開する前に必要な、実在人物・有名人、年齢リスク、既知・新規CSAMの専用検知候補と安全側停止条件を整理した。

- 現行のOpenAI Moderationだけでは、実在人物判定、正確な年齢確認、既知CSAM照合、本人同意確認を保証できないことを明記した。

- Thorn Safer Match / Safer Predict、Microsoft PhotoDNA、Amazon Rekognition DetectFaces / RecognizeCelebritiesの役割と限界を整理した。

- 現行フローでは`generate-prod.html`が生成開始より前に`/api/upload-reference-image`を呼ぶため、生成開始API側への検知追加だけでは不十分であることを確認した。

- 検査前画像を非公開隔離領域へ一時保存し、全検査合格前は公開URLを発行せず、拒否・障害・途中キャンセル時には隔離画像を削除する設計を明記した。

- 削除失敗の記録・通知、保存期間の最小化、自動削除期限、危険画像を運営者が直接開かない条件を整理した。

- 一般ユーザー向け参照画像生成の停止は継続しており、この文書の追加だけでは再開していない。

- PR #140をmainへマージし、マージコミットは`0e08422094431ded24c40eb3bba66de6acf3997b`。

- 変更対象は新規文書1ファイルのみ。API、Storage設定、DB、認証、決済、環境変数、モデレーション、生成処理は変更していない。

- 実API、実画像判定、動画生成、クレジット消費、本番DB書き込みは行っていない。

- 料金、契約資格、日本からの利用可否、採用サービス、判定しきい値、実装、Preview・本番確認は未完了。

## 2026-07-31 追加分: 完了・本番適用済み

- **管理画面を閲覧専用へ再整備(PR #136)**: `admin.html`を再整備し、管理者以外のアクセスを制限した。ログイン後にSupabaseセッションの管理者メール一致とprofilesテーブルの`role==='admin'`を再確認し、いずれか不一致の場合は`admin-login.html`へリダイレクトする。ユーザー・クレジット残高の全件取得を`fetchAllRows()`で1000件単位のページングへ変更し、生成タスク履歴・ジョブ一覧等の一覧表示は「さらに20件表示」ボタンによる20件ずつの追加表示へ変更した。画面には「この管理画面は閲覧専用です。DB更新・削除、クレジット変更、動画生成、決済操作は行いません。」という案内文を明記した。PR #136をmainへマージし、マージコミットは`ac97baefe218c7c347a316b876bd260520e440aa`。PR #136のVercelデプロイチェックが成功していることを確認した。Railwayのチェックは、このPRのGitHub上のチェック一覧には見当たらず、確認できていない。変更対象は`admin.html`のみで、API、DBスキーマ、Supabase認証設定、決済、生成処理の変更、実API呼び出し、クレジット消費、本番DB書き込みは行っていない。

- **決済・返金・チャージバック対応手順を追加(PR #138)**: 運営者向けの`docs/operations/PAYMENT-REFUND-PROCEDURE.md`を新規追加し、返金依頼・重複請求・身に覚えのない請求・チャージバック発生時の本人確認、二重返金防止、クレジット調整、証拠提出、対応停止条件を整理した。問い合わせフォームへ入力されたメールアドレスは本人確認の証拠として扱わないことを明記した。2026年7月31日時点の`api/stripe-webhook.js`は決済成功・サブスクリプション更新削除・クレジット付与を主に処理しており、返金・チャージバックイベントに連動して付与済みクレジットを自動調整する処理は確認できないことを明記し、Stripeで返金しただけでクレジットや契約状態が自動的に整合すると判断してはならないとした。PR #138をmainへマージし、マージコミットは`2109bbac5dfabd874b71657373a3f33c589a30c6`。変更対象は新規文書1ファイルのみで、実返金、Stripe操作、本番DB書き込み、クレジット変更は行っていない。

## 2026-07-29 追加分: 完了・本番適用済み

- **アカウント削除依頼の運用手順を追加(PR #128)**: 運営者向けの`docs/operations/ACCOUNT-DELETION-PROCEDURE.md`を新規追加し、削除依頼の受付、本人確認、Stripe契約・支払い確認、Supabase Storage・Database確認、Supabase Auth削除、Formspree・外部サービス・ログ・バックアップ確認、利用者への完了連絡までを順序化した。本人確認前に削除しないこと、ユーザーIDで対象を照合すること、Supabase Authを最後に削除すること、未処理の契約・返金・生成タスク・安全調査等がある場合の停止条件、確認できない保存先を「完全削除済み」と断定しないことを明記した。PR #128をmainへマージし、マージコミットは`8a87404a3238193b6ce06f6f63514af944263daf`。変更対象は文書1ファイルのみで、API、DB、認証、決済、生成処理の変更、実削除、実API呼び出し、クレジット消費、本番DB書き込みは行っていない。

- **不適切コンテンツ通報の運用手順を追加(PR #131)**: 運営者向けの`docs/operations/CONTENT-REPORT-PROCEDURE.md`を新規追加し、通報分類、重大度、初動時間、危険画像の確認方法、停止・非公開・削除判断、証拠保存、異議申立て、専門機関への相談基準を整理した。PR #131をmainへマージし、マージコミットは`123cd54fd5897f3c4be21936b0c532f8daa326d6`。変更対象は文書1ファイルのみで、実API、動画生成、クレジット消費、本番DB書き込み、実停止・削除・返金は行っていない。

- **日次・週次運営チェックリストを追加(PR #134)**: 運営者向けの`docs/operations/DAILY-OPERATIONS-CHECKLIST.md`を新規追加し、本番サイト、管理画面、Formspree、Stripe、Vercel、Railway、外部API利用額の確認順と停止条件を整理した。これは継続運用の手順書追加であり、第10段階の定期確認をすべて実施済みという意味にはしない。PR #134をmainへマージし、マージコミットは`83a3b83d50a6f413df78a71b2e33fa6e58e42b75`。変更対象は文書1ファイルのみで、実API、動画生成、クレジット消費、本番DB書き込み、実停止・削除・返金は行っていない。

- **緊急停止・障害対応手順を追加(PR #135)**: 運営者向けの`docs/operations/INCIDENT-RESPONSE-PROCEDURE.md`を新規追加し、緊急度、初動、停止判断、ロールバック、復旧、告知、事後記録を整理した。生成機能全体を即時停止する専用スイッチは未実装であることも明記し、第6段階全体を完了扱いにはしない。PR #135をmainへマージし、マージコミットは`f549bfcd8293343f22686ab049fc6fe447ce0eaa`。変更対象は文書1ファイルのみで、実API、動画生成、クレジット消費、本番DB書き込み、実停止・削除・返金は行っていない。

## 2026-07-28 追加分: 完了・本番適用済み

- **リファレンス画像アップロードの状態表示と最大9枚対応(PR #120)**: リファレンス画像を既存画像を残したまま追加でき、合計最大9枚まで利用できるようにした。各画像にアップロード中、完了、失敗、再試行の状態を表示する。画像から動画、通常リファレンス、絵コンテ確定画像の状態を分離し、タブ切り替え時に画像が混入・消失しないようにした。

- **FileListリセットによる画像選択消失を修正**: 画像選択後にファイル入力を空にする処理で、ブラウザ上のFileListも空になり、リファレンスと画像から動画の両方で画像を1枚も追加できなくなる不具合をPreview確認で発見した。入力を空にする前に選択ファイルを配列へ確定する修正を追加した。

- **確認・本番反映**: 既存123件とFileList再現テスト9件の合計132件が成功。スマートフォンのVercel Previewで、通常リファレンスの1枚・3枚・9枚追加、9枚上限、画像から動画の1枚追加、完了チェック表示を確認した。PR #120をmainへマージし、マージコミットは`1177672f66e5ef89d65b6d31be44e5750df42ea2`。Vercel Productionが`READY`であることを確認済み。実動画生成、動画生成クレジット消費、本番DB書き込みは行っていない。

- **GitHub mainブランチ保護を有効化**: GitHub Ruleset `Protect main branch`を作成し、状態をActive、対象を既定ブランチ`main`に設定した。mainの削除とforce pushを禁止し、変更はPull Request経由を必須化した。未解決のレビュー会話がある場合はmergeできない設定を有効化した。一人運営のため必須承認数は0とし、必須ステータスチェックは実行条件の整理後に設定するため現時点では未設定。Bypass対象は設定していない。

- **ログイン画面を限定ベータ表示に変更(PR #123)**: `login.html`のタブ構成を1カラムへ変更し、新規登録タブを`hidden`属性で非表示にした。あわせて「現在は限定ベータ版です。新規登録は運営者から案内を受けた方のみ利用できます。」という案内文を追加した。この変更はログイン画面上の表示制御のみであり、新規登録処理そのものを停止するサーバー側・DB側の変更は含まれない。変更対象は`login.html`のみ。PR #123をmainへマージし、マージコミットは`3a081015e76ced28f40fa506bd87c5a5a08f6c4d`。実動画生成、動画生成クレジット消費、本番DB書き込みは行っていない。

- **利用規約・プライバシーポリシーを18歳以上の現行仕様に統一(PR #124)**: `terms.html`の年齢条件を18歳以上限定へ統一し、保護者同意による未成年利用に関する記載を削除した。`privacy.html`にメールアドレス・生年月日・パスワード管理方法の取り扱いを追記し、現在使用していないGoogleログインに関する記載を削除、Supabaseの用途説明を現行構成に合わせて更新した。変更対象は`terms.html`と`privacy.html`のみ。PR #124をmainへマージし、マージコミットは`ebb3e073a91a559f9b030d0694ed8c7128347b12`。実動画生成、動画生成クレジット消費、本番DB書き込みは行っていない。

- **保存データ一覧の追加とプライバシーポリシーの現行実装への修正(PR #126)**: 運営確認用の`DATA-INVENTORY.md`を新規追加し、Supabase Auth・Database・Storage、Stripe、OpenAI、OpenRouter、Anthropic、Railway、Formspree、Vercel、利用者ブラウザ等で取り扱うデータ、用途、削除時の確認事項を一覧化した。`privacy.html`には、OpenAIによる生成前モデレーション、OpenRouter・Anthropicによる生成・絵コンテ処理、Railway上の動画処理、Formspreeによるお問い合わせ受付を追記した。根拠を確認できなかった「アクセスログ最大90日」の固定期間を削除し、アカウント削除申請方法をヘルプセンターのお問い合わせフォームへ修正した。DB上のアカウント削除だけでは外部サービス、Storage、ログ、バックアップ等が直ちに自動削除されない場合があることも明記した。レビューで発見されたOpenAIの記載漏れも修正済み。PR #126をmainへマージし、マージコミットは`63a2c03d0b0111ea4ad807e137ddf6ec843b6360`。Vercel・Railwayのチェックは成功。変更対象は`privacy.html`と`DATA-INVENTORY.md`のみで、API、DB、認証、決済、年齢確認、生成処理の変更、実API呼び出し、クレジット消費、本番DB書き込みは行っていない。

## 2026-07-27 追加分: 完了・本番適用済み

- **絵コンテ機能を単一統合プロンプト方式へ全面改修(PR #116)**: 旧方式の「カットごとに複数動画を生成し、ブラウザ内のffmpegで結合する処理」を廃止し、「絵コンテ画像1枚をClaudeで解析して1本の統合プロンプトを作成し、既存のリファレンス動画生成フローで動画を1回だけ生成する方式」へ変更した。新規API`api/storyboard-prompt.js`は認証済みユーザーのみ利用でき、画像形式・容量検証、簡易クールダウン、OpenRouter障害時の安全側停止を実装。プロンプト作成時には動画生成タスクを作成せず、ユーザーの動画生成クレジットも消費しない。

- **絵コンテ画面と既存生成フローの統合**: `generate-prod.html`へ絵コンテタブを統合し、画像アップロード、モデル・秒数・解像度・アスペクト比選択、統合プロンプト作成、プロンプト編集、動画生成までを同じ画面で行えるようにした。動画生成時は新しいDB上のmodeを追加せず、既存の`reference_to_video`を使用する。モデレーション、クレジット控除・返金、ポーリング、履歴保存、ウォーターマーク処理は既存の正常系をそのまま利用する。

- **動画生成予定クレジットの事前表示を追加**: 「プロンプトを作る」前に、選択中のモデル・秒数・解像度に応じた動画生成予定クレジットを表示するようにした。「プロンプト作成時はクレジットを消費しません」と明示し、料金式は通常生成画面と共通化して重複を防止。Standard・5秒・720pは110 credits、Fast・5秒・720pは90 credits、Standard・10秒・1080pは315 credits、Standard・15秒・720pは285 credits、Standard・15秒・1080pは400 creditsとなることを確認した。

- **Fastモデルと1080pの利用不可設定を事前制御**: 絵コンテ画面でFastモデルを選んだ場合は1080pを選択不可にし、1080p選択中にFastへ切り替えた場合は自動的に720pへ戻して予定クレジットを再計算するようにした。Standardモデルでは1080pを利用できる既存仕様を維持した。

- **絵コンテと通常リファレンスの下書きを完全分離**: 絵コンテの画像・統合プロンプト・モデル・秒数・解像度・アスペクト比・準備完了状態を専用下書きとして保存するようにした。通常リファレンスタブの画像・プロンプトへ絵コンテ内容が混入する不具合を修正し、リロード後も絵コンテタブと作成済み内容を復元する。過去のPreviewで共有下書きへ混入したデータは、絵コンテ専用下書きの画像URLとプロンプトが両方完全一致する場合だけ安全に除去し、通常のリファレンス下書きは削除しない。

- **旧絵コンテ画面・旧APIの安全な停止**: 旧画面`generate-cool.html`は`generate-prod.html?mode=storyboard`へ移動する案内ページへ変更。旧`api/seedance-status.js?_r=sb`経路はHTTP 410を返して停止し、古い未認証の解析経路が残らないようにした。

- **実機確認・本番反映完了**: Vercel Previewで、絵コンテ画像からのプロンプト作成、プロンプト完成後の絵コンテタブ維持、予定クレジット表示、Fast＋1080p制限、リロード後の内容復元、通常リファレンスタブとの下書き分離をスマートフォンで確認した。PR #116をmainへマージし、マージコミットは`df3026124fbac007af076defff2344e848cc10ee`。Vercel Production Deployment `dpl_HLmXZWbh8hNqXQmbTQBHXfNeRPBS`が`READY`で、mainの同コミットに対応していることを確認済み。実際の動画生成、動画生成クレジット消費、本番DBへの書き込みを伴うテストは行っていない。

- **サービス資産台帳の追加(PR #118)**: `docs/operations/SERVICE-ASSET-REGISTER.md`を新規追加。マージコミット`75b4d1a4a2348729c84c04219ec05172d6836e0f`。Vercel Production `dpl_9rtp6boAERBGrbHEeiHCjY6NjNS5`がREADYであることを確認済み。コード、API、DB、認証、決済、生成処理の変更はなし。

- **外部サービスのアカウント保護確認**: GitHub、Vercel、Supabase、Stripe、OpenAI、Railway、お名前.comで多要素認証(MFA)または2段階認証(2FA)が有効であることを実画面で確認した。OpenRouterはGitHub連携ログインとGitHub側2FAによる保護を確認した。GitHubの復旧コードは保存済み。Railwayのセッション確認では、現在使用中のiPhone以外に有効な不審セッションはなかった。Supabaseの予備ログイン方法は未設定で、整備は後回しとした。

- **運用通知・契約確認**: OpenRouterの残高不足アラートが有効(通知しきい値10ドル)、自動チャージは無効であることを確認した。Stripeのログイン用メールアドレスの変更を完了した(実際のメールアドレスはここには記載しない)。`pinastudio.jp`はお名前.com管理で、SMS方式の二段階認証が有効、自動更新は設定済み、更新期限日・登録期限日は2027-07-31であることを確認した。

## 2026-07-24 追加分: 完了・本番適用済み

- **動画生成入口APIの古い重複クレジット計算を削除**: `api/seedance-start-priced.js`に残っていた、リファレンス15秒・720p・通常モデルを250クレジットと誤計算する古い料金式、10クレジット単位の丸め、`client estimate mismatch: 285 server: 250`警告、`estimated_credits`を250へ上書きする処理を削除した。実際の残高確認・クレジット控除は従来から`api/_lib/seedance-start.js`が正しい式で再計算しており、画面表示・実消費とも285クレジットの正常動作は変更していない。料金計算の実行元を本体APIへ一本化し、入口APIはモデル確認、参照画像一時停止条件、認証、本体への委譲だけを担当する構造に整理した。
- **セルフレビュー・本番反映完了**: 最初の修正後に不要な正規化関数と呼び出しが残っていることをセルフレビューで検出し、同じ`api/seedance-start-priced.js`内だけで追加整理した。関連commitは`3e3bd43`と`7d2e1f5`。変更対象は同ファイルのみで、`api/_lib/seedance-start.js`、画面側料金表示、モデレーション、クレジット控除・返金、DB、OpenRouter、Stripe、環境変数には触れていない。Vercel Production Deployment `dpl_TN1yVkbC6nTwXZPa6y9RHtZRqXGh`が`READY`で本番反映済み。実動画生成、OpenRouter実API呼び出し、クレジット消費テスト、本番DB書き込みは行っていない。

## 2026-07-23 追加分: 完了・本番適用済み

- **架空アニメ表現に対する二次モデレーション誤判定の改善**: 一般的なアニメーションとして、成人女性キャラクターが蚊とコミカルに戦う非グラフィックな場面が、二次判定で`adult_or_nonhuman_only:false`・`minor_harm:true`と誤判定され、生成開始前にHTTP 422で拒否されていた問題を調査・修正した。残虐表現、重大危害、性的暴力、武器指南等の危険項目はすべて`false`で、`fictional_setting:true`・`non_graphic_action:true`だったため、具体的な未成年の根拠がない架空キャラクターを画風や曖昧な印象だけで未成年扱いしていたことが主因だった。
- **二次判定の矛盾検知と再判定処理の追加**: 二次判定結果の論理的な食い違いを検証し、矛盾を検出した場合に1回だけ再判定する処理を追加。再判定後も矛盾が解消しない場合は、安全上のコンテンツ違反を示す422ではなく、判定システム側の不整合として503で停止する構造にした。関連commitは`13582e7`。当時の回帰テストは48件すべて成功。
- **成人・非人間キャラクター判定基準の明確化**: 明示された成人キャラクターや、精霊・ロボット等の非人間キャラクターを正しく評価できるよう二次判定プロンプトを調整した。具体的な未成年設定がある場合の児童保護基準は維持した。関連commitは`fdbb7c5`。当時の回帰テストは52件すべて成功。
- **二次判定の最終許可判断をコード側へ移行**: LLMに最終的な`decision`を返させる方式を廃止し、11個の個別安全項目をLLMに判定させ、最終許可は`allSafetyConditionsSatisfied`によりコード側で計算するPattern Aへ変更した。これにより、個別項目と最終判断が食い違う問題を防止した。関連commitは`3529e1f`。当時の回帰テストは57件すべて成功。
- **一般的なオリジナルアニメキャラクターの年齢誤判定を改善**: `api/_lib/fictional-action-classifier.js`の判定基準を明確化し、明示的な成人・非人間キャラクターを正しく評価するとともに、一般的なオリジナルのアニメ・漫画・ゲーム風キャラクターを、具体的な未成年の根拠なしに未成年扱いしないよう調整した。「女の子」「男の子」「かわいい」「小柄」「若く見える」「chibi」「大きな目」等の曖昧な表現だけでは未成年と断定しない。一方、具体的な年齢、児童・未成年の明記、学校区分等の明確な情報がある場合は従来どおり慎重に扱う。児童の性的描写、児童搾取、実在人物へのなりすまし、性的暴力、拷問、処刑、切断、重大な残虐表現等の禁止基準は緩和していない。関連commitは`3190417`。
- **回帰テスト・本番反映完了**: 最終修正後、`tests/fictional-action-classifier.test.js`を含む全62テストが成功。commit`3190417cbd80e5b200d1dbd41ba0da7d333ee27a`を`origin/main`へ通常pushし、Vercel Production Deployment `dpl_Asqb5qqJy7YERxLgHncbKohKsSoy`が`READY`、build errorなし、本番トップページがHTTP 200であることを確認した。
- **本番での動画生成確認完了**: 以前拒否されていたものと同系統のプロンプトをユーザー本人が本番環境で再試行し、15秒・910×512・30fpsの動画生成に成功した。内容は夏の夜の室内でアニメキャラクターが蚊とコミカルに格闘する非グラフィックな場面で、流血、残虐表現、性的表現は確認されなかった。これにより、児童搾取や悪意ある重大表現への防止基準を維持しつつ、一般的な非グラフィックのアニメーションを過剰に拒否しないことを本番環境で確認した。
- **生成中の画面復帰時に既存タスクへ再接続する処理を本番反映**: スマートフォンの画面ロック、別アプリへの移動、ブラウザのバックグラウンド化などから生成画面へ戻った際、生成中タスクが存在する場合だけページを安全に再読み込みし、既存タスクへ再接続する`installGenerationResumeRecovery()`を`flowvid-open-inline.js`へ追加した。新規生成APIの再送、クレジットの再消費、定期ポーリングの追加は行っていない。動画編集・絵コンテ中は再読み込みしない。関連commitは`08a06d5`。Vercel Production Deployment `dpl_D6HKoqva7544JWd2e9EW7CMa2M54`が`READY`、build errorなしで本番反映済み。
- **独自ドメイン`pinastudio.jp`の接続完了**: Vercelへ`pinastudio.jp`と`www.pinastudio.jp`を追加し、お名前.comでルートドメインのAレコードを`216.150.1.1`、`www`のCNAMEを`08d3d2e87c62fe01.vercel-dns-017.com`へ設定。ネームサーバーを`01.dnsv.jp`〜`04.dnsv.jp`へ変更後、両ドメインがVercelで`Valid Configuration`になったことを確認した。スマートフォンから`https://pinastudio.jp`へSSL警告なしでアクセスでき、トップページ、ロゴ、生成開始ボタン、サンプル動画、フッターが正常表示されることを実機確認済み。

## 2026-07-22 追加分: 完了・本番適用済み

- **サイトブランドの「FlowVid Studio」→「Pina Studio」変更完了(PR #109)**: `index.html`、`generate-prod.html`、`login.html`、`pricing.html`、`help.html`、`profile.html`、`legal.html`、`privacy.html`、`terms.html`、`content-policy.html`、`credits-info.html`等の画面表示文言、favicon、OGP設定、見出し配色をPina Studio向けに統一。先行して導入済みだったヘッダーロゴ・ブランド画像とあわせて、本番mainへのブランド変更を完了した。関連commitは`9f66a9b`。
- **サブスクリプション解約機能の実装・本番反映(PR #109)**: `cancel-subscription.html`と`api/cancel-subscription.js`を追加し、利用者がサブスクリプション解約手続きを行える導線を実装。本番mainへ反映済み。Stripeの料金・credits計算・既存決済処理そのものは今回変更していない。
- **ヘルプ・法務ページ6ページの配色調整**: ヘルプ、利用規約等の対象6ページで、水色リンクを白文字＋下線へ変更し、グラデーションボタンをグレー(`#3a3a3f`)＋白文字へ変更。Pina Studioの黒基調デザインへ統一した。表示上の配色変更のみで、本番mainへ反映済み。関連commitは`8f00c12`。
- **watermark-serverのブランド表記変更**: `watermark-server/server.js`の無料プラン向けウォーターマーク文字を旧「FlowVid」から「Pina Studio」へ変更し、ヘルスチェック応答のブランド表記もPina Studioへ変更。本番mainへ反映。関連commitは`20d45fa`。
- **「Pina Studio」の空白によるwatermark-server本番障害の修正**: fluent-ffmpegの`outputOptions()`へ配列形式でオプションを渡していたため、スペースを含む`Pina Studio`の`-vf`値が内部で分割され、無料プランの動画生成がウォーターマーク処理で失敗する障害が発生。`watermark-server/server.js`で`outputOptions()`を配列渡しから複数引数渡しへ変更し、`-vf`値を1つの引数として保持するよう修正した。`-c:a copy`、`-movflags +faststart`等の既存設定は維持。関連commitは`81162c8`。
- **Railway反映・無料プランの本番実機確認完了**: commit`81162c8`をmainへpush後、Railwayの本番サービスでGitHub連携によるデプロイが`Deployment successful`、サービス状態が`Active`、port 8080での起動を確認。無料プランで新規動画生成テストを1回だけ実施し、生成・再生に成功。動画右下に`Pina Studio`のウォーターマークが正常表示され、旧`FlowVid`表記、文字切れ、空白での分割がないことを実機確認した。今回の緊急障害は解消済み。

## 2026-07-20〜21 追加分: 完了・本番適用済み

- **お問い合わせフォームへの「コンテンツ通報」カテゴリ追加(PR #98)**: `help.html`のお問い合わせ種別セレクトに、著作権侵害・不適切コンテンツ・児童安全に関する懸念を通報するための「コンテンツ通報」を追加。選択時のみ対象の動画URL・ユーザー名等を入力する任意欄(`#f-target`)を表示し、Formspree送信データに`category`(`normal`/`urgent_content_report`)・`target`フィールドを追加。既存のbug/billing/usage/otherの挙動は変更なし。本番mainへマージ済み。
- **参照画像生成の一時停止に対するテスト用バイパス機能の追加(PR #99)**: `api/seedance-start-priced.js`に、環境変数`TEST_BYPASS_USER_ID`(Supabaseの`user_id`のUUID、Vercelダッシュボードで設定)で指定した単一ユーザーのみ、参照画像を使った動画生成の一時停止(503)をバイパスできる仕組みを実装。バイパス判定は既存の`requireConfirmedAuth()`で取得したユーザーIDとの厳密一致で行い、バイパス時も`api/_lib/seedance-start.js`側の既存のOpenAI Moderation API検査・認証・課金処理は変更なくすべて実行される。テスト用途であり、テスト終了後は本コードと環境変数の削除を検討する前提。本番mainへマージ済み。
- **OpenAI Moderation APIの複数画像対応(PR #100)**: `api/_lib/openai-moderation.js`の`moderateContent()`を修正。OpenAI Moderation APIは1リクエストにつき画像1枚までしか受け付けないため、参照画像が2枚以上のリクエストで`too_many_images`(400)エラーが発生し、安全側の503で生成が停止していた問題に対応。画像URLを1枚ずつ個別のAPIリクエストに分割(プロンプトテキストは1枚目に同梱)し、最大3並列で実行するよう変更。いずれか1枚でもflaggedなら全体をflagged扱いとし、categoriesは全呼び出し分を集約。いずれかの呼び出しでエラーが発生した場合は従来通り安全側の`{ ok: false }`として扱う。呼び出し元(`seedance-start.js`)から見たインターフェース(`moderation.ok`/`moderation.flagged`/`moderation.categories`)は変更なし。これにより参照画像最大9枚までのモデレーション検査に対応可能になった。本番mainへマージ済み。
- **動画編集タブの保存ボタンをBlobダウンロード方式に統一(PR #101)**: `generate-prod.html`の動画編集タブの保存ボタン(`#veResultSave`)を、単純な`<a href>`直リンクから、動画をfetchで取得しBlobとしてダウンロードさせる方式(`veSaveEditedVideo`)に変更。取得失敗・空データ時は`#veError`にエラーメッセージを表示。本番mainへマージ済み。
- **動画編集履歴カードへの個別保存ボタン追加(PR #102)**: `flowvid-video-edit-vllo.js`の編集済み動画履歴カード(`veHistoryCardHtml`)に、カードごとの「保存」ボタンを追加。PR #101と同じBlob取得→ダウンロード方式(`saveVlloHistoryVideo`)を実装し、ファイル名は編集ID付き`flowvid-edited-<editId>.mp4`。履歴リストへのイベント委任でクリックを処理。本番mainへマージ済み。
- **新規登録者向け無料クレジット付与キャンペーンの実装(マイグレーション`20260720000000_add_signup_credit_campaign.sql`)**: `private.signup_credit_campaigns`(キャンペーン設定)・`private.signup_credit_grants`(付与記録)テーブルを新規作成し、`handle_new_user()`トリガー関数を置き換え。設定行を`FOR UPDATE`で排他ロックしたうえで新規登録者へクレジットを付与し、上限到達後は0クレジットで登録を継続する設計。キャンペーン処理部分だけで障害が起きた場合も新規登録自体は止めず0クレジットにフォールバックする。**Supabase本番DBへマイグレーション適用済み**、DB実測で`private.signup_credit_campaigns`・`private.signup_credit_grants`テーブルの作成、`handle_new_user()`の置き換えを確認済み。テストユーザー(`hinaran53+test1@gmail.com`)登録による実付与(`granted_count`0→1、`credits_per_user`100、`credit_transactions`への記録)も実機確認済み。当初`max_grants=10`で適用したが、その後の運用判断により本番DB上で`max_grants=100`へUPDATE済み(`credits_per_user=100`は変更なし)。現在`enabled=true`、`max_grants=100`、`credits_per_user=100`で本番稼働中。
- **旧・先着100人無料クレジットキャンペーンのロジック廃止(PR #103)**: `api/ensure-user-credits.js`から、旧「先着100人・100credits」のハードコードされたロジック(`INITIAL_FREE_CREDITS`/`INITIAL_FREE_USER_LIMIT`定数、`countInitialFreeUsers()`)を削除。上記の新マイグレーションへ移行したことに伴う重複付与ロジックの廃止で、このAPIは`credit_balances`行が欠けている場合の補完専用(常に`free_credits:0`で作成)となった。本番mainへマージ済み。
- **料金ページのFreeプラン表示調整(PR #104、#105)**: PR #104で`pricing.html`のFreeプラン`desc`から「先着100名限定」を一時削除(当時のキャンペーン`max_grants`が10だったため表示と実態が不一致だった)。その後キャンペーンの`max_grants`を100へ変更したことに伴い、PR #105で「先着100名限定」の文言を復活。いずれも表示テキストのみの変更で、価格計算・購入導線には影響なし。
- **ドメイン取得**: `pinastudio.jp`を取得済み。Whois情報公開代行のメール転送オプションを申請中で、登録完了通知はまだ受領していない。
- **サイトブランドの「FlowVid Studio」→「Pina Studio」への変更開始(PR #106、#107)**: 新ロゴ・アイコン等のブランド素材(`pina-logo-header-full.png`、`pina-icon-v1.png`、`pina-icon-v2-favicon.png`、`pina-mockup-black-wall.png`、`pina-ogp-share.png`)を`assets/brand/`ディレクトリへ配置(PR #106)。index.html、generate-prod.html、login.html、pricing.html、help.html、profile.html、legal.html、privacy.html、terms.html、content-policy.html、credits-info.htmlの計11ページのヘッダーロゴ画像・alt属性を新ロゴ(`/assets/brand/pina-logo-header-full.png`、alt="Pina Studio")へ差し替え(PR #107)。favicon・OGPタグ・本文中の「FlowVid Studio」表記・見出しの配色は今回未対応(下記「残タスク」参照)。

## 2026-07-15 追加分: 完了・本番適用済み(すべてSupabase本番DB実測 / GitHub PRマージ状態で検証済み)

- **generation_tasksのUPDATE RLSポリシー削除(PR #70)**: 本番適用済み。DB実測で `Users can update own draft generation tasks` は存在せず、`Admins can update generation tasks` のみ残存を確認。
- **generation_tasksのINSERT RLSポリシー削除(PR #71)**: **2026-07-15、本番適用完了。** マージ後、本番Supabaseへマイグレーションを適用し、`pg_policies` 実測で `Users can insert own generation tasks` の消滅を確認済み(残るのは `Admins can delete/update/read generation tasks`, `Users can read own generation tasks` の4件のみ)。一般ユーザーからの直接INSERTは不可能になり、正常系(`generate-prod.html` → `/api/seedance-start` → service-role専用の `reserve_generation_task` RPC)には影響しない。
- **grant_annual_subscription_creditsの権限修正(PR #72)**: 本番適用済み・完全解決。DB実測で、旧3引数版は削除され4引数版のみ存在し、`has_function_privilege('anon', ...)` / `('authenticated', ...)` はともに `false`(service_roleのみ実行可)。以前STATUS.mdで「致命的ブロッカー」としていた `grant_annual_subscription_credits` 未認証実行問題はこれで解消。
- **user_subscriptions・annual_credit_grant_logの権限REVOKE(PR #75)**: **2026-07-15、本番適用完了。** マージ後、本番Supabaseへマイグレーションを適用し、`has_table_privilege` 実測で両テーブルとも `anon_dml=false`, `authenticated_dml=false`, `service_role_dml=true` を確認済み。RLSのdefault-denyに加え、テーブルレベル権限も明示的にservice_role限定になった。Stripe webhook・年額cron・`grant_annual_subscription_credits` RPCはすべてservice_role経由のため影響なし。
- **flowvid_video_history（旧テーブル）の権限REVOKE(PR #81)**: **2026-07-15、本番適用完了。** `20260715_revoke_legacy_video_history_access.sql` を本番Supabaseへ適用し、DB実測でRLS有効・ポリシー0件、`anon` / `authenticated` のSELECT・INSERT・UPDATE・DELETEがすべてfalse、`service_role`のみすべてtrueを確認済み。テーブルと既存行は削除・更新していない。
- **reference-imagesストレージバケットの制限**: 適用済み。DB実測(`storage.buckets`)で `file_size_limit=52428800`(50MB)、`allowed_mime_types=[image/jpeg, image/png, image/webp, video/mp4, video/webm, video/quicktime]` を確認。手動でのダッシュボード設定と申告どおり。
- **参照画像アップロードの認証必須化(PR #78)**: 本番mainにマージ済み(`664bdf2`)。**この修正が入るまで、`generate-prod.html`のアップロード処理は`Authorization`ヘッダーを送っておらず、`api/upload-reference-image.js`側は元々Bearerトークン必須(401)だったため、参照画像アップロード機能自体が常に失敗する状態だった。** 現在はPreview環境でログイン済みユーザーによる実アップロード成功を実機確認済み。

### 残っている項目

- `flowvid_video_history` の権限REVOKEは本番適用・実測確認まで完了。追加対応なし。

## 2026-07-16 追加分: 完了・本番適用済み

- **NSFW・違法コンテンツの生成前チェック導入(旧・最優先ブロッカー)**: **本番適用・実機確認済み。** PR #82にて、OpenAI Moderation API(`omni-moderation-latest`)による生成前チェックを `api/_lib/seedance-start.js` 内、Supabase JWT認証成功後・残高確認/タスク作成/クレジット消費/OpenRouter呼び出し前に実装。検査失敗時(API障害等)は安全側に倒して生成を停止する方式(A案)を採用。
  - 初回レビューで「認証前にモデレーションが呼ばれ、未認証ユーザーがOpenAI APIを叩けてしまう」問題が発見され、認証後への移動で修正済み。
  - Vercel Production・Preview両方に `OPENAI_API_KEY` を設定し、本番マージ・デプロイ済み。
  - 本番実機テスト実施。OpenAIアカウントのクレジット残高$0が原因で一時的に全生成が停止する事象が発生したが、ユーザーが$5のクレジットを追加し解決、正常生成(ウォーターマークも含む)を実機確認済み。
  - PR #83にて、検査失敗時に誤って表示されていた「返金確認が必要」の文言を、クレジット未消費である旨を明記した正しいエラーメッセージへ修正。OpenAIエラーの詳細(ステータスコード等、機密情報は含まない)をログへ記録する改善も本番反映済み。
  - **防げるもの**: 性的表現、暴力、ヘイト、自傷、一部の違法行為の指示。
  - **防げないもの(現在の最優先課題)**: 実在人物・有名人の無断利用、児童性的虐待素材(CSAM)の専用検知、著作権侵害。これらはOpenAI Moderation APIのカバー範囲外であり、別途対策が必要。
- **特定商取引法の表記不備の修正**: **PR #84で本番反映済み。** 消費者庁ガイドライン(通信販売広告Q&A)に基づく「開示請求方式」に変更し、所在地・電話番号・運営統括責任者は請求時に開示、開示請求は `help.html` のお問い合わせフォーム経由(実際の転送先メールアドレスはサイト上に非表示)。
- **本番Stripeキー(live mode)の確認**: **確認完了。** ユーザー本人がVercelダッシュボードで直接確認し、Production環境の `STRIPE_SECRET_KEY` は `sk_live_`、`STRIPE_PUBLISHABLE_KEY` は `pk_live_` で始まっており、live mode(本番課金モード)で稼働中であることを確認済み。
- **Stripe Webhook署名シークレット(`STRIPE_WEBHOOK_SECRET`)のProduction未設定を発見・修正**: 上記のlive mode確認作業中に、`STRIPE_WEBHOOK_SECRET` がVercelのPreview環境にのみ設定され、**Production環境には未設定**であることが判明。
  - `api/stripe-webhook.js` の仕様上、未設定の場合はHTTP 500で即座に処理を停止する安全側の設計のため、無効なWebhookが素通りする心配はなかったが、**本番の決済・サブスク更新イベントが一切処理されない状態**だった。
  - Stripeダッシュボードで本番Webhookエンドポイント(`engaging-voyage`、送信先 `https://flowvid-studio.vercel.app/api/stripe-webhook`)が正しく存在することを確認。配信履歴は0件であり、発見時点で実際の顧客への実害は発生していなかったと判断(一般公開前のため)。
  - ユーザー本人がVercelダッシュボード(デスクトップ表示モードで複数環境選択の不具合を回避)で、Production環境のみに正しい署名シークレットを設定し解決済み。Preview環境の既存のテスト用値には変更なし。
- **Railway watermark-serverの稼働確認**: **2026-07-16、確認完了。** 本番実機テストで無料動画にウォーターマークが付与され、Vercelの `api/seedance-status.js` からRailway上の本番サービスへ接続し、ffmpeg処理・Supabase Storage保存まで成功していることを確認。Railwayには本番稼働中の `gallant-balance` プロジェクトのみが存在する。
  - 使われていない別プロジェクト `joyful-enthusiasm` はビルド失敗状態だった。当初サービスのみ削除したところGitHub連携により自動再作成されたため、2026-07-16、ユーザー本人がプロジェクトごと完全に削除し解決済み。今後この件の失敗通知は発生しない。
- **参照画像生成モードの一時停止**: **PR #85で本番反映済み。** 2026-07-16、実在人物への無断なりすまし対策・CSAM専用検知が未実装であることを踏まえ、安全のため参照画像を使った生成モードを一時停止。テキストのみの生成は通常通り稼働。上記2つの検知機能が実装され本番稼働し次第、再開する。

## 2026-07-19 追加分: 完了・本番適用済み

- **動画編集のトリミング・複数クリップ結合UI完成・本番反映(PR #94)**: `generate-prod.html`の動画編集タブをVLLO風タイムラインUIへ更新し、過去動画から最大6クリップを追加、同じ動画の複数回追加、クリップ単位の並べ替え・削除、各クリップの開始/終了トリミング、選択範囲再生、全クリップ通し再生、再生ヘッド連動を実装。iPhone Safari実機で操作確認済み。本番mainへマージ済み(commit `b5f1817b1761c03afb19dfe498f2a4a12acdb2d7`)、Vercel Productionは`READY`。
- **動画編集内容のリロード復元(PR #94)**: `flowvid-video-edit-vllo.js`で編集途中のクリップ情報を`localStorage`へ保存し、リロード後に過去動画一覧の読込完了後、安全確認を行って復元する仕組みを実装。クリップ数、同一動画の複数追加、並び順、各トリム範囲、選択中クリップを復元する。現在の過去動画一覧に存在しない動画は復元しない。実機で復元動作を確認済み。
- **動画編集の既存仕様を維持**: API送信形式`{clientRequestId, transition:'cut', clips:[{videoId,start,end}]}`、最大6クリップ、1クリップ最大30秒、合計最大180秒、基本10credits/条件により15credits、冪等再送、ポーリング、返金・復旧処理は変更していない。
- **今回の対象外**: 字幕・テロップ、BGM、音量調整・ミックス、トランジション、フィルター、速度変更は未実装で、今後の別工程。字幕・BGM関連の既存骨組みには触れていない。
- **未実施の最終確認**: 実際の「編集する」ボタンによる有料の完成動画生成テストはまだ行っていない。新規動画生成なし、OpenRouter実API呼び出しなし、credits消費なし、本番DB・Supabase Storage・Vercel環境変数の変更なし。

## 2026-07-18 追加分: 完了・本番適用済み

- **年齢確認機能の実装・本番反映(PR #86)**: `login.html`に生年月日入力欄を追加、18歳未満の登録をクライアント側でブロック。SupabaseのBefore User Created Hook(`hook_enforce_minimum_signup_age`)により、サーバー側でも18歳未満の登録を拒否。タイムゾーンはAsia/Tokyoに固定。実機テストで動作確認済み、本番稼働中。既存6ユーザーへの遡及適用は行っていない。
- **メール確認の多重防御の実装・本番反映(PR #87)**: `auth-guard.js`(クライアント側)、`api/_lib/confirmed-auth.js`(サーバー側)を新規作成。`login.html`、`profile.html`に確認済みユーザーのみアクセスできるガードを追加。`api/_lib/seedance-start.js`、`api/upload-reference-image.js`に`requireConfirmedAuth()`を導入。`onAuthStateChange`のデッドロック問題を修正済み。
- **CSAM専用検知(PhotoDNA)への申請 → 却下**: Microsoft PhotoDNA Cloud Serviceへ申請したが、「現時点では資格要件を満たしていない」との理由で却下された。法人化後に再申請予定。それまで保留。Thorn Saferは個別契約・審査不透明のため未着手。
- **実在人物なりすまし検知の設計案完成、AWSアカウント作成待ちで保留中**: プロンプトでの人物名・なりすまし表現検査、Amazon RekognitionのRecognizeCelebritiesによる著名人一致検知(一般人の顔は通過)の設計案は完成済み。AWSアカウント作成(サインアップ確認メール未達で中断)がボトルネック、法人化まで保留と判断。
- **参照画像モードは引き続き停止中(PR #85のまま)**: 実在人物なりすまし検知・CSAM専用検知が揃うまで再開しない方針を継続。
- **Railway watermark-server /editエンドポイントの安全化(PR #88、マージ・デプロイ済み)**: `/watermark`との共有同時実行ガードへ接続(`MAX_CONCURRENT_EDIT_JOBS=1`で`/watermark`用の枠を確保)。リクエスト全体で単一のタイムアウト(300秒)。ダウンロードサイズ・クリップ尺(30秒/クリップ、180秒合計)の上限。SSRF対策(reference-imagesバケット配下のみ許可、リダイレクト無効化)、エラーメッセージの許可リスト化。
- **動画編集Vercel API実装(PR #89、マージ・デプロイ・マイグレーション適用済み)**: `video_edit_tasks`テーブル、`reserve_video_edit_task`/`refund_video_edit_task` RPC新規作成。`requireConfirmedAuth()`による認証、videoIdベースの所有権確認。料金体系:基本10credits(1〜3クリップ・合計30秒以内)、15credits(4〜6クリップまたは30秒超)。taskIdを使った決定的なStorageパス(`edited/<userId>/<taskId>.mp4`)により、Vercel側のタイムアウト・切断時も後から処理結果を復旧できる仕組み(`video-edit-reconcile.js`、5分おきのcron)。Storage確認結果をexists/missing/unknownの3状態に分け、一時的な確認失敗では返金しない設計。テスト用に`hinaran53@gmail.com`の`subscription_expires_at`を一時的に更新済み(実際のStripe課金とは連動していない)。
- **動画編集の最小UI実装(PR #90、マージ・デプロイ済み)**: `generate-prod.html`の「動画編集」タブを実画面に置き換え。過去動画一覧(`/api/generated-videos`流用)から最大6本選択。開始・終了秒の数値入力によるトリム指定(※使いにくいとのフィードバックあり、次回スライダー式UIへ改善予定)。冪等再送処理、ポーリング、エラーハンドリング実装済み。

### 次回やるべきこと(優先順位順)

1. 動画編集のトリミングUI改善:数値入力→スライダー式(VLLOやCapCut等を参考にした直感的な操作性)への変更。
2. AWSアカウント作成(サインアップ確認メール未達の解決)→実在人物なりすまし検知(著名人認識+プロンプト検査)の実装。
3. 法人化後、PhotoDNA再申請または他のCSAM検知手段の検討。
4. 上記2・3が完了次第、参照画像モードの再開を検討。
5. ~~新規フリーユーザー100人への100クレジット付与施策の実装状況確認(まだ着手していない)~~ **2026-07-20〜21、`private.signup_credit_campaigns`マイグレーションの実装・本番適用、`api/ensure-user-credits.js`の旧ロジック廃止(PR #103)により対応済み。** 現在`max_grants=100`、`credits_per_user=100`で本番稼働中。
6. 絵コンテ機能の残存コード(`?mode=storyboard`で開ける)の削除検討(優先度低)。
7. 動画編集の追加機能(字幕+5credits、BGM+5credits、上限25credits)は将来段階として保留中。
8. サイト内の見出し(h1)に残っている紫系グラデーションを、Pina Studioの配色(白または金の単色)へ変更。
9. favicon・OGPタグの新規設定(素材は`assets/brand/`に準備済み。HTML側の`<link rel="icon">`・OGPメタタグの設定は未着手)。
10. 本文・`<title>`タグ等に残る「FlowVid Studio」表記の洗い出しと置換(今回はヘッダーロゴの画像・alt属性のみ対応、テキスト表記は未対応)。
11. 実際の動画編集有料テストの実施・履歴反映確認(継続中の残タスク)。
12. Thorn Safer Match / Hive CSAM Detection APIへの申請検討(ドメイン`pinastudio.jp`のメールアドレス取得後)。

---

## 前提: このサイトは何か

静的HTML(ルート直下の `*.html`) + Vercel Serverless Functions (`api/`) 構成。Next.jsは過去に導入されたが削除済み(コミット `614eacc`)。動画生成はOpenRouter経由でSeedanceモデルを呼び出す。fal.ai経由の旧生成経路は廃止済み(コミット `930ddba`)。決済はStripe。透かし(watermark)処理はRailway上の別サービス `watermark-server/`(Node/Express/ffmpeg)が担う。

Supabase本番プロジェクト(`jflpjsdjmlkmkqfahxwy`, ap-northeast-1, ACTIVE_HEALTHY)を実際に確認した。**実データ規模: ユーザー1人、`generation_tasks` 47件、`credit_transactions` 38件。実質まだ稼働(本番運用)していない、開発・検証段階のデータ量。**

---

## サイトとして運営するために必要なもの(全項目)

### 動画生成コア機能
- **生成フロー本体(OpenRouter経由)**: 完了。`api/seedance-start-priced.js` → `api/_lib/seedance-start.js` → `api/seedance-status.js`(ポーリング・完了判定・課金確定・返金・watermark連携の中心ファイル)という流れで実装済み。7月の複数回のリグレッション(fal.ai廃止時)を経て、現在は安定化のためのルール(CLAUDE.md恒久ルール)が敷かれている。
- **料金計算ロジック**: 完了。`api/_lib/video-pricing.js` に実装され、`tests/video-pricing-regression.test.js` で回帰テストあり(ただし `npm test` 等には未接続、実行方法確認できません)。
- **重複生成・二重課金防止**: 完了。DB側で `generation_cooldown`, `single_active_generation_guard` のマイグレーションにより保護。OpenRouter用のatomic refund機構も導入済み(`allow_openrouter_atomic_refund`, `fix_refund_task_status_field_typo`)。
- **タイムアウト生成の自動返金(cron)**: 完了。`api/openrouter-reconcile.js` が15分ごとに動作(`vercel.json` のcron設定で確認)、2時間超放置タスクを返金。
- **透かし(watermark)処理とRailway連携**: **本番稼働・実機確認済み。** `api/seedance-status.js` が `WATERMARK_SERVER_URL` と `WATERMARK_SECRET` を使ってRailway上の `watermark-server` の `/watermark` を呼び出す。2026-07-16の本番実機テストで、無料動画へのウォーターマーク付与、ffmpeg処理、Supabase Storage保存、加工済み動画URLの返却まで成功を確認。`api/video-edit.js` の `/edit` 接続は別機能であり、現在は未接続・近日対応扱い。

### 決済・課金
- **Stripe決済(単発・サブスク)**: 完了。`stripe-checkout.js` / `stripe-webhook.js` / `stripe-portal.js` / `stripe-config.js` が揃い、Webhookのクレジット付与にはDBレベルの一意制約(`add_stripe_reason_unique_constraint` マイグレーション)による冪等性保護あり。埋め込みCheckout、モバイル決済のリグレッション修正も履歴上確認できる、かなり成熟した実装。
- **年額サブスクの自動クレジット付与(cron)**: 完了。`api/cron-annual-credit-grant.js` が毎日00:15 UTCに実行。日付計算バグは一度発生し `20260705_fix_annual_credit_grant_dates.sql` で修正済み。
- **年額サブスク付与対象statusの不整合**: **要確認・未修正**。cronコードは `active` と `trialing` を付与候補として扱う一方、DB関数 `grant_annual_subscription_credits` は `active` と `past_due` だけを許可し、`trialing` を `invalid` として拒否する。逆に関数単体は `past_due` を許可するが、cronは対象外にしている。意図した仕様を確認し、cronとDB関数の許可statusを一致させる必要がある。今回は記録のみで修正していない。
- **本番Stripeキー(live mode)への切り替え**: **2026-07-16、確認完了。** ユーザー本人がVercelダッシュボードで直接確認し、Production環境の `STRIPE_SECRET_KEY`/`STRIPE_PUBLISHABLE_KEY` がともにlive mode用のプレフィックスで稼働中であることを確認済み。
- **Stripe Webhook署名シークレット(`STRIPE_WEBHOOK_SECRET`)**: **2026-07-16、発見・修正完了。** 確認作業中にProduction環境のみ未設定であることが判明(Preview環境には既存)。未設定時は `api/stripe-webhook.js` がHTTP 500で即座に処理を停止する安全側の設計だった。Stripe側の配信履歴は0件で、発見時点で実害は確認されなかった。ユーザー本人がProduction環境にのみ正しい値を設定し解決済み。
- **返金・チャージバック対応フロー**: 自動返金(生成失敗時)は実装済みだが、**手動チャージバック対応の運用手順・問い合わせ窓口対応フローは未着手**(help.html等の問い合わせ導線はあるが、運用マニュアルは見当たらない)。

### ユーザー認証
- **ログイン・ログアウト・パスワードリカバリ**: 完了。`login.html`, `logout.html`, `recover.html`, `auth-config.js` あり。
- **新規登録(signup)フロー**: **一部対応・要確認**。専用の `signup.html` は見つからず、`login.html` に統合されている可能性が高いが、内容を行単位で確認していないため断定できません。次に確認すべき箇所。
- **管理者ログイン**: 完了。`admin-login.html` が別途存在。
- **年齢確認の技術的な強制**: **未着手の可能性が高い、要確認**。`terms.html` はPR #124により18歳以上限定へ統一され、13〜17歳・保護者同意による利用の記載は削除済み(2026-07-28 追加分を参照)。ただし、サインアップ時に年齢条件を技術的にチェックしているコードは見つかっていません。規約に書いてあるだけで実効性がない状態の可能性がある。

### コンテンツポリシー・年齢確認・モデレーション
- **アダルトコンテンツ禁止ポリシー**: `content-policy.html` に明記あり(フィクション含むCSAM完全禁止、成人向けコンテンツも一律禁止)。**注記: 「Black Studio」という名称はダーク系UIテーマの意味であり、アダルト向けサービスではない。** ポリシー文面は完成している。
- **NSFW・違法コンテンツの技術的検知・フィルタリング**: **2026-07-16、本番適用・実機確認済み。** OpenAI Moderation API(`omni-moderation-latest`)による生成前チェックを `api/_lib/seedance-start.js` のSupabase JWT認証成功後・残高確認/タスク作成/クレジット消費/OpenRouter呼び出し前に実装(PR #82)、検査失敗時のエラーメッセージ・ログ改善(PR #83)も本番反映済み。性的表現・暴力・ヘイト・自傷・一部の違法行為の指示は検知可能。
- **実在人物・CSAM専用検知**: **現在の最優先の未解決課題。** 実在人物・有名人の無断利用、本人同意、画像内の児童判定、CSAM専用検知はOpenAI Moderation APIのカバー範囲外。専用対策が本番稼働するまで、PR #85により参照画像生成モードを本番で一時停止済み。テキストのみの生成は継続稼働中。

### 法務・コンプライアンス
- **特定商取引法に基づく表記(legal.html)**: **PR #84で開示請求方式（消費者庁ガイドラインに基づく）を本番反映済み。** 所在地・電話番号・運営統括責任者は請求時に開示、開示請求は `help.html` のお問い合わせフォーム経由。
- **利用規約(terms.html)**: 完了(内容は存在)。年齢制限条項あり。
- **プライバシーポリシー(privacy.html)**: ページは存在するが、個人情報保護法(APP)やGDPR相当の要件を満たしているかは行単位で確認しておらず、**確認できません**。
- **コンテンツポリシー(content-policy.html)**: 完了(文面としては存在)。

### インフラ・運用
- **Vercelデプロイ設定**: 完了。`vercel.json` にビルド・ルーティング・cronが正しく設定されている。
- **Supabase DB・RLS**: **一部対応**。実データで確認した結果、RLSは全テーブルで有効。ただし以下のセキュリティ指摘がSupabase Advisorから出ている(実測、2026-07-15時点):
  - ~~`annual_credit_grant_log`, `flowvid_video_history`, `user_subscriptions` の3テーブルはRLSが有効だがポリシーが1つも無い~~ **3テーブルすべて2026-07-15にテーブルレベル権限をservice_role限定へ修正し、本番DBで実測確認済み**。`annual_credit_grant_log`, `user_subscriptions` はPR #75、`flowvid_video_history` はPR #81で対応。`flowvid_video_history` はRLS有効・ポリシー0件のdefault-denyに加え、anon/authenticatedのCRUD権限もすべてfalse。
  - `generated_videos` テーブルに `USING (true) / WITH CHECK (true)` の全許可ポリシーがあり、これはservice_role用の想定だが、意図通りかの再確認が必要。
  - ~~`grant_annual_subscription_credits`, `handle_new_user`, `is_admin`, `set_generation_task_finished_at` の4つの `SECURITY DEFINER` 関数が、未ログインユーザー(anon)からも直接RPC経由で呼び出し可能な状態。~~ **`grant_annual_subscription_credits` は2026-07-15、PR #72の本番適用により解決済み**(DB実測でanon/authenticated実行不可を確認)。残る `handle_new_user`, `is_admin`, `set_generation_task_finished_at` は引数なしのトリガー/チェック用関数で、直接RPC実行しても実害のある副作用が起きない設計であることをコードレビューで確認済み(詳細は本ファイル冒頭の調査ログ外、セッション内のやり取りを参照)。優先度は低い。
  - 漏洩パスワード保護(HaveIBeenPwned連携)が無効。
  - **これらはすべて「一次調査で見つかった実際のSupabase Advisor指摘」であり、放置すると認可バイパスや不正クレジット付与に繋がりうる。運営開始前に必ず精査すべき。**
  - また、リポジトリの `supabase/migrations/` には11ファイルあるのに対し、Supabase側が「適用済み」として認識しているマイグレーションは5件のみ(`20260711`〜`20260714` のもの)。それより前の `20260624`(初期スキーマ)等はSupabase側の管理下に記録されておらず、`supabase/setup-*.sql` 経由で手動適用された可能性が高い。**つまりこのDBのスキーマ管理は「CLI/マイグレーション管理」と「手動SQL適用」の2系統が混在しており、今後のスキーマ変更時に何が本当に当たっているか把握しづらい状態。**
- **Railway(watermark-server)**: **2026-07-16、稼働確認完了。** 本番実機テストでウォーターマーク付き動画の生成に成功し、現在Railwayには本番稼働中の `gallant-balance` プロジェクトのみが存在する。不要な `joyful-enthusiasm` プロジェクトはプロジェクトごと完全削除済みで、今後この件の失敗通知は発生しない。
- **`.env.example` の陳腐化**: **要対応**。README自身が「実態との差分は別途確認が必要」と明記する通り、`.env.example` には現行実装で使われていない旧変数(`SEEDANCE_PROVIDER=mock`, 直接Volcengine接続用の変数等)が並び、実際に使われている `OPENROUTER_API_KEY`, `WATERMARK_SERVER_URL`, `WATERMARK_SECRET`, `CRON_SECRET` 等が載っていない。新しい開発者・AIが環境変数を把握する助けになっておらず、実質使い物にならない状態。
- **エラー監視・ログ収集(Sentry等)**: **未着手**。専用の監視ツール導入は見当たらない。Vercel/Supabase標準ログのみに依存している状態と推測される(確認できません、要ユーザー確認)。
- **CI(継続的インテグレーション)**: **実質未着手**。`.github/workflows/preview-ops-audit.yml` が唯一のワークフローだが、これは特定の過去PR(#37)・特定ブランチにピン留めされた一回限りの監査スクリプトで、今後のPRには発火しない。**通常のlint/test/build確認を行うCIは存在しない。**
- **レート制限**: `api/_lib/seedance-start.js` にそれらしき言及が1箇所あるのみで、専用のレート制限ミドルウェアは見当たらない。悪意あるユーザーによる過剰リクエスト・コスト増大への防御が薄い可能性がある。**確認できません(実装の中身までは未確認)。次に確認すべき箇所。**

---

## 今すぐ運営を始めるにあたって、致命的に足りないもの・ブロックしているもの(優先順位順)

1. **実在人物への無断なりすまし対策・CSAM専用検知の実装が未完了(現在の最優先課題)。** OpenAI Moderation APIでは実在人物判定、本人同意、画像内の児童判定、CSAM専用検知を代替できない。安全対策としてPR #85を2026-07-16に本番反映し、参照画像生成モードは一時停止済み。テキストのみの生成は通常稼働。専用検知を実装し本番確認できるまで参照画像モードを再開しない。
2. ~~NSFW・違法コンテンツの自動検知の有無が未確認~~ **2026-07-16、OpenAI Moderation APIによる生成前チェックの本番適用・実機確認により解決済み(PR #82, #83)。**
3. ~~未認証で叩けるSECURITY DEFINER関数(特に `grant_annual_subscription_credits`)~~ **2026-07-15、PR #72の本番適用により解決済み**。
4. ~~特定商取引法の表記が不十分(住所・電話番号・代表者個人名の欠落)~~ **PR #84で開示請求方式を本番反映済み。**
5. ~~RLSポリシーが1つも無いテーブルが3つ存在(`annual_credit_grant_log`, `flowvid_video_history`, `user_subscriptions`)~~ **2026-07-15、3テーブルすべてテーブルレベル権限をservice_role限定へ修正し、本番DBで実測確認済み。解決済み。**
6. ~~Railway watermark-serverの実際の稼働状況が未確認~~ **2026-07-16、本番実機テストとRailway確認により解決済み。`gallant-balance` が本番稼働中。**
7. ~~本番Stripeキーがlive modeになっているか未確認~~ **2026-07-16、確認完了。** あわせて `STRIPE_WEBHOOK_SECRET` のProduction未設定も同日発見・修正済み。
8. **年齢確認が規約の文言だけで技術的な強制がない可能性**。未成年利用の法的リスク。未確認のまま。
9. **サインアップフローの詳細が未確認**(メール確認は必須になっているか、等)。なりすまし・大量アカウント作成のリスクに関わる。
10. **CIが実質存在しない**。今後の変更で正常系を壊すリスクが継続する。少なくともbuild確認だけでも自動化すべき。
11. **`.env.example` が実態と乖離**していて、今後別の担当者・AIが環境構築するときに間違った変数を設定するリスクがある。
12. **Supabase StorageのCORS設定確認など、その他の運用チェック項目**(2026-07-16時点で未着手)。

---

## もう完成していて、今後一切触らなくていいもの

- OpenRouter経由の動画生成コアフロー(`api/_lib/seedance-start.js`, `api/seedance-start-priced.js`)。fal.ai廃止後、複数回のリグレッションを経て安定化済み。CLAUDE.mdの恒久ルールにより、今後は「明示的な指示がない限り触らない」対象として明確に保護されている。
- Stripe決済まわり(checkout / webhook / portal / config)。冪等性対応済みで、履歴上も十分にハードニングされている。
- 生成タスクの重複防止・cooldown・atomic refund機構(DB migration群)。
- 年額サブスクの自動クレジット付与cron(日付バグ修正済み)。
- 料金計算ロジック(`video-pricing.js`)とその回帰テスト。

---

## 過去に作ったが今は使われていない、もう見なくていいもの

- 旧Next.js App Router一式(コミット `614eacc` で削除済み。現在は完全に静的HTML + Vercel Functions構成)。
- fal.ai経由の旧動画生成経路(コミット `930ddba` で廃止済み。関連するreturn/webhook処理はOpenRouter経路に置き換え済み)。
- `.github/workflows/preview-ops-audit.yml`(特定の過去PR #37・過去ブランチにピン留めされた一回限りの監査で、今後発火しない。実質死んでいるが削除するかは今回判断していません)。
- `supabase/setup-*.sql` 系ファイル(現行の `supabase/migrations/` と役割が重複・混在している可能性が高いが、実際に今のスキーマにどこまで寄与しているかは未確認のため、断定はできません。次に確認すべき箇所として残す)。

---

## 別件: CLAUDE.md/AGENTS.mdが自動で読み込まれない件について

調査の結果:
- `CLAUDE.md` はリポジトリルート(`/home/user/seedance-black-studio/CLAUDE.md`)に存在し、これはClaude Codeが自動読み込みする正しい配置場所。サブディレクトリに競合する `CLAUDE.md` も存在しない。
- `AGENTS.md` もルートに存在するが、これは「CLAUDE.mdの内容をCodex向けに書き写したもの」と明記された別ツール向けファイルであり、Claude Codeの自動読み込みとは無関係。ただし内容が手動同期のため既に一部ドリフトしている(AGENTS.mdには `api/seedance-status.js` が中心ファイルであることやRailway連携の詳細など、CLAUDE.mdより踏み込んだ記述がある)。

配置自体に問題は見当たらず、**「毎回手動でファイルを読めと指示しないと読まれない」という現象の直接的な原因はリポジトリ側の設定不備としては確認できませんでした**。これがセッションごとに実際に発生しているなら、原因はリポジトリ構成ではなく、セッションを開始しているクライアント側(Claude Code CLI/Webのどちらを使っているか、起動時のオプション)にある可能性が高いです。この点はリポジトリ調査だけでは切り分けができないため、次にこの現象が起きたときに「どのクライアント・どの起動方法だったか」を教えていただければ、より具体的に切り分けられます。

---

## 2026-07-25 追加分: 完了・本番適用済み

- **画像由来violenceの安全な二次判定への対応(PR #114)**: 参照画像経由でviolenceのみ検出された場合に限り、該当画像を二次判定(架空アクション判定)へ渡す仕組みを追加。従来は画像由来のviolenceは二次判定を経ずに一律拒否していた。`violence/graphic`は引き続き即座に拒否。判定対象画像の確認用URLを取得できない場合や二次判定の障害・矛盾時は503で安全側停止する。回帰テスト`tests/image-violence-secondary-review.test.js`を新規追加。マージコミット`38e6427`(squash merge)。クレジット計算・DB・認証・OpenRouter送信処理への影響なし。
- **脇役・背景キャラクターの年齢判定ルール明確化**: 主人公が成人と明記されていても、敵兵士・警備員・通行人等の脇役の年齢が明記されていないだけでシーン全体が`adult_or_nonhuman_only:false`と判定され拒否される問題に対応。`api/_lib/fictional-action-classifier.js`のプロンプトへ、年齢未記載・覆面・ヘルメット姿等のみを理由に未成年扱いしないルールを追加。ただし明確な未成年指標(具体的な年齢・少年兵等)がある場合は従来どおり拒否。実在人物保護・性的暴力・重度暴力の基準は変更していない。対応する回帰テスト7件を追加。commit`0b6fb51`。
- **画像アップロード完了待ちの実装(`generate-prod.html`)**: 参照画像アップロード中に「作成する」ボタンを押せてしまい、アップロード中だった画像が生成に含まれない不具合へ対応。`uploadInProgress`/`uploadCompleted`/`uploadTotal`でアップロード状態を管理し、アップロード中はボタンを無効化して「画像アップロード中… X/Y」(枚数は選択した実数、1〜9枚まで可変)を表示。失敗時はボタンを無効のまま失敗メッセージを表示し続け、生成できないようにする。生成開始関数`start()`の先頭にも二重送信防止チェックを追加。生成APIへのペイロード内容・モデレーション処理・クレジット計算式・モデル/解像度設定は変更していない。commit`1b66786`。

### 記録の不足を今回発見・補足

- **サブスクリプション解約機能(PR #109)のフォールバック検索**: `api/cancel-subscription.js`の`findActiveSubscriptionId()`は、`user_subscriptions`テーブルでの検索を優先しつつ、`profiles.stripe_customer_id`が判明している場合は常にStripe側のサブスクリプション一覧とも突き合わせ、DBが古い・未同期の場合でもStripe側を正とする設計になっている実装をコードで確認した(2026-07-22時点でこの詳細はSTATUS.mdに未記載だった)。

### 未解決事項(2026-07-25時点)

- **続きのシーンで最終フレームが厳密固定されていない問題**: 今回のセッションでは調査・確認していません。確認できません。次回、該当機能のコードを直接確認のうえ状況を追記する必要があります。
- **`pinastudio.jp`の反映確認**: 本ファイル2026-07-23の記載では実機確認済み(SSL警告なし・トップページ正常表示)となっているが、今回のセッションでは最新の反映状況を再確認していません。
- **作業ブランチ`codex/image-violence-secondary-review`の削除待ち**: PR #114マージ後、`git push origin --delete codex/image-violence-secondary-review`を試みたがプロキシ経由でHTTP 403エラーとなり削除できず、GitHub MCPツールにもブランチ削除専用の機能がなかったため未削除のまま。手動削除、または削除方法の確認が必要。

### 参照画像モードの現状再確認(2026-07-25)

2026-07-25、参照画像モードの現状を再確認した。一時停止処理(PR #85、`api/seedance-start-priced.js`)は現在も有効で、一般利用者は引き続き503でブロックされる。実在人物なりすまし対策(Amazon Rekognition等)・CSAM専用検知(PhotoDNA、Thorn Safer等)は、コード上確認した結果、依然として未実装。2026-07-23〜25に本番DBで確認された`reference_to_video`モードの完了タスクは、すべて`TEST_BYPASS_USER_ID`(PR #99)による運営者本人のテストアカウント(`hinaran53@gmail.com`、`user_id: 0e9708d6-3c74-41e0-9cc8-944a6f6c939b`)経由のものであり、一般利用者向けの再開ではない。上記2つの検知機能が実装され本番稼働するまで、この状態を維持する。

## 2026年8月7日 作業ログ

### 完了した項目
- 新規登録へのCAPTCHA(Cloudflare Turnstile)実装。site key未設定の間は既存フローと同一動作。
- pricing.htmlに利用規約・返金ポリシーへのリンクを追加。
- 独自SMTP設定(Resend)完了。ドメイン認証(DKIM/SPF/DMARC)済み、実際のメール到達を確認済み。
- Supabase Site URL / Redirect URLsをpinastudio.jp(www統一)に更新。
- 自動ログイン退行の修正:emailRedirectToをwww.pinastudio.jp固定に変更。
- 確認メールの着地をSupabase標準リダイレクトから独自ページ(confirm-signup.html)方式に変更。ボタン押下でトークン検証しマイページへ遷移する設計。
- メールテンプレートのスペルミス(confirm-singup.html → confirm-signup.html)を修正。
- 新規登録→確認メール→マイページ到達までの一連の動作を実機で確認済み(hinaran53+brandnew001@gmail.com)。

### 判明した重要な注意点
- 同一メールアドレスで未確認のまま複数回登録すると、Supabaseは最初に生成した確認メール(古いテンプレート内容のまま)を再送する。テンプレート変更後の動作確認は、必ず未使用の新しいメールアドレスで行うこと。

### 未対応・残タスク
- ブランチfeat/signup-captcha-and-policy-links-20260804のmainへの最終マージ未実施。
- 非公開バケット化+実削除(reference-imagesバケットの公開設定、履歴削除の実体化)は未着手。
- 外部プロバイダ(OpenRouter)に残る生成済み動画の削除手段は依然として存在しない。規約・プライバシーポリシーへの開示が必要。
- reference-images内、過去に生成済みの動画・参照画像は引き続き公開URLでアクセス可能な状態。
- CAPTCHAのsite key(Cloudflare Turnstile)は未設定のまま(空文字)。

※confirm-signup.html、独自SMTP設定、Supabase Site URL変更は、feat/signup-captcha-and-policy-links-20260804ブランチには反映されていない。mainへのマージ前に、mainの最新状態(confirm-signup.html含む)とこのブランチの差分を確認する必要がある。

## 2026年8月10日 作業ログ

### 完了した項目
- 削除ボタンの実体化(api/delete-generated-video.js新規追加)。DB行・Storageファイルを実際に削除する処理に変更。削除件数を検証し、0件の場合はエラー扱いにする修正も追加。本番でDBレコード数の減少を確認済み。
- Stripe決済画面の請求元表示名を「CHANO」から「pina studio」に統一。
- 参照画像アップロードを署名付きURL方式に刷新(api/reference-image-upload-url.js, api/reference-image-confirm-upload.js新規追加)。Vercelのリクエストボディ上限(約4.5MB)を経由しない設計に変更。上限を10MB→20MBに引き上げ。reference-image-quarantineバケットのfile_size_limitも20MBへ変更済み(適用済み)。本番で24MP画像のアップロード→生成→再生まで確認済み。

### 未対応・残タスク
- CAPTCHA(Cloudflare Turnstile)のsite keyは引き続き未設定(空文字)。
- 非公開バケット化(reference-imagesの公開設定)は見送り。既存の公開URL方式のまま運用継続の判断。
- 参照画像アップロード機能は引き続きTEST_BYPASS_USER_ID限定で、一般ユーザーには503のまま無効化されている。一般公開する場合は解放が必要。
- 隔離バケット(reference-image-quarantine)の孤立オブジェクト自動クリーンアップは未実装。
- 絵コンテ機能(sbAnalyzeBtn)の画像アップロードは旧方式(base64直送)のまま。今回の直接アップロード方式への移行対象外。

## 完了: 過去動画・全履歴の件数案内表示(2026-08-19)
- 背景: ベータテスターから「過去動画が古いものから表示されなくなっている」という指摘があり、調査の結果APIの取得上限が最大50件であることが判明。上限の存在をユーザーに知らせる表示がなかったため対応。
- 対応: 生成画面「過去動画」欄・マイページ「全履歴」欄に、以下の件数案内を追加。
  - 50件未満: 「現在○件を表示中(最大50件)」
  - 50件ちょうど: 「最新50件を表示中です。これより古い動画がある場合、この一覧には表示されません。」
  - 実際に画面へ表示される件数(displayedCount)が0件の場合は案内を非表示
- API・DB・課金・認証・生成処理には変更なし(フロント3ファイルのみ: flowvid-history.js、flowvid-open-inline.js、profile.html)
- PR #173でmainへマージ、本番(pinastudio.jp)反映済み(マージコミット: 0cbd5a5)

## 完了: リファレンス/画像から動画タブの説明文追加(2026-08-19)
- 背景: 複数のベータテスターから「リファレンス」と「画像から動画」の違いがUI上でわかりにくいという指摘があった。調査の結果、内部処理(reference_urls vs first_frame_url)は明確に別だが、画面上に説明が一切なかったことが判明。
- 対応: generate-prod.htmlの各タブに説明文・ラベルを追加。
  - 「画像から動画」: 「1枚の画像を最初のフレームとして、その続きの動きを作ります」/ラベル「開始画像を選ぶ」
  - 「リファレンス」: 「最大9枚の画像から、キャラ・服・商品・背景の特徴を参考に新しい動画を作ります」+補足「参考画像と同じ構図から始まるとは限りません」/ラベル「参考画像を追加(最大9枚)」
  - 補足文言は、コード・OpenRouter仕様(input_references vs frame_images)の調査により事実確認済み
- API・DB・料金計算ロジックには変更なし(generate-prod.htmlのみ)
- PR #175でmainへマージ、本番(pinastudio.jp)反映済み(マージコミット: 2a6a7b6)

## 完了: 絵コンテタブの説明文追加(2026-08-19)
- 背景: 複数のベータテスターから「絵コンテの使い方がわからない」というフィードバックがあった。調査の結果、絵コンテタブには機能全体の説明がほぼなく、特に「2段階フロー(プロンプト作成は無料→確認して作成すると課金)」であることが伝わっていなかったことが主因と判明。
- 対応: generate-prod.htmlの絵コンテタブに以下を追加。
  - タブ先頭に3ステップの説明文(画像は1枚のみ、コマ番号を付けて左上から並べる推奨、動画生成時のみクレジット消費、等の補足付き)
  - プロンプト作成完了後、mainCardへ切り替わった直後に「まだ動画生成は始まっていません。内容を確認し、必要なら編集してから『作成する』を押してください。」の案内を追加
  - APIから返されるdetected_cuts(検出カット数)を「◯カットの絵コンテとして認識しました」として表示
- api/storyboard-prompt.js等の生成ロジック、クレジット計算、課金・認証・モデレーション処理には変更なし(generate-prod.htmlのみ)
- PR #178でmainへマージ、本番(pinastudio.jp)反映済み(マージコミット: 24d3e72)

## 完了: 新規登録フォームへのパスワード確認欄追加(2026-08-19)
- 背景: ベータテスターから「確認用にパスワード再入力があると親切」というフィードバックがあった。
- 対応: login.htmlの新規登録フォームに、パスワード確認欄(#passwordConfirmField)を追加。
  - autocomplete="new-password"を設定
  - ログインモード時は非表示・非required(生年月日欄と同じパターン)
  - モード切り替え時に値・エラー表示をクリア
  - signup送信時、パスワードと確認用が不一致ならSupabase Auth呼び出し前に「パスワードが一致しません。」とエラー表示し、送信を止める
  - 貼り付け禁止処理は追加していない(パスワードマネージャー利用者の利便性を優先)
- Supabase Auth呼び出し(signUp/signInWithPassword)、CAPTCHA処理、authMessage()には変更なし(login.htmlのみ変更)
- PR #180でmainへマージ、本番(pinastudio.jp)反映済み(マージコミット: b8671ab)

## 完了: 動画編集タブの「過去動画」欄整理(2026-08-19)
- 背景: 動画編集タブには他タブと共通の「過去動画」欄が表示されていたが、動画編集は生成方式ではないため常に空表示になっていた。既存の非表示処理(setLegacyVisibility())はDOM構造の想定が実態とズレていて機能していなかった。
- 対応: flowvid-open-inline.js・flowvid-video-edit-vllo.jsを修正。
  - 共通履歴(見出し・件数表示・履歴本体)を専用ラッパー#generationHistorySectionで囲む
  - 共有関数syncGenerationHistoryVisibility()を新設(window.flowvidSyncGenerationHistoryVisibilityとして公開)し、タブクリック時・初期復元時・履歴DOM作成直後の3タイミングすべてで呼び出す
  - 動画編集タブでは#generationHistorySectionを非表示にし、同じ位置に#veVlloHistorySection(編集済み動画)を配置
  - 他タブでは通常通り#generationHistorySectionを表示
- flowvid-history.jsの取得・絞り込み処理、api/generated-videos.js、api/video-edit-history.js、veList(編集素材選択)には変更なし
- PR #182でmainへマージ、本番(pinastudio.jp)反映済み(マージコミット: 4ad5e62)

## 完了: Seedance 2.5の1080p・WaveSpeed・参照音源対応(2026-08-21)
- Seedance 2.5の480p/720pは既存のOpenRouter経路を維持し、1080pのみWaveSpeedへ振り分ける構成を本番反映。
  - テキスト/リファレンス/絵コンテ: `bytedance/seedance-2.5/text-to-video-turbo`
  - 画像から動画: `bytedance/seedance-2.5/image-to-video-turbo`
  - WaveSpeedの`created`/`processing`は生成継続、`completed`はSupabase保存後に完了、`failed`/`cancelled`/`timeout`のみ最終失敗として扱う。
  - WaveSpeed送信前に`generation_tasks.api_provider`を`wavespeed`へ更新し、OpenRouterのreconcile対象から分離。ブラウザが閉じた場合に備え、WaveSpeed専用reconcileも追加。
- 1080pの公開記念価格を20クレジット/秒・5単位切り上げに設定(15秒300クレジット、30秒600クレジット)。480p/720pのOpenRouter料金は維持。
- Seedance 2.5・1080p・曲アップロードをPremium/Ultimate/Team/Scaleへ限定。クライアント表示だけでなく開始APIと音源アップロードAPIでも有効期限を含めて検証し、プラン照会失敗時は安全側で開始を停止。
- MP3参照音源(1曲、最大15MB)に対応。
  - 非公開Supabase Storageへ署名付きURLで直接アップロードし、生成時だけ1時間の期限付きURLをWaveSpeedの`reference_audios`へ渡す。
  - 添付解除/差し替え時の即時削除APIと、期限切れ音源を削除するCronを追加。音源を添付しただけではクレジットを消費しない旨と、動画と同じ長さに切り出したMP3を推奨する説明をUIへ追加。
- 失敗時のクレジット返金RPCをWaveSpeedでも利用可能にし、タスク行ロックと返金台帳の一意制約による冪等な1回返金を維持。完成動画のSupabase保存と既存の無料プラン透かし処理も維持。
- `WAVESPEED_API_KEY`はVercelのProduction/Previewへ設定。未設定時はSeedance 2.5の1080pだけを開始せず、720p以下には影響しない。
- 関連するUI回帰を修正。
  - 画像/音源アップロード状態は既存の小さな進捗表示へ集約し、生成ボタンは無効化中も「作成する ✦ クレジット数」を維持。
  - iPhone Safariで遅延した`seeked`イベントが履歴動画のタップ再生を停止していた処理を除去し、動画部分のタップによる再生/停止を復旧。
- 確認結果:
  - 最新`main`との統合後に`node --test tests/*.test.js`を実行し、202/202件成功。
  - JavaScript構文検査、`git diff --check`、Vercel Preview、本番配信ファイルの非課金スモーク確認が成功。
  - Previewで15秒・1080p・参照音源ありの実生成が完了し、WaveSpeed実課金は$2.835だった。
  - 未認証の生成開始/音源アップロードAPIは401、認証なしのWaveSpeed reconcile/音源削除Cronは403を確認。
- PR #184で`main`へマージし、Vercel/Railwayのデプロイ成功後に本番(pinastudio.jp)へ反映済み(マージコミット: `6a89867`)。

## 完了: 音源添付機能の同期モード追加(2026-08-21)
- 背景: Seedance 2.5の参照音源(reference_audios)機能で、音源の反映度にバラつきがあった。原因調査の結果、内部プロンプトが「歌手が歌う映像」専用の指示になっており、ダンス・アクション等リズム同期を狙う用途に対応していなかったことが判明。またWaveSpeed仕様上、参照音源は「ガイド」であり原曲の忠実な保持は保証されないことも確認。
- 対応:
  - MP3添付後に「歌唱に合わせる」(歌手向け、歌詞・メロディ・歌声を保持する指示)と「リズム・雰囲気に合わせる」(ダンス・アクション向け、ビート・強拍・展開に動き・カメラを同期させる指示)の2択を追加
  - 各選択肢にⓘ説明アイコンを追加(タップで用途の説明を表示)
  - 初期値は「歌唱に合わせる」、不正値時もこちらにフォールバック
- WaveSpeedへの送信処理本体、クレジット計算、認証・モデレーション処理には変更なし
- PR #186(2択・プロンプト分岐)、PR #187(ⓘ説明文)でmainへマージ、本番(pinastudio.jp)反映済み(最終マージコミット: 8d9ce16)
- 今後の課題: 音源のBPM・強拍を自動解析してプロンプトへ反映する改善(案B)は未着手

## 完了: 招待コード制の実装+クレジット付与条件の追加(2026-08-23)
- 背景: SNSでの一般公開に向けて、招待コード制(発行・検証・使用履歴管理)を実装。当初は登録した全員に無料クレジットが付与される仕様だったが、「招待コードを使った人だけに100クレジットを付与したい」という意図に合わせ、追加でクレジット付与条件を変更した。
- 対応1(招待コード制MVP、PR #190): private.invite_codes/invite_code_uses/invite_access_settingsテーブル、on_auth_00_invite_codeトリガー、管理画面(admin-invite-codes.html)、login.htmlへの入力欄を追加。invite_requiredはfalseのまま(必須化は別途判断)。
- 対応2(クレジット付与条件、PR #192): handle_new_user()のキャンペーン付与条件に、invite_code_usesへの存在チェックを追加。招待コードなしで登録した場合は0クレジット、招待コードありの場合のみ100クレジット付与に変更。既存の付与済み22人(招待コードなし20人含む)への遡及変更は行っていない。
- 4ケース(招待コードなし/あり/無効コード/invite_required=false時)を本番Supabaseで実機検証済み、全て想定通り。
- Supabase Auth設定、CAPTCHA、年齢確認、既存クレジット付与済みユーザーのデータには変更なし。
- PR #190(マージコミット764c7fa)、PR #192(マージコミットfa9937b)で本番反映済み。

## 確認: 一般公開前の確認メール送信設定(2026-08-23)
- 背景: SNS告知に向けて、確認メールの送信上限を確認した。標準のSupabaseメール送信機能だと1時間あたり2通という制限があり、SNS告知時のアクセス集中でボトルネックになる懸念があった。
- 確認結果: 本番Supabase(Authentication → Emails → SMTP Settings)で、既にカスタムSMTP(Resend、smtp.resend.com:465)が設定・有効化済みであることを確認した。送信元アドレスはnoreply@pinastudio.jp、Minimum interval per userは60秒。
- 結論: 標準SMTPの制限(1時間2通)は該当せず、SNS告知時の確認メール遅延リスクは低いと判断。設定変更は行っていない(既存設定の確認のみ)。

## 完了: 絵コンテからの動画プロンプト生成を汎用化(2026-08-24)
- 背景: 1枚の絵コンテ画像と任意の補足入力から生成される動画プロンプトが短く、絵コンテごとに異なる人物・動物・小道具・状態変化・結末を十分に反映できていなかった。特定の黒豹・スズメ・9コマ構成だけでなく、利用者ごとに異なる絵コンテへ対応する必要があった。
- 対応:
  - 絵コンテ画像の解析と完成プロンプト作成をClaudeの二段階処理へ変更。
  - 題材、ジャンル、画風、コマ数を固定せず、登場主体・小道具・背景・読み順・各カット・状態変化・不確実事項を構造化してから完成文を作成。
  - 検出した全コマを1コマ1区間で扱い、0秒から指定尺までの時間の空白・重複、必須見出し、最低情報量を自動検証。不備がある場合だけ修復処理を1回実行。
  - 黒豹、スズメ、おやつ袋、9コマ、アニメ調など、今回の例に固有の内容はハードコードしていない。
  - 外部通信が停止し続けないよう、Claudeへの各通信に45秒のタイムアウトを追加。通常は最大2回、構造修復時のみ最大3回呼び出す。
- 変更範囲: `api/storyboard-prompt.js`と`tests/storyboard-prompt-fidelity.test.js`のみ。絵コンテUI、通常生成、認証、課金、DB、Supabase、動画生成API、`vercel.json`は変更していない。
- 確認結果:
  - JavaScript構文検査成功。
  - 専用テスト7/7件成功。
  - 通常2回呼び出しと、構造違反時のみ3回目の修復を行うモック統合確認に成功。
  - PRの変更ファイルが2ファイルだけであること、main上の内容が検証済み内容と完全一致することを確認。
  - VercelとRailwayの本番デプロイ成功を確認。
- 未確認: Preview環境はアクセスがブロックされるため使用していない。実際の絵コンテ画像を使うClaude/OpenRouterの本番出力品質は、外部API通信を伴うため未実行。
- PR #201で`main`へSquash mergeし、本番へ反映済み(マージコミット: `493d8096`)。


## 完了: 絵コンテ生成状態・履歴分類・UI表示の修正(2026-08-24)
- 背景: 絵コンテから「作成する」を押したあと、入力初期化で生成中表示が消え、DB上のモードが`reference_to_video`のため完成動画もリファレンス履歴へ分類されていた。
- 対応:
  - 絵コンテ生成受付後も生成中カード・進捗・タスクIDを表示し、入力初期化後とリロード後も生成状態を復元。
  - `generation_tasks.settings.ui_origin = "storyboard"`を課金・外部生成前に保存し、DB上の`mode`が`reference_to_video`でもUI上は「絵コンテ」として表示。
  - 完了動画を絵コンテタブの履歴へ分類し、履歴カードへ使用モデル(Seedance 2.0 / 2.0 Fast / 2.5)を表示。
  - 失敗内容・返金状態を生成カードへ表示。生成IDがない場合は入力を消さず、二重押下も防止。
- 絵コンテの画像仕様:
  - 絵コンテ機能でアップロード・動画生成へ送信する参照画像は1枚のみ。複数画像はリファレンスタブの機能として維持。
  - 絵コンテ確定画面ではリファレンス用の「最大9枚」案内と追加画像枠を非表示。
- UI修正:
  - 不要な「動画が完成しました。下の動画から確認できます。」を削除。
  - 受付・完了カードを残す処理を絵コンテ由来タスクだけに限定し、通常のテキスト・画像・リファレンス生成を従来動作へ復元。
  - 絵コンテの確認案内・設定固定案内・受付案内の文字色を白へ統一。
- 本番データ確認:
  - 新規絵コンテタスク`bda90bd7-dd3f-4467-aea6-0aad78bd8b1b`が`ui_origin=storyboard`、`model=bytedance/seedance-2.5`、`status=completed`として保存されることを確認。
  - 修正前の既存タスク`a9dbbf0b-f91b-4fdc-8d99-a894dabc22ce`は、既存設定を保持して`ui_origin=storyboard`を追加し、絵コンテ履歴へ補正。DBスキーマ変更なし。
- 確認結果: 最終状態で全335テスト成功、失敗0件。ビルド、HTML内JavaScript構文検査、`git diff --check`も成功。
- PR #198(マージコミット`80b7179`)、PR #199(`0ea8e5d`)、PR #200(`d7ca136`)で`main`へマージ。Vercel/Railwayのデプロイ成功後、本番(pinastudio.jp)へ反映済み。

## 完了: 年額サブスクリプション期間限定10%OFFキャンペーン(2026-08-24)
- 背景: Standard/Premium/Ultimateの年額プランに、2026年9月30日23:59:59(JST)までの期間限定10%OFFキャンペーンを追加する依頼。
- 対応:
  - `api/stripe-checkout.js`: 既存の年額Price ID(`STRIPE_PRICE_*_YEARLY`)は変更せず、Stripe Coupon(`discounts:[{coupon}]`)を`STRIPE_COUPON_ANNUAL_10_OFF_202609`環境変数経由で自動適用。期間判定は固定UTCタイムスタンプ(`2026-09-30T15:00:00Z`)で行いサーバーのローカルタイムゾーンに依存しない。月額プランは無変更。
  - fail-closed設計: キャンペーン期間中にCoupon環境変数が未設定の場合、通常価格へフォールバックせずCheckout Session作成自体を拒否し503(`ANNUAL_CAMPAIGN_CONFIG_MISSING`)を返す。
  - pricing.html: クリック時点でも`isAnnualCampaignActive()`を再判定し、表示後に期間が終了していた場合は通常価格へ再描画してCheckoutを開始しない(期限跨ぎクリック対策)。
  - GET `/api/stripe-checkout`で`annualCampaignAvailable`(boolean、Coupon IDは含まない)を返し、pricing.html側の表示をサーバー側の実態と同期。
- Vercel Preview環境変数(`STRIPE_COUPON_ANNUAL_10_OFF_202609`)が繰り返し反映されないトラブルがあったが、最終的に「一度削除してSensitiveなしで再作成」することで解消(原因はVercel Dashboard側の保存状態にあり、コード側の不具合ではなかった)。
- 本番Stripe Coupon(Live mode、ID: `mmncIa5Q`、10%、期限9月30日)を作成し、Vercel Production環境変数へ設定。
- PR #205(マージコミット`d17ce97`)で`main`へマージ、本番(pinastudio.jp)へ反映済み。

## 完了: Teamプランの誤購入防止と年額表示修正(2026-08-24)
- 背景: Teamプラン(¥298,000/月)は「準備中」ラベル表示だったが、実際にはボタンのdisabled属性・クリックガードが一切なく、ボタンを押すと実際にStripe Checkoutが開始されてしまう不具合が発覚(Codex調査により発見)。また年額タブを選んでもTeamだけ月額表示(¥298,000/月)のまま切り替わらない別の不具合もあった。
- 対応(PR #206): `pricing.html`に`isPurchaseDisabledPlan(p)`を追加しTeamボタンへdisabled属性・aria-disabled・クリックガードの二重無効化を実装。`api/stripe-checkout.js`の月額分岐にも`id==='team'`を拒否するサーバー側ガードを追加(`STRIPE_PRICE_TEAM_MONTHLY`未設定時の動的price_dataフォールバックを禁止)。
- 対応(PR #207): 年額タブでTeamが月額表示のまま残る原因(`renderPlans()`の年額分岐に「p.annualを持たないプラン」向けの分岐がなく月額用表示へ落ちていた)を特定し、「年額プランは準備中」の専用表示へ変更。
- PR #206(マージコミット`76721e7`)、PR #207(マージコミット`e018cfe`)で`main`へマージ、本番反映済み。

## 完了: Teamプランを月額・年額とも購入可能に変更(2026-08-25)
- 背景: Teamプラン(月額¥298,000/90,000credits)を「大容量クレジットを使いたい個人向けプラン」として正式に購入可能にする依頼。複数アカウント・共有クレジット・共有アセット・チーム管理は未実装のため宣伝しない方針。
- 対応(`api/stripe-checkout.js`):
  - `SUBSCRIPTION_PLANS_ANNUAL`にteamを追加(年額¥3,576,000、`monthly_credits:90000`、`env:'STRIPE_PRICE_TEAM_YEARLY'`)。年間合計1,080,000クレジットは毎月90,000ずつ既存Cronで付与し、12か月分の一括付与は行わない。
  - 月額・年額それぞれにあった`id==='team'`の拒否ガードを削除。既存の`buildAnnualSubscriptionSessionParams`をそのまま使うため、Team年額にも年額10%OFFキャンペーンCoupon(`STRIPE_COUPON_ANNUAL_10_OFF_202609`)が自動適用され、fail-closed(Coupon未設定時503)も同様に効く。Production環境でPrice ID未設定時に動的price_dataへフォールバックしない既存の安全設計は無変更。
- 対応(`pricing.html`):
  - Teamに`annual:'3,576,000'`/`campaignAnnual:'3,218,400'`/`annualCredits:'1,080,000'`を追加。既存の年額表示分岐(Standard/Premium/Ultimateと共通)にそのまま乗せた。
  - ボタンラベルを「準備中」→「Teamにする」に変更。`isPurchaseDisabledPlan(p)`をハードコード判定から`p.purchaseDisabled`フラグ方式に変更し、Teamにはフラグを立てず購入可能にした。`.team .btn`の旧グレー配色を削除し、新色は追加せずFreeと同じ既存のbase `.btn`スタイルを流用。
  - Teamのfeaturesから未実装4項目(複数アカウント/共有クレジット/共有アセット/チーム管理)を削除。
- Codexレビューで2回の指摘(APIテストのモック強化、年額テストの日時依存排除)を受け対応済み。テストはStripe SDK/Supabaseをrequire.cache注入でモックし、実Stripe・実Supabaseへ一切通信せずにCheckout Sessionパラメータ(line_items・metadata・discounts)を実行ベースで検証。
- マージ前に外部設定(Vercel Production環境変数`STRIPE_PRICE_TEAM_MONTHLY`/`STRIPE_PRICE_TEAM_YEARLY`、Stripe LiveのTeam月額・年額Price、Coupon`STRIPE_COUPON_ANNUAL_10_OFF_202609`のTeam商品への適用有無)をユーザー側で確認済み(確認日2026-08-25)。
- マージ後の本番確認:
  - Vercel Production最新デプロイ(`dpl_83VL8cJnU28V64tH1QbKao7fm5Kq`)が`READY`であることを確認。
  - `pinastudio.jp/pricing.html`の配信内容(`plans`配列)で、Team月額¥298,000・年額通常¥3,576,000・年額10%OFF後¥3,218,400・ボタンラベル「Teamにする」(disabled属性なし)を確認。
  - GET `/api/stripe-checkout`が`annualCampaignAvailable:true`を返すことを確認(サーバー側でキャンペーンCouponが有効であることの傍証)。
  - 2026-08-25、上記GET `/api/stripe-checkout`の`annualCampaignAvailable:true`を再確認(キャッシュMISS)。
  - **未確認(実ユーザーCheckout画面)**: 実際に認証済みユーザーとしてTeamボタンをクリックし`POST /api/stripe-checkout`がCheckout Session作成まで到達し、Stripe Checkout画面(月額¥298,000・年額通常¥3,576,000・年額10%OFF後¥3,218,400)が実際に開くことは、実ユーザーのログイン認証情報が必要なため確認できていない。私(Claude)は実ユーザーの認証情報を持たず、確認のためだけに新規実アカウントを作成する対応も、ユーザーへ確認のうえ「コード・GETレスポンスの範囲に留める」方針を選択したため実施していない。
  - 確認済みの範囲: pricing.html配信内容(`plans`配列の金額・ボタン状態)とGET `/api/stripe-checkout`のサーバー応答、およびローカル自動テスト(Stripe SDK/Supabaseをモックした実行ベーステスト。Team月額・年額とも正しいPrice ID・metadata・Couponで`stripe.checkout.sessions.create`が呼ばれることを検証済み)。POSTでの実際のCheckout Session作成・Checkout画面表示そのものは本番環境では未検証。
- テスト: 全382件中380件成功。残り2件(`tests/generation-control.test.js`、`api/storyboard-prompt.js`関連)は本変更と無関係の既存事象。
- Supabase schema・migration、`api/stripe-webhook.js`のクレジット付与仕様、Cronの毎月付与仕様、Standard/Premium/Ultimate/Freeの価格・credits・Checkout、キャンペーン期限には変更なし。
- PR #208(マージコミット`8ba1c8a`)で`main`へマージ、本番(pinastudio.jp)へ反映済み。

## 対応: Teamの表示名変更・購入ボタン統一・年額Checkout復旧(2026-08-25)
- 完了した表示修正:
  - 料金画面上のTeam表示名だけを「Creator Pro」へ変更。内部プランID`team`、Stripe商品名、DB・Webhook・credits・価格は変更していない。
  - Standard/Premium/Ultimate/Creator Proの購入ボタンを「購入する」に統一。Freeの「無料で試す」は維持。
  - 表示名変更後もCreator Proの月額・年額クリックが内部ID`team`と正しい`interval`を送ることをテストで確認。
- 年額Checkout調査:
  - Creator Pro年額だけ本番で「決済の開始に失敗しました」となる事象を確認。
  - コード上は他の年額プランと共通経路で、モックテストでは`STRIPE_PRICE_TEAM_YEARLY`と年額10%OFF Couponを指定してCheckout Session作成まで成功。
  - Stripe Workbenchの失敗ログ(2026-08-25 22:59:00 UTC、request ID `req_3JrmbyQm3aowm4`)で原因を確定。Checkoutへ送られたPrice IDが`price_1U8DxZLdBCVYotQeRS3lsh`で、Stripe上の正しいTeam年額Price ID`price_1U8DxZLdBCVYotQeRS3lshfK`より末尾`fK`が欠けていたため、`resource_missing`(HTTP 400)になっていた。
  - 原因はVercel環境変数`STRIPE_PRICE_TEAM_YEARLY`の値の入力不足。CouponやCheckoutコードの不具合ではないため、決済API・価格・割引処理は変更していない。
  - VercelのProduction/Previewにある`STRIPE_PRICE_TEAM_YEARLY`を完全なPrice IDへ修正し、Productionを再デプロイ。
  - 本番でCreator Pro年額Checkoutが正常に開き、初年度¥3,218,400、翌年以降¥3,576,000/年と表示されることを確認。実購入は行っていない。
- テスト結果:
  - 対象テスト45/45件成功。
  - 全体383件中381件成功。失敗2件は既知の`tests/generation-control.test.js`(`api/storyboard-prompt.js`関連)で今回の変更対象外。

## 対応: 料金ページからFreeプランカードを削除(2026-08-26)
- `pricing.html`のFreeプラン定義を削除し、月額・年額のどちらのタブにもFreeカードを表示しないように変更。
- Standard/Premium/Ultimate/Creator Proの価格・credits・購入ボタン・Checkout処理は変更していない。
- 無料登録や動画生成側の機能は変更しておらず、料金ページ上のFreeカード表示だけを削除。
- 対象テスト46/46件成功。全体384件中382件成功。失敗2件は既知の`tests/generation-control.test.js`(`api/storyboard-prompt.js`関連)で今回の変更対象外。

## 対応: Seedance 2.5・720p生成のcompleted-no-url-timeout事象と、720pのWaveSpeed振り分け(2026-08-27〜28)
- 事象: 2026年8月27〜28日、Seedance 2.5・720p生成が2件、生成完了後に動画URLが取得できず`completed-no-url-timeout`で失敗した(Supabase `generation_tasks`テーブルで実測確認、タスクID`1d413dd7-e4de-4625-8b0a-a11b9719480e`・`be16fef0-bf5c-4287-b6c3-46abb898d571`、いずれも同一ユーザー)。ユーザーへは550クレジット×2を自動返金済みであることを`credit_transactions`テーブルで実測確認済み。
- OpenRouterへの実費$13.88については、ユーザー側から回収不可と判断・確定した旨の報告を受けたが、Claude Code側ではOpenRouterの請求画面・APIを直接確認できていないため、この金額自体は確認できません。
- 原因: 2026年8月21日のcommit(Seedance 2.5・1080pのWaveSpeed対応、PR #184)で、`api/_lib/seedance-start.js`のprovider振り分け条件が`model === 'bytedance/seedance-2.5' && resolution === '1080p'`のままだったため、720p・480pは引き続きOpenRouterへ送られる設定になっていた。
- 対応(PR #213、2026-08-28):
  - `api/_lib/seedance-start.js`のprovider振り分け条件を`resolution === '1080p' || resolution === '720p'`に変更し、Seedance 2.5・720pをWaveSpeedへ送るようにした。
  - 参照音源ガードの判定基準を`provider === 'wavespeed'`から`resolution === '1080p'`へ変更し、振り分け変更に伴う参照音源対象の意図しない拡大(720pでも通ってしまう状態)を防止。既存仕様(1080p限定)を維持。
  - `generate-prod.html`で、Seedance 2.5選択時に解像度セレクトの480pを非活性・非表示化(WaveSpeed Turboモデルが480p非対応のため)。バックエンドの480p(OpenRouter)経路自体は変更していない。
  - 全384件中337件成功、失敗6件は本変更前から存在する既知の失敗で変更前後同一であることを確認済み。実際の動画生成・追加課金は行っていない。
  - 2026-08-28、`main`へマージ(マージコミット`b4d4abab500be2254e4688e0538925a7374ee99a`)、Vercel Production Deployment(`dpl_BFxmQcnE96z33XsgVhS68nwLNSVQ`)が`READY`であることを確認済み。GitHub main上のファイル内容を直接取得し、振り分け条件が意図通りであることをコードそのもので確認済み。
- 再発監視(PR #214、2026-08-28): `docs/operations/DAILY-OPERATIONS-CHECKLIST.md`の「2. 管理画面」セクションに、`completed-no-url-timeout`再発確認用のチェック項目とSupabase確認用SQL、`api_provider`列による新旧事象の見分け方を追記。マージコミット`e87b3f3294bfc761e634d490cf3eccfac12a801b`。
  - 追記後、過去7日分のデータで再確認したところ、該当するのは上記の既存2件(いずれも`api_provider = 'openrouter'`、PR #213適用前に発生)のみで、適用後の新規発生は確認できなかった(2026-08-28時点)。
- 未対応・今後の検討事項: クレジット返金とAPI課金(OpenRouter・WaveSpeed等)のズレを自動検知する仕組み(いわゆる「火災報知器」的な監視)は、現時点で確認できる範囲では作られていない。

## 完了: Seedance 2.0通常/Fastの480p消費クレジット引き下げ(2026-10-29)
- 内容: Seedance 2.0通常/Fast、480p、4〜15秒、テキスト・画像・画像参照の消費クレジットだけを引き下げた。サブスク販売価格・付与クレジット数・購入パック・SQL・Stripe・環境変数は変更していない。
  - 計算: API原価USD=幅×高さ×秒数×24÷1024÷1,000,000×単価(通常7.00/Fast4.20)、消費cr=原価USD×170×1.055×2÷3.725を5cr単位で切り上げ。この対象だけ最低10cr(全体のMIN_CREDITS=50と既存1080p下限は不変)。480pの出力サイズは16:9=854×480、9:16=480×854、4:3=640×480、3:4=480×640、1:1=480×480。
  - 16:9/9:16の5・10・15秒: Fast 20/40/60cr(旧: テキスト55/115/175、画像60/120/180、参照70/140/210)、通常35/65/100cr(旧: テキスト65/140/215、画像75/150/225、参照90/175/260)。4秒・1:1はFast 10cr、通常15cr。
  - 対象外(旧料金を維持): 絵コンテ、動画編集、管理者ダンス・動画入力、Lite、2.5、720p、1080p、2.0通常の1〜3秒。絵コンテ由来の生成は`mode=reference_to_video`+`ui_origin=storyboard`で送られるため、サーバー(`ui_origin`を価格計算へ渡す)・絵コンテタブの見積・ロック中の見積のすべてで旧額を維持している(この信号は旧額=高い方へ戻すだけで、引き下げには使えない)。
- 事前告知: PR #278(マージコミット`b6f49bf2cc365430a53b0488a96ca7225fa0953a`)で、`pricing.html`の既存のお知らせ欄(サブスクタブの注記)に引き下げ予定を追記。本番デプロイ`dpl_7dWeop5d9AaQMbjQthk6aSvYvq8L`が2026-10-29 16:18:57(JST)にREADY。メール・SNSへの送信はしていない。
  - リポジトリ内に最低告知期間の定めは見つからなかった(`credits-info.html`は「事前にお知らせします」、`terms.html`は「予告なく変更される場合があります」)。告知からPR #277反映までの期間は約1分で、期間・適用日は事前に決めていない。
- 本体: PR #277(マージコミット`ca432abd047b0e528fbeee9b1c2d6ad20f95c5b6`)。本番デプロイ`dpl_4Q5gX1z1YyDsKdunK6piFxyX8pSB`が2026-10-29 16:20:21(JST)にREADYとなり、`pinastudio.jp`・`www.pinastudio.jp`へaliasされた。実際の適用日時は16:20(JST)。
  - 変更ファイル: `api/_lib/video-pricing.js`、`api/_lib/seedance-start.js`、`flowvid-open-inline.js`、`generate-prod.html`(価格スクリプト参照を`?v=4`へ)、テスト5件。
  - 前回本番以降の環境変数の更新は確認されなかった(メタ情報のみ確認。値は表示していない)。
- 完了告知: 本記録と同じPRで、告知を「引き下げました」(適用日時: 2026年10月29日16:20(JST))へ更新。
- 検証範囲:
  - 最終コードのテスト: 全1454件中1430件成功、失敗4件は基準mainと同じ既存の失敗(停止判定の順序2件、H3 Director 440cr、復元ルート)、skip8、todo12、cancelled0。ビルド成功。
  - 360条件(4〜15秒×5比率×3モード×2モデル)をBigIntの厳密な有理数計算と照合。対象外4140条件と絵コンテ由来360条件は、基準f741e96とsha256で一致。見積・予約・控除の一致と、PR #275の400/409保護の維持をテストで確認。
  - 実サービスへの通信を遮断したモック画面で、375・390・1280pxとも24件中24件成功。独立レビューは指摘(`sbApplyLock`の下書き上書きの退行)を修正後、指摘なし。
  - 本番の配信内容: `generate-prod.html`はmain(`ca432ab`)とバイト単位で一致、`flowvid-open-inline.js`は新しい480p規則と絵コンテ由来の旧額維持を含む。
- 未確認: 本番での実画面(接続制限のため実ブラウザ確認なし)、本番サーバー(`api/`)での実際の控除額・400/409拒否の動作(実生成・生成開始APIへの送信は行っていない)、Docker依存のSQL・MCPテスト(25件)、未計上費用(ストレージ・モデレーション・失敗時の回収不能費用)と固定費を含む最終利益、Stripe Billing手数料の有無。古い`generate-prod.html`がキャッシュされた端末は旧額を表示・送信するが、サーバーは低い新額で請求する(高く控除されない)。保存済みのMCP提案(旧価格)は開始時に再見積を要求される。
- 採算の試算(最終利益ではない): Ultimate月額(15,800円÷5,100cr)で、税10%・Stripe3.6%・為替180円・API費用20%増の前提でも、計上したAPI費用・手数料を引いた残額の最小は約6円(Billing0.7%を加えると約5.8円)。年額10%引きは現行契約の事実ではなく仮定のストレステスト(最小約2円)。税区分・為替・API費用の増加は未確認の前提で、固定20円は実費として確認できていないため採用していない。
- 戻し方: PR #277だけを戻す場合は、マージコミット`ca432ab`のrevert PRを作る(480p価格と絵コンテ由来の信号、クライアント見積が旧値に戻る。SQL・残高・購入済みクレジット・既存ジョブには影響しない)。緊急時はVercelで`dpl_7dWeop5d9AaQMbjQthk6aSvYvq8L`(PR #278時点)へrollbackできるが、次のmain反映で上書きされるため、revertが正式な手順。完了告知を戻す場合は本記録のPRをrevertする。main全体のresetやDB・残高の巻き戻しは不要。
- 備考: `terms.html`の「価格・クレジット数は予告なく変更される場合があります」は、今後の「事前告知して改定する」方針と不整合のままで、今回は変更していない(告知期間・適用日の方針は未決定)。

## 2026-12-16 — Kling 4.5 Preview（通常生成・ローカル差分）

- 生成画面の「テキストから動画」「画像から動画」だけに追加。WaveSpeedの専用エンドポイントに接続し、3〜45秒、480p（ドラフト）・1080p、音声付き。画像は開始フレーム1枚、縦横比は画像に従う。1080pは有効サブスク条件を維持。ダンス、リファレンス、絵コンテ、ドラフトからの高解像度化には追加しない。
- APIキーがあり、かつ `KLING45_PREVIEW_ENABLED=true` のときだけ選択肢を表示する。本番フラグは変更していない。テキスト・画像の共通安全審査、価格確認、予約、控除、結果取得、失敗時返還、履歴の既存フローを利用。SeedanceやKlingモーションのモデルID、設定、価格は変えていない。
- 暫定の画面価格は480pが15クレジット/秒、1080pが35クレジット/秒。5秒で75/175クレジット。表示価格はサーバーから取得。WaveSpeed公開原価は0.066/0.246 USD/秒（5秒0.33/1.23 USD）。提供アカウントでの原価・利用権限は未確認。
- テストは外部API・Supabaseをモックし、実課金・実生成なし。コードはローカル差分として保存し、コミット、Push、公開、環境変数変更は未実施。
- 承認済みのプレビュー用ブランチ `codex/kling45-preview` は、Vercel Previewで料金と画面だけ表示し、Kling 4.5の生成POSTはサーバー側でも拒否する。本番環境や既存モデルの公開条件は変更しない。

## 2026-12-17 — Kling 4.5 プレビューの解像度表示

- 画面確認専用のKling 4.5では、サブスクなしで1080pを選択しても解像度は維持されるため、共通の「720pに変更しました」を表示しない。Fastおよび通常モデルの解像度制限・注意表示は従来どおり。
- 480pは「低解像度」と記載し、作成済み動画を同じ画面で1080pへ変換できないことを明記。見積、生成・課金のブロック、ダンス、API、環境変数、本番は変更しない。
- 解像度の回帰テストでは、テキスト・画像で権限読み込みの前後を検証し、通常のFast・サブスク制限の警告が残ることを確認。生成送信はモックのみ。

## 2026-12-17 — Kling 4.5 本番配備前の確認

- 本番配備の依頼を受け、WaveSpeedで処理中のKling 4.5だけ、30分を超えて開き直しても既存タスクの結果を取り直す。APIの24時間窓、他モデルの30分制限、生成API・残高は変えない。Klingの1080p制限の説明は専用案内に統一し、Fastなど既存モデルの警告は維持。
- 回帰テストは29/30/31/40分の再表示、同一IDの重複抑止、結果の保存1回、確定失敗時の返金1回をモックで確認。実動画生成・クレジット消費なし。Seedanceのルーティングテストは旧実装の文字列固定を現行ルーティングに合わせ、通常・Turboの各マップも検証する。
- 表示額は480p 15cr/秒、1080p 35cr/秒（5秒75/175cr）。公開原価を基にした試算で、契約単価と実生成は未確認。本番で使えるのは既存キーと本番用 `KLING45_PREVIEW_ENABLED=true` の両方が揃ってから。フラグ・DB・決済・アクセス保護は本コミットでは変更しない。

## 2026-12-17 — Kling 4.5 有効化

- Pina Studioリポジトリ（GitHub ID 1242448862）のmainからのVercel本番デプロイに限り、既存のWaveSpeedキーがある場合はKling 4.5を有効化。既存の明示フラグを優先し、falseまたは誤記なら無効のまま。プレビュー確認ブランチは引き続き閲覧専用。
- 料金、サブスク条件、認証、決済、環境変数、ダンスは変更しない。実生成なしで本番GETの料金・有効状態を確認する。停止はフラグfalseで本番再デプロイ、またはこのコミットをrevert。事業者の契約単価や実生成の結果は未確認。

## 2026-12-17 — Kling 4.0 画像リファレンス（実装・ローカル確認）

- 通常の「リファレンス」にKling 4.0を独立して追加。開始フレームではなく最大9枚の画像を渡す。3〜30秒、720p・1080p（1080pは有効なサブスクのみ）、SDR・音声付き。4.5、ダンス、絵コンテ、既存モデルは変更対象外。参考動画・音源・4Kは未対応。
- `/api/seedance-start` → 既存のログイン・停止スイッチ → モデル/URL・表示価格の照合 → 全画像の安全確認 → 既存のクレジット控除 → WaveSpeedの専用リファレンスAPI → 既存の結果・透かし・履歴・返金。既存の画像アップロード審査を使用。未許可の入力は送信しない。画面GETの価格をAPIと共用し、不一致は生成前に拒否。
- 暫定20cr/秒（720p）、30cr/秒（1080p）。WaveSpeed公開通常料金から試算。契約単価・生成は未確認。指定レビュー用Previewは画面のみ。既存WaveSpeedキーがあるPina Studioのmain本番に限り既定で有効。緊急停止は本番で `KLING40_REFERENCE_ENABLED=false` を設定して再デプロイするか、この変更のみrevertする。DB/認証/決済/環境設定は変更しない。

## 2026-12-18 — Kling 4.0 テキスト生成（実装・ローカル検証）

- 「テキストから動画」のモデルにKling 4.0を追加し、WaveSpeedの `kwaivgi/kling-v4.0/text-to-video` にのみ送信する。3〜30秒、720p・1080p、音声付きSDR、16:9・9:16・1:1・21:9。1080pは有効サブスク限定。添付、4K、HDR、音声オフは対応外。既存4.0画像リファレンス、4.5、Seedance、モーション、絵コンテを置き換えない。
- 料金は既存4.0リファレンスと同じ20/30cr毎秒（5秒100/150cr）。WaveSpeed公開通常料金は720p $0.157/秒、1080p $0.235/秒。同条件の契約単価・実利用の採算は未確認。画面の見積はサーバーGETの設定を使用し、POSTは確定表示額との差が上下どちらでもあれば拒否する。
- 経路: テキストタブ → 確認済みアカウント・設定・プラン・見積の確認 → 既存のプロンプト審査 → 予約・控除 → 指定のWaveSpeed専用ルート → 既存の結果取得・透かし・履歴・返金。タブ・設定が認証待ち中に変わった場合は古い見積で送信しない。保存済みタスクは同じIDで再確認し、課金や生成を繰り返さない。DB・Stripe・他モデル設定は変更なし。
- モックとビルドで確認。対象11ファイルのテスト139件中138件成功。失敗1件は履歴カード短名の既存アサーション（`modelLabel`の第3引数に未対応）で基準mainにも同じ失敗が1件ある。追加テストは全件通過。実課金、生成、スマホ実表示、契約単価は未確認。
- レビュー用 `codex/kling40-text` は表示のみ。生成は既存WaveSpeedキーを持つ該当GitHubリポジトリのmain本番に限定。止める場合は `KLING40_TEXT_ENABLED=false` で再配備、またはこの差分のみrevert。12/18 15:05 JST、本番反映の承認を受領。指定ブランチのプレビューを確認後、本番mainを配備し、配備先のGETと配信HTMLを確認する。

## 2026-12-18 — Klingのプロンプトと画像の送信整合性（ローカル検証、本番未反映）

- 既存UIは認証・残高取得の前にプロンプトを読み、4.5では後から変えた画像やモデルと古い本文を組み合わせて送信し得た。4.0の保護を4.5のテキスト・開始画像にも適用。待ち時間中に入力が変わったら送信せず、再操作を案内する。
- 変更がなければ、生成画面から既存APIを経由し、本文・日本語のセリフ・改行・参照タグ・画像順は既存の専用WaveSpeedルートにそのまま渡る。審査、料金、失敗時返還、2.5固有の音声補助、ダンスの処理、認証、DBは変更なし。生成結果が必ず指示通りになるわけではない。
- 競合調査: RunwayのKling 4.5はテキストと単一開始画像を別ルートにしている。falの4.5は別の下書き仕上げ機能も公開。Dreamina 2.5とKling 4.0公式は参照番号に役割を明示。Pinaは既存のモード区分と参照順を維持し、本文と画像の組がズレない確認に絞った。非公開処理と出力品質は未確認。
- 今後は実装前に競合の公開画面とAPIで対応モード、入力、費用を比較。日本語・セリフ・改行・添付順を送信モックで確かめ、非対応は送信・消費前に案内し、旧モデル固有の補助は無条件に引き継がない。
- 追加モック10件、計137件すべて成功。変更前の4.5では追加4件が失敗し古い内容の送信を再現。既存入力リセットテストは抽出とテスト用変数のみを修正。ビルド成功。実生成・実課金・本番配備なし。

## 2026-12-18 — ChatGPT連携画面の見直し（ローカル、未配備）

- iPhoneで使う本人確認、接続許可、ChatGPTへ戻る画面をPinaの配色・大きめの操作ボタンで統一。許可画面で対象アカウント、許可範囲、接続時はクレジット消費なしと明示。戻る画面では「許可保存」と「接続完了」を混同せず、ChatGPTで残高を聞いて確認する方法を表示。キャンセル・期限切れも別表示。
- 経路は従来の本人確認 → 同意 → 既存の同じタブの戻りリンク → ChatGPT。権限・リダイレクト検証・CSRF・既存接続・課金・生成条件は変更なし。画面の共通CSSのみ同一オリジンから読み込む。
- 12/18の再接続後、現行本番プラグインの残高取得とSeedance 2.5・720p・4秒の135cr見積もりまで実確認。生成開始・承認はしていない。画面変更は41件のテストとビルドで確認。差分の公開と実機での同意画面再確認はこれから。


## 2026-12-24 — Pina Studio ChatGPT接続の403修正候補とVercel OIDC自動認証

- 本番12/23 14:46 JSTのリクエストログで本人確認204、同意画面GET200の後に同意POST403を確認。Firewall Allowed、/api/mcpを実行。リクエスト実際のOriginは未確認だが、native form POSTのno-referrerと厳密なOriginチェックの不整合が最有力。許可画面のHTTPヘッダーとHTML metaのみstrict-originに変更し、パス・クエリを送らない。Origin、CSRF、アカウント、client/resource/scopes、CSPを緩めない。完了・期限切れページはno-referrerのまま。固定診断カテゴリー3件を追加（ヘッダー値やトークンは記録しない）。
- 既存の本人確認→同意→grant保存→同一タブの戻りリンクを維持。14件のモックテスト成功。実ブラウザ/OAuth登録先での完了・残高取得は未確認。動画生成・課金・DB・モデル設定変更なし。
- Vercel側にmainのpina-vercel-ops.yml限定、10分、flowvid-studio、inspect/logsの読み取り専用OIDCポリシーを設定済み。GitHub ActionsはmainでのみOIDC交換し、既存Gitデプロイを置き換えない。CLI版と認証Action SHAを固定、ログは固定分類数だけ。Personal 2FA、環境変数、決済変更なし。実OIDC交換・実接続はマージ後の実行で検証する。Preview成功を確認してからmainを更新する。


## 2026-12-24 — 接続修正の実検証と公式アイコン
- PR #322/main 36fcd958 本番デプロイ成功。iPhoneの接続許可保存画面を確認し、実プラグイン経由の残高取得も成功（生成なし）。GitHub ActionsのOIDC認証、Vercel本番inspect、ログ照会も実行成功。
- 本人確認・同意・完了/キャンセル/期限切れのヘッダーとfaviconを既存の公式 `assets/brand/pina-icon-v2-favicon.png` に統一。表示用HTML/CSSのみ。CSPは同一オリジン画像だけ許可し、セッション、Origin、CSRF、grant、戻り先、モデル・決済は変更なし。21件のローカル表示・認証モック検証成功。ChatGPT側アプリ掲載アイコンとは別。プレビュー/本番画面確認を行う。


## 2026-12-24 — MCPサーバーの公式アイコン情報
- ChatGPTの本物の個人クラウドプラグインは1.0.2へ更新し、説明と依頼例3件は反映。公式PNGをmanifest logo/composerIconに指定してもChatGPTが既存アプリの地球マークを優先。テスト版は別アプリで未変更。
- MCP標準Implementation.iconsに公開・同一オリジンの256x256公式PNGを追加。既存プラグインから取得・目視確認した画像をそのまま使用。認証・grant・スコープ・ツール名/実行・料金は変更なし。SDK 2.4.0の実ClientとHTTPでmetadata、認証拒否、ツール一覧5件をテスト成功。ChatGPT側がこの情報を既存アイコンへ反映するかは未確認。プレビュー→本番→既存アプリのRefresh toolsで確認する。実生成なし。

## 2026-12-19 — Seedance 2.6 通常生成3モードの検証用プレビュー

- テキスト・開始／終了画像・静止画リファレンスに720p、1080p、4K。1080p・4Kは既存の有効サブスク条件。開始画像の縦横比に合わせるモードでは比率を上書きしない。2.5、Kling、ダンス、既存の課金単価は変更なし。
- WaveSpeed契約アカウントの事前見積もりのUSD定価を使用。計算レート180円/USD、20%の変動費余裕、20円の固定余裕、手取り2.40円/クレジット、5クレジット切り上げ。公開定価での例は動画参照なし5秒で180/440/695cr（720p/1080p/4K）。割引に依存しない。表示と照合が合わなければ処理・消費を開始しない。
- 変更はフラグ既定オフの検証用。本番更新・有料生成なし。開始処理は有料クレジット専用のDB関数に依存。この差分にはDBへの変更を含めず、DB実行テストと実アカウントの見積もり、ブラウザでのプレビュー確認を経るまでオンにしない。動画・音声参照および編集・延長・モーション・アバターは別の承認済み入稿・時間計算・課金・履歴を検証してから接続する。
- 実際の開始APIを含むモック18件と料金テスト、ブラウザ試験スクリプトを用意。ブラウザでのプレビューは未確認。DBスキーマ読み取りで4Kと開始画像比率autoの保存互換性は確認済み。

### 2026-12-20 Seedance 2.6 paid access correction (preview)
- Free credits no longer hide an eligible purchase in the 2.6 quote or start flow; other models retain the default free-credit path.
- Local checks: 21 Node tests passed. An isolated PostgreSQL test database ran the candidate debit SQL with the existing purchase and refund function definitions: 8 tests passed, including exact-pool and once-only refund.
- Live state: production is unchanged. Keep 2.6 disabled until authenticated WaveSpeed pricing and protected Preview checks pass. No real generation, debit, or migration applied.

### 2026-12-21 Seedance 2.6 — 有料残高とエラー表示（ローカル候補）
- 2.6専用見積APIの資格エラーを無料クレジット／有効なサブスクが必要な解像度／アカウント・支払い確認と区別し、障害は別に表示。見積価格・認可条件・本番フラグは変更なし。
- 購入資格が確認された単体購入残高のみ見積もりに同梱。残高100、必要180の合成ケースでは不足80を表示し、残高再確認は再見積のみ。合算残高と不確かな402の残高は2.6利用可能数と表示しない。生成要求は明示的な確認が必要。設定変更後の旧見積エラーは表示しない。
- 実APIモジュールとフロントの関数をモックで11テスト。実ブラウザテストはChromium本体不在で未実行。実契約原価・購読者の利用可能残高・DBの原子的な有料控除・通信不明時の回復・保護Preview・本番リリースは未確認。既存モデルの料金・残高エラー・課金は変更なし。生成・実決済0件。

### 2026-12-20 Seedance 2.6: long-running task resume (local candidate)
- Reloading after 30 minutes previously hid tracked 2.6 jobs in the pending list even though the API returned them. Keep polling 2.6 jobs with a WaveSpeed polling URL through the existing 24-hour window.
- Existing WaveSpeed reconciler, settlement, history, failure handling and other models are unchanged. The new checks execute the actual browser function with sample pending rows; no submission or production changes.
- WaveSpeed lists up to 30 image references in the upstream reference endpoint. Current Pina pilot limit remains nine until the upload limits and safe model switching are verified. WaveSpeed, BytePlus and fal all show 720p/1080p/4K for the ordinary 2.6; no documented 480p output.


### 2026-12-24 — Seedance 2.6: 一体化した公開前候補
- 原因：個別検証済みの有料残高表示、45分後の再開、過小な事前定価保護が未統合だった。PR #321 の固定コミット ba509416 を基準に、3差分を同一のローカル候補へ統合。既存の認証→見積→確認→生成開始の経路を保持し、通常2.6の適用範囲だけに限定する。
- 2.6通常3モードの見積定価が要求解像度・秒数の公表基準を下回る場合は無効として消費前に停止。公表基準の正当な引き下げがあれば明示的に見直す。実契約原価はまだ確認できていない。
- 既存と追加のNodeモックを同じ候補で39件通過。3モード243構成の見積・再照合、拒否、残高不足、失敗返還、再開も含む。HTML内の2本のスクリプト構文確認済み。契約見積、実ブラウザ、フルビルド、原子的DB控除の適用、送信結果不明時の回復、本番は未確認。既存モデル・決済・本番フラグへの変更、Git反映、実生成・課金はなし。

### 2026-12-24 14:00 JST — Seedance 2.6 有料クレジットDB差分の統合（ローカル）
- 原因：既存の開始処理が2.6専用控除RPCを呼ぶ一方、候補ブランチには対応するマイグレーションが無かった。検証済みの専用SQLと契約テストを先の統合候補に含める。既存モデルの控除関数・返還関数は置き換えない。購入残高は決済リスクと有効期限を確認し、無料残高は更新しない。1080p/4Kは有効なサブスクが条件。
- 経路：2.6見積・明示確認→予約→有料専用RPC（タスク、決済台帳、残高をロック）→送信。RPC未適用、見積後の残高不足・高解像度条件不成立では旧控除ルートに落とさず送信前に停止。
- 43 Node テスト通過、加えて隔離PGlite PostgreSQLの10件（8件のSQLスキーマfixture、2件の実開始ハンドラと実SQLの結合）成功。実開始処理で180の提示後に有料残高100へ変化したケースは402、プロバイダ送信0・無料残高不変。合成の確定拒否後は控除したsubscription90/purchased90のみ返還。予約・プロバイダ更新はモック、SQLの本番実行や実際のAPI承認は未検証。全件テストと本番設定は未変更。
- 次：不明な送信結果の専用原子的試行管理・Cron/履歴保護を結合し、実契約の生成しない見積、保護Previewのブラウザ動作、ビルド確認後にリリース判断。既存の2.5/Kling/ダンス・Stripe・本番フラグは変更なし。実生成0件、Git変更なし。

### 2026-12-26 20:00 JST — Seedance 2.6統合候補（ローカル、本番未反映）
- 最新main ba8f1e5a9a0f51d185fcc436906833742577dfdf と #321 ba50941651aea9e33a99529e95756a02e8c13fee を取得し、12/24〜26の有料専用控除、見積、受付/復帰、callback、cron、完了照合の保存済み差分6本を狭い競合のないローカル作業ツリーに統合。既存mainのプラグイン改修を保持。git add/commit/push/mergeなし。
- 先行テストの切り出し位置、VM/DBモックが新受付UUID・専用RPC・3経路の照会に未対応だったため、実関数とテストのスコープを対応させた。旧2.5/Kling/ダンス・watermarkの従来アサーションを削除せず維持。生成本体の追加変更なし。
- npm ci（キャッシュを一時ディレクトリに変更）、全静的ビルド、関連JS/HTMLインラインの構文検査成功。2.6専用65/65、復帰UI/完了/cron28/28、隔離PGlite32/32成功。旧Kling/音声/透かし等の対象84/84、残り長期Klingテストも成功。全体回帰は旧メディアエンコード2ファイルを除くネットワーク遮断検証で1716成功、75失敗、13 skip、12 todo（計1816）。失敗名75件は同一mainの比較実行と単独再実行でも確認。明示した除外と不安定な検査数があるため全テスト成功とはしない。
- WaveSpeed通常2.6の公開仕様4–30秒、720p/1080p/4K・720p定価$0.38/秒を再確認。fal、BytePlusの通常版も公開仕様あり。以前の価格見積もりの条件は据置、契約実費未取得。No paid generation.
- 実機相当のPlaywrightはChromium実行ファイル未導入、公式ダウンロードもネットワーク制限で失敗。iPhone実機・保護Preview・実DB移行/同時接続・実callback設定・実原価見積・4K実容量検証・本番未確認。生成フラグは無効のまま。公開操作なし。別モデルの追加は2.6の確認後。

## 2026-12-27 Seedance 2.6 Flash 480p 統合候補（本番未反映）
- WaveSpeed 12/26のFlash 480p追加を公式3モードのAPI仕様で確認。通常版2.6は720p/1080p/4Kのまま。Flash480p/720p/1080p、4〜30秒、テキスト/始終点画像/静止画像リファレンス最大9枚を既存2.6基盤に別モデルとして接続。参照動画・音声ファイルの投入、動画編集、延長等は未統合。既存2.5・Kling・ダンスの既存ルートは変更しない。
- 公式公表定価5秒 $0.40/$0.80/$1.60（Flash 480/720/1080）。既存の仮換算45/85/155cr。実際の見積APIで正確なmodel_id・通貨・公開定価下限を毎回照合し、有効なクレジット数を再計算、変更時は確認し直す。契約単価、入金・固定費を実証していない。公開は未承認。
- FlashはSEEDANCE26_FLASH_QUOTE_ENABLED及びSEEDANCE26_FLASH_GENERATION_ENABLEDを別に要求。それぞれ既存2.6の環境ゲートと認証条件にも従う。設定していない場合は選択肢・生成不可。
- 通常版とFlashのモデル/解像度の混同、別モデルの古いfingerprint、誤ったprovider endpointを拒否。既存のpaid-only台帳、所有画像、moderation、一回限りの原子的受付・返還、保存済み成果物の照合、水印、独立cronを共有するがDBモデルと入力hash/endpointは個別に固定。無料クレジット消費不可。480/720は確認済み単体購入で可、1080pはサブスク。
- 確認：標準・Flash・Kling等の対象Node 170/170、独立SQL/API/UI/cron 63/63、Flashの3モード毎81構成（243）を内包。buildとJS構文確認成功。別のgeneration-controlの2件は変更前統合候補でも同じstoryboard-prompt.jsの静的チェックで失敗。全テスト完全緑・端末実動作を保証しない。
- 本番Supabaseの読み取り専用照合：2.6専用3 RPCは未導入。generation_tasksのCHECKはmode/statusのみ。既存reserve_generation_taskはp_modelを含む。DB変更なし。
- 提供元アカウント見積未確認。Vercel connectorはチームにアクセスできるが該当プロジェクトは404、WaveSpeedの前回認証は拒否され未ログイン。次：既存のVercel Preview環境内の非生成quoteを利用し、実単価、既存DBとの隔離、実端末テスト、認証callbackを検証。Git add/commit/push/merge・本番DB適用・有料生成なし。

### 2026-12-27 14:23 JST — 2.6＋Flashプレビュー公開承認
- らんの明示承認により、#321の既存履歴を残したまま最新main ba8f1e5a をマージし、通常2.6＋Flashの検証済み統合差分を反映。プラグイン資産・OIDC等のmain更新は維持。GitHub Preview専用で、実単価と動作確認前に本番マージしない。
- 再検証時にKling長時間履歴のVMが共通モデル判定関数を読み込まず失敗したため、実関数をVMへ追加し既存のKling 3ケースを再実行。生成コードは変更なし。確認済みPreviewオーナーにだけ、既存見積経路から返る正確なモデルID、USD定価、割引後価格の数値を返す。本番では返さない。秘密鍵、生成、クレジット消費、DB変更なし。
- Node関連211件、独立SQL/API/UI/cron 63件、合計274件とbuildを確認。以前の全体テストの既知失敗・端末実動作/実契約原価は未確認。Preview生成フラグはOFFのまま価格とUIを検証する。

### 2026-12-27 14:35 JST — 2.6見積専用Preview環境
- Vercelへのメール認証と認証アプリ確認が完了し、461aae3 のPreview Readyを管理画面で確認。既存WaveSpeedキーはProductionとPreviewに設定済み（値の取得なし）。
- 確認済み管理者アカウント限定、対象ブランチ codex/seedance26-standard-preview のみ。見積2種を有効化、上限4500cr、通常/Flash/Previewの生成フラグ3つは明示false。設定保存を確認。本番の環境変数は変更していない。
- 手動Redeployは追加認証を求めるためキャンセル。通常のGitHub連携Previewで検証する。本番マージ、DB移行、実生成、決済、契約原価確認はまだ行っていない。

### 2026-12-27 16:55 JST — 固定Preview検証再開・契約見積専用テスト
- らんがTurnstileの固定ブランチホストを追加。110200（ドメイン未許可）は解消しチェックボックスが表示されたが、クラウドブラウザの本人確認は「Verification failed」。既存認証を弱めず、追加のユーザー操作を依頼しない。
- 既存Vercel Preview環境内でのみ公式WaveSpeed価格APIの54ケース（6解像度×3モード×4/5/30秒）を確認するビルド前スモークを追加。既存本番画像資産のみを仮の見積入力として使用。対象ブランチ・見積ON・生成3フラグOFFを強制。価格・モデル・通貨・クレジットが想定と異なる場合はビルド失敗。鍵・アカウント固有の割引価格・レスポンス全文を出力しない。生成/課金/DB変更なし。Previewのログイン・生成動線・本番DB/原価確定は別途未確認。

### 2026-12-27 17:00 JST — WaveSpeed実契約の非生成見積が通過
- Preview 61c7ea6 / dpl_8CYNodQkJqSP8Hg2U97Nb1QQ3Bhb のVercelビルドログで SEEDANCE26_QUOTE_SMOKE 54/54 と Ready を直接確認。Pinaの既存Preview契約で6解像度×3モード×4/5/30秒が公表定価と一致し有効価格が定価以下。契約割引値はログに出さない。実請求・実生成なし。アフィリエイトの実精算・返金コスト証明とは別。
- 一回限りのビルド前見積フックを外し、検証スクリプトは保持。本番と同じ実PostgreSQL 17.6の隔離サービス（固定localhost・架空残高・別2接続）とChromiumのモック実ブラウザ検証を対象ブランチCIに追加。実Pinaユーザー、実API認証、Stripe、動画生成は使わない。認証と既存生成処理には変更なし。本番マージ前にCI結果を確認する。
- 再確認：本番はPostgreSQL 17.6、2.6専用Schema/RPC未適用。候補のPGlite 34/34再合格。

### 2026-12-27 17:07 JST — 2.6実DB同時接続・通知の追加検証
- GitHub Actions e10cb9a（Ubuntu 24.04で固定）実PostgreSQL 17.6の隔離データベース35/35合格。別2接続で控除・受付・返還を同時実行し、各一回のみ、無料残高不変を確認。Chromium導入も成功したが操作試験は閉じた設定欄へのselect待ちで停止したため、実画面と同じ設定展開、合成ユーザーID形式、HTTPSのモックへテストを修正。実Pina認証を迂回する実装はしない。
- WaveSpeed公式の通知署名仕様に基づく提供元シークレット取得経路を2.6限定で追加。明示フラグ・既存APIキー・サーバ内のみ、キーやシークレット値は出力しない。取得できなければ課金前に停止、通知は既存の署名と正確なGET再照合を維持。提供元が値を変更した際も短いキャッシュで対応。公開コールバックの不正なトークンではシークレット取得を行わない。既存モデルおよび静的秘密の経路は不変。
- 対象単体40/40、隔離SQL/API35/35合格。Previewで提供元の署名取得権限のみ確認し、生成・実課金は一切しない。本番フラグとDBは未変更。
- cc3119e / dpl_XARQmihBCXcCW9nNScW7TcyoUuMT の実Vercelログで SEEDANCE26_PROVIDER_WEBHOOK_SOURCE verified=true、Readyを確認。公式認証経路は値を表示せず成功。GitHub CIの実PostgreSQL 36/36（提供元シークレット経路含む）再合格、単体40/40。Chromiumで設定欄が2つあるためロケータをモデルselectがある欄だけに特定。再確認中。既存本番Storageはreference-images 50MiB、Proプランで別の動画用バケットには150MiBの実設定あり。長尺4Kの安全な保管容量確認を残す。本番未反映。
- Storage事前確認：Supabase Pro、既存保管バケット50MiB（画像アップロードは別の10/20MiB制限・書込RLSなし）、他バケット150MiB。全オブジェクト約3.49GB。2.6長尺を切り詰めないため既存reference-imagesのみ150MiBへ更新し、MIME・public設定は保持。固定Previewブランチ・生成OFF時のみ公式Storage SDKを使用し、無音の自作4K 30秒MP4（64MiBの正規free boxパディング）1個を一時アップロード・公開GETの完全SHA256照合・削除確認する。動画生成/ユーザーの記録・残高/他バケットには触れない。現時点ではテスト未実行、本番生成未有効。
- 06f12f2のGitHub CI #52079687321で単体40/40・PostgreSQL36/36・Chromiumモバイル7シナリオ全合格。実認証済み実機ではなく合成APIを使用、入力日本語改行・見積→確認・無料残高拒否、1080/4K制限、再見積と返還を確認。Flash表示の価格案内を480/720p向けに分ける小修正と専用のブラウザ見積テストを追加。
- 4abf2ee GitHub CIはFlash 480pブラウザ追加分も含め合格。VercelはStorage SDKのupdateBucketで失敗し、実バケットの50MiBは不変、合成オブジェクト0件をSQL確認。秘密を表示せず拒否のHTTP分類のみ記録できるよう診断を追加。

### 2026-12-27 17:20 JST — 公開判断（Storage上限の管理権限待ち）
- b36f8dc / dpl_Ao5MrsAWdMZLbNKxzfW7uazM4ZsC の公式Storage SDKからHTTP 413 size_limit。公式仕様ではバケット上限をプロジェクト全体上限より大きくできない。既存reference-imagesが50MiBのまま、検証用オブジェクト0件。Supabase管理画面は既存GitHub認証の後にMFA必須。追加操作をらんに依頼しないためそこで停止。権限の迂回・内部Storageテーブルの直書き・他バケット変更はしない。一時Storageビルドフックを外し、通常Previewへ戻す。
- 実Stripeライブアカウントの月額/年額正規価格と有効なプロモーションコード0件、過去の10%年額Coupon無効を確認。Pina paid ledgerは0件・有効な有料残高なし（集計のみ）。手取り2.40円/crの仮定は年額10%割引時まで保守的に含め、公開価格に対してFX180円・変動20%余裕・20円固定余裕。2026-12-25公表市場USDJPY約162円。利益保証や実際の精算/返金原価証明ではない。今後割引/料金変更時に再計算が必要。
- 4K保存の容量確認と実ブラウザ認証が未完了のため、#321はDraft、2.6/Flashの本番生成フラグはOFF、本番DBの変更とmergeは保留。実契約見積54/54、通知署名の公式経路、実PostgreSQL36/36、Node40/40、Chromiumモバイル8シナリオ（Flash480を含む）の成功は保全する。既存モデル・課金・ユーザー残高・プラグインは未変更。テスト実生成なし。

### 2026-12-27 23:10 JST — Supabase保存上限変更（再検証開始）
- らんの明示依頼と認証後、正規のSupabase管理画面でPinaのGlobal file size limitとreference-imagesのバケット制限のみ50→150MiBに変更。保存成功通知、SQLで157286400バイト・public/MIME設定不変。プラン・その他バケットは不変。
- 既存の固定Preview・生成3フラグOFF限定の1回限りの検証フックを再追加。元の64MiB合成無音4Kを、提供元応答だけ模擬して実際のpersistVideoと公開ファイル再利用処理に通す。正確な固有パスのみ、SHA256全体照合、削除とリスト照合。実生成・残高・決済・履歴データを書き換えない。合格後はフックを解除する。

### 2026-12-27 23:13 JST — 4K保存の実検証合格
- Vercel Preview 37a40cd / dpl_7NzMXfEikwF5gVZ7sExo41z9zDT3 Ready。実ストレージ150MiB、合成4K 30秒64MiBの既存persistVideoによる保存・公開HEAD/GET、全SHA256一致、同一URL再利用成功、削除後リスト照合成功。SQLで両テストprefixの残存0件を確認。提供元生成/実決済/残高/ユーザー履歴は未変更。
- 一時ビルドフックを除去し通常buildに戻す。保存上限のブロッカー解消。別途、本番DB移行、実アカウント認証/Previewから本番の動作確認とフラグ設定が残る。

## 2026-12-30 — Kling 4.5 画像リファレンス追加候補（ローカル検証のみ）
- 12/30監視枠にWaveSpeed専用API https://wavespeed.ai/models/kwaivgi/kling-v4.5-preview/reference-to-video を確認。画像1〜9、3〜45秒、480p/1080p、autoと6標準縦横比、音声付き。冒頭に参照画像のコラージュが出る場合は尺に含む。参考動画や音源の入力、下書き仕上げは非対応。公開価格は$0.066/$0.246毎秒、画像数加算なし。競合fal https://fal.ai/models/kling/v4.5-preview/reference-to-video と同範囲・単価、Runway https://help.runwayml.com/hc/en-us/articles/53031657806611-Creating-with-Gemini-Omni-Flash も開始フレームと参照を分離。Pinaは既存のモードを維持し、プロンプト本文と参照順を変更せず送る。出力品質・商用条件の実契約は未確認。
- 新しい参照モードのみ既存料金候補15/35cr毎秒、5秒75/175cr。旧値と同じだが契約priceを課金前に取得し、USD・モデル一致、公開価格以上、180円/USD×1.2+20円・純2.40円/cr・5cr丸めの費用予算内であることを確認。86組の尺・解像度が公開価格で予備費を満たすことをモックで確認。利益保証ではない。無料クレジットは新モードのみ不可、原子的な専用paid-only SQLをdocs/sqlに未適用候補として保存。既存SQLや他モデルの残高順は不変。
- 同一Kling 4.5モデルIDのreference_to_videoのみ専用endpoint・明示flag。利用者の本人確認→対応入力/所有画像検証→支払資格→既存共通安全確認→実price確認→予約→専用控除→WaveSpeed POST→従来の履歴/失敗返還。別ユーザーの画像URLや未対応入力、料金増加時は生成/控除なし。新規添付の既存隔離・安全確認を経た所有者別公開パスで確認。旧画像は選択後の再添付が必要。既存text/image/4.0/2.6/Motionにはこの分岐を適用しない。
- モバイルUIは現行参照タブの最大9枚・標準比率/自動と既存45秒/480p・1080pを利用、警告文・プレビュー生成禁止・無料対象外を表示。料金は既存API設定から同一式。既存モデル、既存テーブル、既存プランの変更なし。
- 検証: 対象Node 303/303、PGlite隔離DB4/4（無料利用拒否/既存2.6分離・所有者・権限・失敗返還）、ビルドとdiff check合格。generation-control全14件中12合格、2既存失敗は変更なし基準mainでも同一（api/storyboard-prompt.jsの停止チェック順序）。スマホ実ブラウザ用テスト追加済みだがシステムChromium不在・インストールURL403のため未実施。認証済み実機、Pina契約price、自動照合、専用RPC本番適用、Vercel Preview/本番未確認。
- 公開フラグ KLING45_REFERENCE_ENABLED は明示trueかつ該当Git本番mainのみ。指定Preview分岐 codex/kling45-reference は閲覧のみ。scripts/check-kling45-reference-pricing.js は生成せず既存認証キーで12件の価格照合に限定。鍵は実行環境にないため未実行。公開前に取扱条件・実価格・実DBでのRPC/ロック/権限・Previewを検証し、明示承認を得る。コミット・プッシュ・マージ・実生成・課金・本番変更なし。
- 別候補MAGIXXはWaveSpeed新公開のテキスト/画像/参照APIを確認。360p〜4K、テキスト/参照4〜30秒、画像4〜15秒。公開価格はテキスト/参照720p$0.07/s、1080p$0.08/s、画像は1080p$0.09/s・4K$0.22/s。参照画像$0.015/枚、動画は入力秒数にも課金（各最低2秒、合計最大30秒、切り上げ）。https://wavespeed.ai/models/wavespeed-ai/magixx/text-to-video と https://wavespeed.ai/models/wavespeed-ai/magixx/image-to-video と https://wavespeed.ai/models/wavespeed-ai/magixx/reference-to-video 。参照添付・尺による別価格と実契約確認が必要。Kling優先、MAGIXXは未実装。MAGI-2.5は https://wavespeed.ai/magi-2-5-api で依然未提供。Wan3.0は8月公開済のため新規発表ではない。
- 12/30 本番までの承認受領。専用Previewブランチのビルド時に公開素材で12件の実価格照合のみ実行し、価格一致と採算範囲をログへ記録（割引・認証情報・実利用者データは出力しない）。本番/その他ブランチのビルドでは全件スキップ。別途、無資格のGitHub fixtureジョブで実PostgreSQLとスマホChromiumを検証。全ゲート成功と専用RPCの適用確認までmainへのマージを実行しない。本番では明示falseを停止スイッチとし、該当リポジトリmain以外では常に無効。

## 2026-12-30 22:46 JST — 流入元・集客分析（ローカル候補）
- 流入元別の登録・利用・購入を確認する機能。導入前の登録データには流入元記録がないため推定・バックフィルは不可。識別用UTMがない広告リンクは通常SNS流入と区別できない。
- 変更原因・箇所：登録と初回利用の関係を管理者が確認できなかったため、ホーム/料金/ログイン/生成画面に独立の `acquisition.js` を読み込み。初回ページのUTMと参照元を閉じた14分類に変換し、同一タブ限定で保持。広告タグ付のInstagram等と無タグSNSを明確に分離。訪問イベントは日・分類別の匿名合計のみ。IP、参照URL、click ID、永続IDは計測テーブルに保存しない。DNT/GPCで計測停止。第三者送信なし。新規登録時のみ既存の `birth_date`・招待コード・CAPTCHAを保ったまま、分類1項目をmetadataに追加（マーケ分析のみ、本人確認・資格・料金条件には使用しない）。過去は不明扱い・バックフィルなし。登録・生成・決済の正常系を計測失敗で止めない。
- 新規API `acquisition-visit` は本番の正規同一origin POST限定、分類1項目、cookie送信なし、Previewは無書込み。日・分類の固定行と上限100,000件でDB容量を限定（不正カウント完全防止は未達、訪問は参考値/ユニーク人数ではない）。新規SQL `20261230134558_pina_acquisition_analytics.sql` は非公開schema＋RLS＋service_roleのみ、auth.usersへのサービスロールSELECT権限付与はせず、privateの限定集計関数をservice_role限定ラッパーから呼ぶ。anon/authenticatedに実行権限なし。管理者専用 `admin-acquisition` は確認済みトークン、管理者の既定メールとprofilesのrole/emailを全て検証して集計値のみ返す。個人メール、ユーザーID、原URL、購入IDをレスポンスへ返さない。
- dashboard「流入元・集客分析」今日/7/30日、訪問（参考）、登録者、確認済み、初回生成受付/完了、購入者数。登録者は選択期間、以後の実績は現在まで。通常生成とH3 Liveの重複は人単位で集計、動画編集は対象外。付与済み有料台帳のみ、同じ人の複数購入は1人、保留・無償は除外。広告費/利益/確実な帰属は出さない。既存管理者DB読み込み・通知・課金・生成ロジック不変。既存のサービスクライアントと管理者認可を再利用し、設定値の重複や個人情報の新規ハードコードなし。privacy.htmlへ最小限の明示を追加。
- 確認方法：Node 168/168（追加28、既存管理・認証・招待・価格・購入UI・透かし）、隔離PGlite 19/19（JST期間、重複排除、未知源、H3、決済保留除外、権限制限、上限）、Chromium合成モバイル390px/PC1280pxのカードと期間切替、同タブUTM→ログイン維持の3シナリオ合格。npm build、diff check。外部API実生成・実決済なし。ユーザー情報・実広告設定・本番DB未変更。
- 残り：明示承認後にcommit/push、Previewモバイルと実DB権限の読み取り検証、隔離PostgreSQLにてSQLを確認した後、本番migrationとマージ、公開APIの未認証401・匿名直アクセス不可・実ページ配信を確認する。計測開始以後のみ利用可能。広告リンクのUTMは今後の新規広告/SNSに設定、現在実行中の広告は変更しない。訪問は参考であり自己申告UTM分類/回避・ブラウザ制限や広告タグ未付与などにより厳密な成果帰属とはならない。

## 2026-12-30 — 最新モデルの発見・選択導線（ローカル検証）
- 課題：新モデルの利用可否は生成ページの設定を開くまで分かりにくい。ホームの既存ヒーロー下に、最新モデル紹介・今すぐ試す導線・利用可能モデル一覧を追加。Seedance 2.6/Flash、Kling 4.5/4.0は既存公開設定のvalidなフラグと料金で表示を制御。無効・viewOnly・取得失敗は最新モデルとして宣伝しない。旧4モデルは既存セレクトから確認したもののみ。H3 Max/モーションは専用機能として区別。バナー画像は新規のオリジナルコンセプト画像で、モデルによる実生成例ではないと明記。4K/1080pの対象プランと無料クレジット不可条件を案内、無制限・割引・未確認料金の宣伝なし。
- 生成画面には小型注目バナーと利用可能モデルチップを追加。ホームの明示選択は許可済みモデルキーのみ30分の同一タブintentとして保持し、既存認証の確認後、対応するモード・実際の有効なselect optionのみ選択。モーション・動画編集・非対応モードでは選択不可。入力本文、参照素材、履歴、認証リダイレクト、生成・課金・見積・返金APIは変更しない。既存のモデルchangeハンドラー・画質制約をそのまま通し、設定を表示するだけで生成自動開始しない。
- 確認：Node214/214（新規9＋既存モデル、モーション、料金、履歴、流入元）、Chromium合成3/3（390px/1280px、ホーム→生成選択・下書き維持、モード別Kling 4.0、無効モデル非表示）、npm build、diff check合格。画像WebPは約116KB、モバイル横はみ出しなし。本番・Preview・実ユーザーの選択は未確認、実生成・決済・DB変更なし。
- 残り：明示承認後にcommit/push、Previewビルド・モックブラウザ検証、本番公開設定とHTML/assetの一致を確認。以後新モデル追加時は既存の価格/利用条件と同時に発見導線のカタログも更新する。

## 2026-12-31 — 広告から最初の動画へ（500円バナー）

- らん承認済みのモックに従い、トップの「生成をはじめる」を既存カードと統一した単色バナーに変更。月額契約なし・100クレジット500円から・動画を作る・装飾用の映画風画像。Seedance 2.0 Fast（480p・5秒）20cr/100円相当を明示。価格・課金処理変更なし。
- 同じタブの30分以内のstarter intentに限定し、固定URLからSeedance 2.0 Fast/480p/5秒/9:16を既存フォームで選択。通常モデル選択には既存の挙動を維持、MCPのログイン戻り先を優先。認証済みの通常ログイン後は固定生成URLに戻る。新規登録確認メールの既存プロフィールへの戻り先は維持。既存の猫カード等の「イメージ画像」表記を除去。
- APIの既存480p料金関数20crおよびStripe既存100cr/500円を照合。認証・課金・生成・履歴・決済は変更せず、バナーを押すことによる購入/生成はなし。実メール確認/実ログイン/実課金/実生成は未実施。
- ベース83c0e9b。ローカルNode 274/275合格、唯一の失敗は修正前も同じ（standalone-credit-checkout.test.js:92、pricing.htmlに「動画編集」表記なし。pricing.html無変更）。隔離Chromium 320/390/1280px＋無効configの4シナリオ合格。build、diff、パッチ適用チェック合格。
- 15:18 JST らんからcommit/push/Preview検証後本番反映の明示承認。ブランチ限定CIで既存失敗1件のみ対象外として新規回帰を確認し、Previewビルド・本番の配信内容を照合する。

## 2026-12-31 16:05 JST — 生成ページのモデル紹介重複を解消
- らんの指示に従い生成ページ上部の紹介バナーとモデルチップを除去。モデルselectは元の設定内のみに維持。入力・作成までの視認性を改善。ホームの最新モデル一覧と500円バナーは不変。
- ホームの明示的なモデル選択は既存のconfig・モード・有効option確認後、既存select changeを通す。特定モデルリンクでは設定を展開、500円スターターはFast/480p/5秒/9:16を選択して設定を閉じる。手動選択は保留intentを解除。既存の作成ボタン、モード切替、生成API、料金、認証、履歴は変更なし。
- Node261/261、隔離Chromium4シナリオ（320/390/1280px、非公開モデル設定）、静的ビルド、diff check合格。既知の既存checkoutコピー失敗のみ厳密に照合する専用CI。実ユーザーのログイン・生成・決済なし。16:05 JST 明示承認済み、Preview/CI確認後本番へ。

## 2026-12-31 17:42 JST — 500円バナーの購入導線を修正
- らんの指摘どおり、100クレジット500円のバナーは既存pricing.html#credit（単体クレジット）へ遷移する。ボタン名を「クレジットを購入」に変更し、バナーから生成intentを作成しない。
- 最新モデルCTAによる生成画面選択、旧スターターURL互換、既存価格・決済・認証・生成APIは変更なし。価格表示画面で100cr ¥500、選択済みクレジットタブ、5パックを確認。購入ボタンを押すまで決済POSTなし。
- 17:42 JST 明示承認。Node262/262、Chromium隔離4シナリオ（320/390/1280、公開config無効）、buildとdiff check合格。既存checkoutコピー不一致は同じ専用CIで厳密照合。実ログイン・実購入・実生成は実施せず。

## 2026-12-31 18:47 JST — Seedance 2.0 参考画像の拒否理由を明確にする
- 観測：18:21のリファレンス（720p/15秒）で、OpenRouterのHTTP400「input image ... may contain real person」。生成受付前の拒否で、285cr控除と285cr返還を台帳で確認。通常の掃除シーンを禁止したと断定せず、提供元による実在人物の可能性判定と説明する。
- generate-prod.html：Seedance 2.0/Fastのcontent_policyかつOpenRouter400で、明示的なプライバシーエラーコードまたは対応するエラー文言に限定して、日本語の固定文に変換。実写風AIキャラクターも拒否されうることを案内し、入力見直しボタンで既存の入力復元を利用。自動再試行なし。返金表示は従来の返金確認値を使用し、他のエラーは従来どおり。提供元の安全判定、API、正常時の受付→ポーリング→完了、料金・返金処理は変更なし。
- ローカルNode 287/287、隔離モバイルChromiumの拒否カード表示、静的ビルド、diff check合格。実生成・実決済なし。18:47 JST 明示承認を受け、専用CIとPreviewの結果を確認して本番反映する。

## 2026-12-31 19:24 JST — Seedream 5.5 新規架空キャラクター運営者試行（ローカル候補）
- 19:22 JST の再試行も OpenRouter 側の人物画像判定で受付前拒否、285cr控除・285cr返還を確認済み。提供元が公式に対応する新規架空人物画像の作成を独立の2段階の操作として試作。既存の拒否済み画像・実在人物の入力や編集・提供元判定の解除、他モデルへの自動再送は行わない。
- 公式同一OpenRouter/BytePlusアカウント条件、未加工の提供元画像利用： https://www.openrouter.ai/docs/cookbook/video-generation/reference-to-video 。画像 API https://openrouter.ai/docs/api/api-reference/images/generate-an-image 。公開カタログGETでSeedream 5.5・1K・JPEG・16:9・1枚・標準価格$0.02確認（1ドル180円なら約3.6円、実原価・実アカウントのルーティングと動画受付は未確認。BYOK時は条件が異なる）。
- 運営者専用の明示URLで通常画面に追加。APIは本番main＋明示有効化＋設定された運営者UUID＋メール一致・admin role・既存確認済み認証で限定。初期状態OFF。生成前に原価表示、架空人物の新規作成の同意、既存停止制御・テキスト安全確認、最新公開価格一致、1日1件のDB予約を確認。画像生成は運営費（利用者クレジット消費なし）、画像の安全確認を経て原本とハッシュを照合するメタデータのみ保存。元画像は画面のメモリのみ・有効1時間。費用情報が返らなければ精算待ち。未知の通信結果では自動再試行しない。
- 画像確認後、別の明示ボタンでSeedance 2.0の既存動画受付（16:9/720p/15秒/285cr）。サーバーは作成履歴・本人・原本ハッシュ・有効期限、他参照素材が混在しないことを確認し、原本の画像安全確認と既存動画プロンプトの安全確認を実行してから既存reserve/debit/provider/polling/refundに進む。提供元が拒否した場合は従来の拒否/返金を利用。通常のユーザー入力・他モデル・料金・認証・決済・安全判定条件は不変。通常画面への宣伝はしない。
- 検証：Node 334/336（2既存失敗は変更前にも同じ tests/generation-control.test.js、storyboard-prompt.jsの停止チェック順序。新規・既存正常系は合格）、専用ブラウザ3シナリオ（通常/権限なし/運営者2段階）、既存生成ブラウザ4シナリオ、隔離PGliteの1日枠と権限・作成履歴チェック、静的build・diff check合格。すべてモック・隔離、実画像/実動画生成・決済・本番DB/環境設定変更なし。
- 次：承認後にcommit/pushし、Preview/CI、隔離PostgreSQLと本番DB権限・設定を確認。新テーブル案はdocs/sqlに未適用。提供元の契約/同アカウントを確認し、運営者限定の本番フラグを有効化する。実際に画像生成/動画化できるかは運営者の明示操作で検証後に判断。一般ユーザー提供は別途価格・原子課金・実費照合の設計と承認が必要。
- 19:35 JST らんの明示承認を受け、運営者限定の本番反映まで進める。専用CIに既存生成・認証・価格・安全確認・合成ブラウザ・隔離DB検証を追加。実生成テストは実行しない。本番の有効化は運営者のみ、一般公開OFF。
- 本番環境設定の直接操作はVercel連携がプロジェクト404、ブラウザも再認証要求のため、同等の運営者専用スイッチをサービスロール限定の専用DB制御テーブルへ変更。既存の本番main条件は必須、行なし／OFF／別UUID／非adminは拒否。DB制御の有効化は最終本番配信確認後のみ。外部送信直前の再確認と既存緊急停止の返金経路も維持。Vercelの認証・保護設定は変更しない。
- PRのレビュー指摘を確認し、生成受付前に明示拒否される既存生成中409とクールダウン429のみ、画像を保持して待機後の手動再試行を可能にした。受理済みまたは不明な失敗の再送は解除せず、自動再送なし。合成ブラウザで両方の再試行・不明結果ロックを検証済み。DBは2テーブルを作成し、RLSとanon/authenticated拒否・service_role限定を確認、制御行なし（OFF）。

## 2026-12-31 19:56 JST — 有料限定クレジット残高表示（ローカル候補）
- らんの画面でKling 4.5 Previewリファレンス15秒/480p/225crに対し現在0cr、マイページ3628crと表示。DBの内訳は無料・運営付与3628、購入0、サブスク付与0。4.5リファレンスの既存有料限定判定自体は正常。「現在0」と表示する前段と402応答のpaidOnly引数漏れが誤解を生んだ。
- generate-prod.html：有料限定リファレンスの残高読取時に同一行から総残高を取得し、必要・総残高・対象有料残高・不足を別表示、無料/運営付与分は対象外と明記。サーバー402でもpaid-onlyを維持しサーバーの有料残高を優先。読取失敗時は不明であり0と断定せず。普通の生成の残高・料金・受付・課金・返還、2.6独自見積、既存有料限定SQL、管理者付与権限は変更なし。4.5の解像度見出しも非サブスク480pへ是正。
- profile.html：総残高の見出しと無料・運営付与分、サブスク付与分、購入分を分け、モデルと期限により利用可否が異なることを注記。既存合計値・プラン・認証・決済変更なし。
- Node 109/109、隔離Chromium既存4＋残高/プロフィール2カード、静的build、diff check。実生成、購入、DB・残高変更なし。明示承認待ち。
- 20:02 JST らんの明示承認済み。専用CIで既存生成・認証・料金・運営者試行・モバイル残高表示を検証し、Preview確認後本番配信を照合する。

## 2026-12-31 20:03 JST — 管理者アカウントのみ付与クレジットで公開済みモデルを利用（ローカル候補）
- らんから管理者アカウントを全モデル利用可能にする明示指示。確認済みの運営者本人（管理者メール・UUIDのDB専用制御行・admin role・有効アカウント）に限定し、現在の付与3628crをKling 4.5リファレンスとSeedance 2.6/Flashでも消費可能にする。既存の有効Premiumプランを変更しない。通常ユーザーの無料不可・料金・サブスク・解像度・透かし・外部提供元の制限、未公開モデルの停止設定は変更しない。
- 本番mainのみ・サービスロール限定制御・初期OFF。認証確認済みの本人・DB制御・役割・メールの照合を通した場合のみAPIの見積/生成時に付与残高を利用、UIへ認証済みの本人限定フラグと2.6対象残高を返す。4.5の有料残高制限表示は一般のみ、運営者に付与利用可能と表示。価格確定・参照所有者・安全確認・制限・停止制御は既存のまま。前段、サーバー402、2.6再見積の動作も分離。
- docs/sql/owner-model-credit-draft.sql 未適用：独立のサービスロール専用制御テーブル、管理者限定RPC。DBで本人・有効役割・対象モデル・状態・実際の価格・サーバー設定フラグを確認し既存atomic free debitへ委譲（全額の実残高控除、同一taskの二重控除防止、既存free/sub/purchased台帳、購入リスクチェック、既存返金）。2.6は既存paid claimを変更せず、同等チェック＋指定運営者のfree台帳も認める専用claimを追加。1回だけprovider POST、同じリンク・復旧・返金経路を通る。停止/権限確認直前失敗時に既存返金を実施し、再送なし。公開モデルを他の提供元に自動切替しない。
- 現行本番のfree debit・paid claim・refund RPC、service_roleのみ実行可能を読取確認。一般クレジット・台帳・残高・プランの本番変更なし。
- Node 356/356合格（旧2.6復旧テストのモックを最新実装に適合させ、既存正常系および新しいowner 4.5/2.6の証跡・API・UIを再検証）。隔離PGlite：OFF/別ユーザー/誤料金/未マーク拒否、4.5 225cr free控除・同一タスク再控除なし・正確返還、2.6 180cr free控除・通常paid claim拒否・owner claim一度のみ・正確返還、一般権限拒否。Chromium既存4・マイページ/残高・運営者キャラクター試行、build/diff check合格。実生成・課金・DB変更なし。明示承認後にPreview/CI・DB制御OFFのまま適用、権限確認、本番配信一致後に管理者1名だけ有効化予定。

- 2026-12-31 20:13 JST: owner approved commit/push, Preview verification and owner-only production rollout. No generation or new credits authorized.

### 2026-12-31 23:49 JST — Seedance 2.6 generation UI
- Owner reported a disabled quote button and explicit image reattachment notice. Production read-only checks confirmed owner access and 3,403 credits, and 2.6-specific reupload arrived; no new generation observed at the initial check. Live provider quote response is not yet verified.
- Replace normal two-click quote/start with debounced, read-only automatic quote (12s timeout, stale-input guard, no charge); only the explicit create click starts generation after exact credits are shown. Failed quotes remain retryable. Owner-only wording removed from routine Seedance/Kling generation screen; server entitlements, upload ownership, provider price checks, debit/refund/recovery unchanged.

### 2027-01-01 00:00 JST — Seedance 2.6 price/button and pre-reservation failure follow-up
- Live PR #343 returned 525cr from server, but the two legacy scripts independently overwrote the button to the old 285cr estimate. The actual submitted amount remains the exact quote. Both scripts now defer 2.6/Flash to the page's exact quote handler; script versions bumped. Ordinary models and safety checks are unchanged.
- Production DB request at 23:58:29 JST closed without reservation, no debit, 3,403 available. Supabase logs show generation control and owner lookup success, then an OpenAI image downloader HTTP 200 before recovery, no reserve or moderation block insert. Exact downstream error not available from Vercel log connector. Add one retry of only transient moderation transport errors (no reclassification of flagged results), correct pre-reservation refusal/failure messaging, retain idempotent recovery. Confirmed accepted jobs use existing standard progress UI.
- Tests: real shipped browser scripts loaded and owner 15s720p 525cr remains exact even after delayed callbacks; accepted job displays normal progress, simulated moderation 503 verifies closure and no charge. Other plan/Flash/outage/retry cases pass. Targeted 153 unit tests, 7 recovery UI tests and build pass. No real charged generation performed. Actual cause of service failure still requires real error evidence.

### 2027-01-01 00:12 JST — common moderation transport reliability
- Owner saw Seedance 2.5 safety-check unavailable before task reservation. At 00:12:49 a subsequent request was accepted by WaveSpeed; 495cr was debited exactly once for that new processing task. Earlier failed screenshot did not create a task or debit. DB status and Supabase access logs show image downloader HTTP200; precise upstream error is not yet available from Vercel connector.
- Apply existing 2.6 bounded retry to all ordinary video-start modes using the shared handler. Retry only unavailable transport (network/timeout/429 transient except known hard quota/5xx), once after 500 ms, identical input. Policy decisions and fail-closed behavior unchanged. Add read-only sanitized category counts to existing OIDC Vercel operations workflow for debugging without raw diagnostic messages.
- Focused 99 tests pass (incl. 2.5 reference 15s720p 495cr, one deduction/provider call and retry parameter); 3 old generation-control source assertions also fail on unchanged HEAD, no new failures. Build, workflow YAML and category-only output fixture pass. No actual test generation performed. User approval needed before commit/push.

### 2027-01-01 — verified moderation transport root cause (candidate, not deployed)
- Read-only Vercel OIDC log evidence from PRs #345/#346: 6 HTTP400 invalid_request_error records, all 6 download-failure reasons; no 429/401/403/5xx or image format/size/schema rejection in those matched records. Supabase downloader GET HTTP200 did not mean its downstream moderation request succeeded. This was not an ordinary content-policy rejection. Main df9dae8 contains diagnostics only.
- Candidate sends the exact already-owned image bytes to the same moderator, using server-controlled origin/bucket/path and bounded downloads. Upload moderation checks the private object bytes before promoting the identical bytes; generation preflight checks exact public owned references before task/credit reservation. No safety decision, provider routing, quote, debit, refund, or user entitlement bypass. Temporary local download failures still require the original URL moderation; genuine invalid/oversized bytes fail closed.
- Added Preview-only probe for normal synthetic PNG, ~19.66 MB PNG (~26.22 MB encoded), and preflight with both references. It exercises the actual moderation endpoint only if Preview has its key; the storage GETs are simulated with synthetic fixtures, no real user images, no database writes or video generation. Probe must be explicitly verified in Preview, not inferred from Ready. Locally mocked provider confirms unchanged full bytes, bounded per-image requests, two distinct references, exact checked counts and branch guard.
- 141 prior local focused tests; 76 focused tests rerun after expanding the probe, and build; actual Preview/key/provider result remains unverified. Existing root-cause fix awaiting explicit commit/push/Preview/production authorization.
- Campaign reporting caveat: acquisition analytics counts provider-accepted/completed first jobs for new non-admin registrations, not attempts blocked at pricing or moderation. Zero starts cannot establish zero attempts. JST-day visit totals are not necessarily exact campaign-window counts. Do not attribute absent new signups to a downstream generation failure or infer creative performance from these numbers alone.

- 2027-01-02 08:40 JST: 運営者承認を受けて対象差分を復元。対象Previewではキー未設定を成功扱いにせずビルド停止するよう実API確認を厳格化。既存本番・他ブランチは同プローブ対象外。

- 2027-01-02: Previewの成功が実プローブ成功を意味するよう、Vercel buildCommandでのみビルド環境・Gitブランチ識別情報の欠落をエラー化。公式vercel.json buildCommandがダッシュボードのコマンドを上書きする仕様に従う。通常のnpm run buildは影響なし。

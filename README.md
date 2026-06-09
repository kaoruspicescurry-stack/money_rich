# money_rich: お金持ちになれる人の特徴 YouTube動画構成案プロジェクト

本プロジェクトは、`content-pipeline` スキルを活用して、YouTube上の人気動画と視聴者コメントをNotebookLM等で横断分析し、高い視聴維持率とコメントエンゲージメントを誇るYouTube構成案を自動生成したパッケージです。

## プロジェクト概要

- **テーマ**: お金持ちになれる人の特徴
- **手法**:
  1. YouTube Data API v3 による視聴者コメント抽出（4動画、各最大200件）
  2. NotebookLM による視聴者インサイト（心理クラスター）の抽出
  3. NotebookLM による参考動画のトランスクリプト逆解析（論理構成・技法分析）
  4. 視聴者心理と動画構成テクニックのハイブリッド統合による「一発構成案」の生成

## 参考動画リンク一覧

1. [【再放送】【事実】お金持ちになれる人となれない人の決定的な違い【お金の勉強　初級編】（アニメ動画）：第7回](https://youtu.be/dD5RLiBDBV0) (両学長 リベラルアーツ大学)
2. [9割が知らない実は賢いお金持ちの特徴12選](https://youtu.be/bYSpH38fnzM) (笑うおカネには福来たる)
3. [金持ちが庶民に絶対教えない金儲けの常識9選](https://youtu.be/R0FGaNhmsDg) (笑うおカネには福来たる)
4. [2025年、もうお金には困らなくなる！お金持ちになる驚愕の方法、こんなの知りませんでした・・。『親子で学ぶ　どうしたらお金持ちになれるの？』](https://youtu.be/Dn17xegzUrY) (学識サロン)

## 成果物ファイル構成

| ファイル名 | 説明 |
|---|---|
| [README.md](README.md) | 本書。プロジェクト概要とファイル説明 |
| [money_rich_構成案.md](money_rich_構成案.md) | 最終的に生成されたタイトル・サムネ案・パートごとの詳細構成案 |
| [money_rich_pipeline_report.md](money_rich_pipeline_report.md) | 各ステージのメタデータ、NotebookLMの実行結果をまとめたレポート |
| [③_視聴者インサイト分析.md](③_視聴者インサイト分析.md) | 視聴者コメントから抽出された心理クラスター（全文） |
| [④_動画の逆解析.md](④_動画の逆解析.md) | 参考動画の論理構造、最初の30秒のフック、技法の逆解析結果（全文） |
| [comments_raw.md](comments_raw.md) | API経由で取得されたYouTubeコメントの生データ |
| [fetch_comments.sh](fetch_comments.sh) | コメント取得に使用したシェルスクリプト |
| [fetch-youtube-comments.mjs](fetch-youtube-comments.mjs) | コメント取得スクリプトの依存ノードスクリプト |

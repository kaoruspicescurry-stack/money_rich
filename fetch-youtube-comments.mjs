/**
 * YouTube コメント取得ツール（Node.js版）
 * スプシツールの Apps Script を Node.js に移植＋改良
 * 
 * 使い方:
 *   node fetch-youtube-comments.mjs <動画ID> [動画ID2 ...] [--top N] [--min-likes N]
 * 
 * オプション:
 *   --top N        いいね数上位N件だけ出力（デフォルト: 全件）
 *   --min-likes N  いいね数がN以上のコメントだけ出力（デフォルト: 0）
 *   --output FILE  出力ファイルパス（デフォルト: stdout）
 *   --format FMT   出力形式: markdown | json | csv（デフォルト: markdown）
 * 
 * 環境変数:
 *   YOUTUBE_API_KEY  YouTube Data API v3 のAPIキー（必須）
 * 
 * 例:
 *   node fetch-youtube-comments.mjs dQw4w9WgXcQ --top 30 --min-likes 5
 *   node fetch-youtube-comments.mjs id1 id2 id3 --top 50 --output comments.md
 */

import fs from 'fs';

// ─── 設定 ───────────────────────────────────────
const API_BASE = 'https://www.googleapis.com/youtube/v3';
const MAX_RESULTS_PER_PAGE = 100; // API最大値
const YOUTUBE_VIDEO_URL = 'https://www.youtube.com/watch?v=';

// ─── APIキー取得 ─────────────────────────────────
function getApiKey() {
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) {
        console.error('エラー: 環境変数 YOUTUBE_API_KEY を設定してください');
        process.exit(1);
    }
    return key;
}

// ─── 引数パース ──────────────────────────────────
function parseArgs(args) {
    const videoIds = [];
    let top = Infinity;
    let minLikes = 0;
    let output = null;
    let format = 'markdown';

    let i = 0;
    while (i < args.length) {
        switch (args[i]) {
            case '--top':
                top = parseInt(args[++i], 10);
                break;
            case '--min-likes':
                minLikes = parseInt(args[++i], 10);
                break;
            case '--output':
                output = args[++i];
                break;
            case '--format':
                format = args[++i];
                break;
            default:
                // 動画IDまたはURLから動画IDを抽出
                videoIds.push(extractVideoId(args[i]));
                break;
        }
        i++;
    }

    if (videoIds.length === 0) {
        console.error('エラー: 動画IDまたはURLを1つ以上指定してください');
        console.error('使い方: node fetch-youtube-comments.mjs <動画ID> [--top N] [--min-likes N]');
        process.exit(1);
    }

    return { videoIds, top, minLikes, output, format };
}

// ─── 動画IDの抽出（URLからでもIDでもOK）────────────
function extractVideoId(input) {
    // フルURL: https://www.youtube.com/watch?v=XXXXXXXXXXX
    const urlMatch = input.match(/[?&]v=([0-9a-zA-Z_-]{11})/);
    if (urlMatch) return urlMatch[1];

    // 短縮URL: https://youtu.be/XXXXXXXXXXX
    const shortMatch = input.match(/youtu\.be\/([0-9a-zA-Z_-]{11})/);
    if (shortMatch) return shortMatch[1];

    // そのまま動画ID（11文字）
    if (/^[0-9a-zA-Z_-]{11}$/.test(input)) return input;

    console.error(`警告: "${input}" は有効な動画IDではない可能性があります。そのまま使用します。`);
    return input;
}

// ─── YouTube Data API 呼び出し ──────────────────
async function apiFetch(endpoint, params) {
    const url = new URL(`${API_BASE}/${endpoint}`);
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, value);
        }
    }

    const res = await fetch(url.toString());
    if (!res.ok) {
        const error = await res.text();
        throw new Error(`API エラー (${res.status}): ${error}`);
    }
    return res.json();
}

// ─── 動画情報の取得 ──────────────────────────────
async function fetchVideoData(apiKey, videoIds) {
    const data = await apiFetch('videos', {
        key: apiKey,
        part: 'id,snippet,statistics,contentDetails',
        id: videoIds.join(','),
    });

    return (data.items || []).map(item => ({
        id: item.id,
        title: item.snippet.title || '',
        channelTitle: item.snippet.channelTitle || '',
        publishedAt: item.snippet.publishedAt || '',
        description: item.snippet.description || '',
        thumbnailUrl: item.snippet.thumbnails?.default?.url || '',
        viewCount: Number(item.statistics.viewCount) || 0,
        likeCount: Number(item.statistics.likeCount) || 0,
        commentCount: Number(item.statistics.commentCount) || 0,
        duration: formatDuration(item.contentDetails.duration || ''),
        url: YOUTUBE_VIDEO_URL + item.id,
    }));
}

// ─── コメントの取得（全ページネーション）──────────
async function fetchComments(apiKey, videoId) {
    const comments = [];
    let pageToken = '';

    while (true) {
        const data = await apiFetch('commentThreads', {
            key: apiKey,
            part: 'snippet',
            videoId: videoId,
            maxResults: MAX_RESULTS_PER_PAGE,
            textFormat: 'plainText',
            pageToken: pageToken || undefined,
        });

        for (const item of (data.items || [])) {
            const snippet = item.snippet.topLevelComment.snippet;
            comments.push({
                author: snippet.authorDisplayName || '',
                authorChannelUrl: snippet.authorChannelUrl || '',
                authorProfileImageUrl: snippet.authorProfileImageUrl || '',
                publishedAt: snippet.publishedAt || '',
                text: snippet.textDisplay || '',
                likeCount: Number(snippet.likeCount) || 0,
            });
        }

        pageToken = data.nextPageToken || '';
        if (!pageToken) break;

        // レート制限対策: 少し待つ
        await new Promise(r => setTimeout(r, 100));
    }

    return comments;
}

// ─── ISO 8601 → HH:MM:SS ────────────────────────
function formatDuration(duration) {
    const matches = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!matches) return duration;
    const h = (matches[1] || '0').padStart(2, '0');
    const m = (matches[2] || '0').padStart(2, '0');
    const s = (matches[3] || '0').padStart(2, '0');
    return `${h}:${m}:${s}`;
}

// ─── Markdown 出力 ───────────────────────────────
function toMarkdown(videoDataList, commentsByVideo, options) {
    const lines = [];
    lines.push('# YouTube コメント分析データ\n');
    lines.push(`取得日時: ${new Date().toLocaleString('ja-JP')}\n`);

    for (const video of videoDataList) {
        lines.push(`---\n`);
        lines.push(`## ${video.title}\n`);
        lines.push(`| 項目 | 値 |`);
        lines.push(`|------|------|`);
        lines.push(`| チャンネル | ${video.channelTitle} |`);
        lines.push(`| 公開日 | ${new Date(video.publishedAt).toLocaleDateString('ja-JP')} |`);
        lines.push(`| 再生回数 | ${video.viewCount.toLocaleString()} |`);
        lines.push(`| いいね数 | ${video.likeCount.toLocaleString()} |`);
        lines.push(`| コメント数 | ${video.commentCount.toLocaleString()} |`);
        lines.push(`| 動画時間 | ${video.duration} |`);
        lines.push(`| URL | ${video.url} |`);
        lines.push('');

        const comments = commentsByVideo[video.id] || [];
        lines.push(`### コメント（${comments.length}件）\n`);

        for (let i = 0; i < comments.length; i++) {
            const c = comments[i];
            lines.push(`**${i + 1}. ${c.author}**（👍 ${c.likeCount}）`);
            // コメント本文（改行を保持しつつインデント）
            const textLines = c.text.split('\n').map(l => `> ${l}`).join('\n');
            lines.push(textLines);
            lines.push('');
        }
    }

    return lines.join('\n');
}

// ─── JSON 出力 ───────────────────────────────────
function toJSON(videoDataList, commentsByVideo) {
    return JSON.stringify({ videos: videoDataList, comments: commentsByVideo }, null, 2);
}

// ─── CSV 出力 ────────────────────────────────────
function toCSV(videoDataList, commentsByVideo) {
    const rows = [];
    rows.push(['動画ID', '動画タイトル', 'コメント投稿者', 'いいね数', '投稿日', 'コメント本文'].join(','));

    for (const video of videoDataList) {
        const comments = commentsByVideo[video.id] || [];
        for (const c of comments) {
            rows.push([
                video.id,
                `"${video.title.replace(/"/g, '""')}"`,
                `"${c.author.replace(/"/g, '""')}"`,
                c.likeCount,
                c.publishedAt,
                `"${c.text.replace(/"/g, '""').replace(/\n/g, ' ')}"`,
            ].join(','));
        }
    }

    return rows.join('\n');
}

// ─── メイン処理 ──────────────────────────────────
async function main() {
    const args = process.argv.slice(2);
    const { videoIds, top, minLikes, output, format } = parseArgs(args);
    const apiKey = getApiKey();

    console.error(`🎬 動画 ${videoIds.length} 本のコメントを取得中...`);

    // 動画情報の取得
    const videoDataList = await fetchVideoData(apiKey, videoIds);
    console.error(`✅ 動画情報取得完了: ${videoDataList.map(v => v.title).join(', ')}`);

    // 各動画のコメント取得
    const commentsByVideo = {};
    for (const video of videoDataList) {
        console.error(`💬 コメント取得中: ${video.title}...`);
        let comments = await fetchComments(apiKey, video.id);
        console.error(`   → ${comments.length} 件取得`);

        // フィルタリング: いいね数
        if (minLikes > 0) {
            comments = comments.filter(c => c.likeCount >= minLikes);
            console.error(`   → いいね ${minLikes} 以上: ${comments.length} 件`);
        }

        // ソート: いいね数降順
        comments.sort((a, b) => b.likeCount - a.likeCount);

        // 上位N件に絞る
        if (top < Infinity) {
            comments = comments.slice(0, top);
            console.error(`   → 上位 ${top} 件に絞り込み`);
        }

        commentsByVideo[video.id] = comments;
    }

    // 出力生成
    let result;
    switch (format) {
        case 'json':
            result = toJSON(videoDataList, commentsByVideo);
            break;
        case 'csv':
            result = toCSV(videoDataList, commentsByVideo);
            break;
        case 'markdown':
        default:
            result = toMarkdown(videoDataList, commentsByVideo);
            break;
    }

    // 出力
    if (output) {
        fs.writeFileSync(output, result, 'utf-8');
        console.error(`📄 保存完了: ${output}`);
    } else {
        console.log(result);
    }
}

main().catch(err => {
    console.error(`❌ エラー: ${err.message}`);
    process.exit(1);
});

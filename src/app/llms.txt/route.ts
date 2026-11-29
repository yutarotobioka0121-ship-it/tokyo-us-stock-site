import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { getPosts } from '@/lib/notion';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

const BASE_URL = 'https://www.tokyo-us-stock.com';

const STATIC_LLMS_HEADER = `# 東京米国株クラブ (Tokyo US Stock Club) サイト要約

## サイトの目的
東京米国株クラブは、投資初心者向けに「米国株」「新NISA」「S&P500」「高配当ETF」などの長期・積立・分散投資の基礎知識をわかりやすく提供することを目的としたコミュニティおよび情報メディアです。専門用語を極力排除し、知識ゼロからでも安全に資産形成を始められるようサポートしています。

## 対象読者
- 投資や資産運用に興味があるが、何から始めればいいかわからない初心者
- 新NISAを始めたいが、証券口座の選び方や銘柄選びに悩んでいる方
- 米国株（S&P500やETF）に興味がある方
- 少人数で直接質問しながら投資の基礎を学びたい方

## 主要なコンテンツ
1. **セミナー (Seminars)**: 東京（新宿駅周辺・蒲田駅周辺）および神奈川（川崎駅周辺）、またオンライン（Zoom）にて、定員4名までの少人数制の「初心者向け米国株セミナー」や「新NISA初心者セミナー」（対面1,000円・オンライン無料）を定期開催しています。金融商品の販売や勧誘は一切行いません。
2. **キャッシュフローゲーム会**: 「金持ち父さん貧乏父さん」のキャッシュフローゲームを用いた、遊びながらお金の基礎を学ぶ勉強会を開催しています。
3. **初心者ガイド (Knowledge & Blog)**: 「米国株とは」「税金の仕組み・確定申告」「証券口座（特定口座）の選び方」「スクリーニング方法」など、投資を始めるにあたって必要な知識を体系的にまとめたガイドを提供しています。
4. **企業分析・セクター解説**: 米国株の個別銘柄やセクター、ETFの分析記事を多数掲載しています。

## 代表者（とびー）の実績
- 投資歴: 2020年から米国株投資を継続
- 運用実績: 5年で1300%以上
- セミナー受講者の延べ人数: 延べ300名以上
代表の「とびー」は現役の個人投資家であり、自身の経験に基づいた実践的かつ安全な長期投資の手法を伝えています。

## 主要ページ
- 米国株セミナー 日程・申し込み: https://www.tokyo-us-stock.com/seminar
- NISA初心者セミナー: https://www.tokyo-us-stock.com/seminar/nisa
- キャッシュフローゲーム会 日程・申し込み: https://www.tokyo-us-stock.com/seminar/cashflow-game
- キャッシュフローゲーム会の内容: https://www.tokyo-us-stock.com/seminar/cashflow-game/guide
- 個別相談: https://www.tokyo-us-stock.com/seminar/consultation
- 米国株の始め方 完全ガイド: https://www.tokyo-us-stock.com/blog/us-stock-beginners-guide
- 米国株スクリーニングのやり方: https://www.tokyo-us-stock.com/blog/us-stock-screening-guide
- 米国株の税金・確定申告 完全ガイド: https://www.tokyo-us-stock.com/blog/us-stock-tax-complete-guide
- 新NISAのはじめ方: https://www.tokyo-us-stock.com/knowledge/nisa
- 運営代表者プロフィール: https://www.tokyo-us-stock.com/about`;

const getCachedPostsForLlms = unstable_cache(
  async () => getPosts(),
  ['llms-txt-posts'],
  { revalidate: 3600, tags: ['sitemap-posts', 'llms-txt'] }
);

function extractSlugNumber(slug: string): number {
  const m = slug.match(/(\d+)(?!.*\d)/);
  return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
}

export async function GET() {
  let metricLines: string[] = [];

  try {
    const posts = await getCachedPostsForLlms();
    const valuationPosts = posts
      .filter((p) => p.slug.startsWith('valuation-metrics-series-'))
      .sort(
        (a, b) =>
          extractSlugNumber(a.slug) - extractSlugNumber(b.slug) ||
          a.slug.localeCompare(b.slug)
      );
    const marketPosts = posts
      .filter((p) => p.slug.startsWith('market-indicators-series-'))
      .sort(
        (a, b) =>
          extractSlugNumber(a.slug) - extractSlugNumber(b.slug) ||
          a.slug.localeCompare(b.slug)
      );

    metricLines = [...valuationPosts, ...marketPosts].map(
      (p) => `- ${p.title}: ${BASE_URL}/blog/${p.slug}`
    );
  } catch (error) {
    console.error('Failed to generate metrics section for llms.txt:', error);
  }

  const metricsSection = [
    '',
    '## 指標・用語の解説（初心者向け）',
    '米国株の分析に使う指標や用語を、計算式・目安・使い方の例とともに1記事ずつ解説しています。',
    ...metricLines,
    '',
  ].join('\n');

  const body = `${STATIC_LLMS_HEADER}\n${metricsSection}`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}

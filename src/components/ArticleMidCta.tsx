import { ArrowRight } from 'lucide-react';
import CtaTrackLink from '@/components/CtaTrackLink';
import type { SeminarType } from '@/lib/seminar-routing';

export type ArticleMidCtaVariant = 'crash' | 'nisa' | 'default';

/** オンライン参加費の案内文言（参加費ルール変更時に1か所で更新できるよう定数化） */
export const ONLINE_FREE_NOTICE = 'オンラインは無料です。';

interface VariantConfig {
  variant: ArticleMidCtaVariant;
  heading: string;
  body: string;
  buttonLabel: string;
  href: string;
  seminarType: SeminarType;
}

const VARIANT_CONFIG: Record<ArticleMidCtaVariant, VariantConfig> = {
  crash: {
    variant: 'crash',
    heading: '相場が荒れているときこそ、考え方を整理しませんか？',
    body: `少人数の勉強会で、下落時に慌てないための長期投資の考え方を一緒に確認します。${ONLINE_FREE_NOTICE}`,
    buttonLabel: '米国株セミナーの日程を見る',
    href: '/seminar#schedule',
    seminarType: 'us_stock',
  },
  nisa: {
    variant: 'nisa',
    heading: '新NISAの使い方、ひとりで悩んでいませんか？',
    body: `つみたて投資枠・成長投資枠の使い分けや証券口座の選び方を、初心者向けにやさしく解説します。${ONLINE_FREE_NOTICE}`,
    buttonLabel: 'NISA初心者セミナーの日程を見る',
    href: '/seminar/nisa#schedule',
    seminarType: 'nisa',
  },
  default: {
    variant: 'default',
    heading: 'ニュースの読み方を、少人数で学びませんか？',
    body: `米国株の基本から、決算や経済指標のニュースとの付き合い方まで、初心者向けにわかりやすくお話しします。${ONLINE_FREE_NOTICE}`,
    buttonLabel: '米国株セミナーの日程を見る',
    href: '/seminar#schedule',
    seminarType: 'us_stock',
  },
};

const CRASH_KEYWORDS = ['暴落', '急落', '下落', '調整', '含み損', 'crash', 'correction', 'selloff'];
const NISA_KEYWORDS = ['nisa'];

/** 記事タイトルと Slug から案内バリエーションを判定する（相場の急変 → NISA → それ以外） */
export function resolveArticleMidCtaVariant(title: string, slug: string): ArticleMidCtaVariant {
  const combined = `${title || ''} ${slug || ''}`.toLowerCase();

  if (CRASH_KEYWORDS.some((kw) => combined.includes(kw))) {
    return 'crash';
  }
  if (NISA_KEYWORDS.some((kw) => combined.includes(kw))) {
    return 'nisa';
  }
  return 'default';
}

interface ArticleMidCtaProps {
  title: string;
  slug: string;
}

/**
 * ブログ記事本文の途中（2つ目のH2直前）に1回だけ差し込むコンパクトなセミナー案内
 */
export default function ArticleMidCta({ title, slug }: ArticleMidCtaProps) {
  const variant = resolveArticleMidCtaVariant(title, slug);
  const config = VARIANT_CONFIG[variant];

  return (
    <aside
      className="article-mid-cta"
      data-cta-position="article_mid"
      data-cta-variant={config.variant}
      aria-label="セミナーのご案内"
      style={{
        margin: '2rem 0',
        padding: '1.15rem 1.2rem',
        background: 'var(--bg-warm)',
        border: '1px solid rgba(176, 58, 46, 0.2)',
        borderLeft: '4px solid var(--primary)',
        borderRadius: '14px',
        lineHeight: 1.6,
      }}
    >
      <p
        style={{
          margin: '0 0 0.45rem 0',
          fontSize: 'clamp(0.98rem, 4vw, 1.1rem)',
          fontWeight: 900,
          color: 'var(--primary-dark)',
          lineHeight: 1.45,
        }}
      >
        {config.heading}
      </p>
      <p
        style={{
          margin: '0 0 0.9rem 0',
          fontSize: 'clamp(0.86rem, 3.6vw, 0.94rem)',
          color: 'var(--text-main)',
          lineHeight: 1.65,
        }}
      >
        {config.body}
      </p>
      <CtaTrackLink
        href={config.href}
        ctaLocation="inline"
        seminarType={config.seminarType}
        ctaPosition="article_mid"
        ctaVariant={config.variant}
        className="btn btn-primary"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.4rem',
          padding: '0.68rem 1.35rem',
          borderRadius: '30px',
          fontWeight: 800,
          fontSize: '0.9rem',
          textDecoration: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {config.buttonLabel} <ArrowRight size={15} />
      </CtaTrackLink>
    </aside>
  );
}

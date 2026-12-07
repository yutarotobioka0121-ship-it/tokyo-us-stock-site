import { getSessionFeeDisplay, isPaidOfflineSession } from '@/lib/utils';

/** 記事内のセミナー案内で使うオンライン参加費の文言 */
export const ONLINE_FREE_NOTICE = 'オンラインは無料です。';

/** 開催スケジュール（対面の有料回）の参加費に付ける当日払い案内 */
export const OFFLINE_FEE_ONSITE_SUFFIX = '（当日会場でお支払い）';

/** 申込フォームで対面日程を選んだときに送信ボタン付近に表示する1行 */
export const OFFLINE_FORM_FEE_NOTICE = '参加費1,000円は、当日会場でお支払いください。';

/** 「📌 このセミナーについて」の参加費・支払いの案内文言 */
export const SEMINAR_ABOUT_FEE_TEXT =
  '参加費：対面 1,000円（当日、会場でお支払いください。飲食代は各自でお願いします）／オンライン 無料';

/** FAQ・FAQPage 構造化データ共通の支払い質問と回答 */
export const SEMINAR_FAQ_PAYMENT_QUESTION = '参加費はいつ、どのように払えばよいですか？';
export const SEMINAR_FAQ_PAYMENT_ANSWER =
  '対面の回は、当日会場で1,000円をお支払いください。事前のお振込みは不要です。オンラインの回は無料です。';

/** キャンセル案内の統一文言 */
export const SEMINAR_CANCEL_GUIDANCE =
  'キャンセルや変更は、受付完了メールへの返信でお知らせください。';

/** 自動返信メール（対面の回のみ）に挿入する参加費の段落 */
export const OFFLINE_MAIL_FEE_SECTION = `■参加費
1,000円（当日、会場でお支払いください）
※事前のお振込みは不要です。`;

/**
 * 開催スケジュール一覧用の参加費表示を返す。
 * 対面の有料回は「1,000円（当日会場でお支払い）」、オンラインの回は「無料」。
 */
export function getScheduleFeeDisplay(session: {
  date: string;
  time?: string;
  type?: string | string[];
  fee?: string | number | null;
}): string {
  const baseFee = getSessionFeeDisplay(session);
  if (isPaidOfflineSession(session)) {
    return `${baseFee}${OFFLINE_FEE_ONSITE_SUFFIX}`;
  }
  return baseFee;
}

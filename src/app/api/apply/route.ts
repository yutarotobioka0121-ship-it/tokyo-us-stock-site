import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getSessions } from '@/lib/microcms';
import { formatSessionDate, formatSessionTime, isPaidOfflineSession, isSessionDeadlinePassed } from '@/lib/utils';
import { OFFLINE_MAIL_FEE_SECTION, formatOfflineVenueForMail } from '@/lib/seminar-fee';
import { addCustomerToNotion } from '@/lib/notion';
import {
  checkRateLimit,
  sanitizeSingleLine,
  sanitizeMultiLine,
  isValidEmail,
} from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const rate = checkRateLimit(request);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too Many Requests' },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSec) },
        }
      );
    }

    const data = await request.json();
    const name = sanitizeSingleLine(data.name, 100);
    const email = sanitizeSingleLine(data.email, 254);
    const phone = sanitizeSingleLine(data.phone, 30);
    const sessionId = sanitizeSingleLine(data.event, 300);
    const message = sanitizeMultiLine(data.message, 5000);

    if (!name || !isValidEmail(email) || !sessionId) {
      return NextResponse.json(
        { error: 'Invalid input' },
        { status: 400 }
      );
    }

    // 1. Fetch session details from MicroCMS
    const allSessions = await getSessions();
    const session = allSessions.find(s => s.id === sessionId);

    let eventString = sessionId;
    let isZoom = false;
    let sessionDetails = '';

    const isConsultation = (typeof sessionId === 'string' && sessionId.includes('個別相談')) || data.seminarType === 'マンツーマン個別相談';
    const isNisa = (typeof sessionId === 'string' && sessionId.includes('NISA初心者セミナー')) || data.seminarType === 'NISA初心者セミナー';
    const isCfg = data.seminarType === 'キャッシュフローゲーム会';

    if (session) {
      const status = Array.isArray(session.status) ? session.status[0] : session.status;
      const isClosedStatus =
        status === 'full' ||
        status === '満席' ||
        status === 'ended' ||
        status === 'closed' ||
        status === '受付終了';
      if (isClosedStatus || isSessionDeadlinePassed(session)) {
        return NextResponse.json(
          { error: 'この日程の申し込み受付は終了しました。' },
          { status: 400 }
        );
      }

      const typeArr = Array.isArray(session.type) ? session.type : [session.type];
      const typeStr = typeArr.join(' ').toLowerCase();
      isZoom = typeStr.includes('online') || typeStr.includes('オンライン');
      const dateStr = formatSessionDate(session.date);
      const timeStr = formatSessionTime(session.date);
      eventString = `${dateStr} ${timeStr}〜${isZoom ? ' [オンライン]' : ' [対面]'}`;
      
      if (isZoom) {
        sessionDetails = `
■Zoom参加情報
URL: https://us06web.zoom.us/j/9612252694?pwd=SWp5MGxTUm1SVmhTcjVWVnlqY3BQdz09&omn=84511369538
ミーティングID: 961 225 2694
パスコード: 1234

※参加はカメラOn、ミュート解除できる環境でご参加ください。
`;
      } else {
        sessionDetails = `
■開催場所
${session.location || '都内近郊'}
`;
      }
    } else if (sessionId === 'other') {
      eventString = '日程選択: その他・個別調整希望';
    } else if (isNisa) {
      eventString = '日程選択: その他・個別調整希望'; // Fallback for old clients
    }

    const isOfflineSession = Boolean(session && isPaidOfflineSession(session));
    const offlineVenue = session ? formatOfflineVenueForMail(session.location) : '都内近郊のカフェ';
    const offlineSeminarLabel = isNisa ? 'NISA初心者セミナー' : '米国株投資セミナー';

    let notionType = '米国株セミナー';
    if (isConsultation) {
      notionType = 'マンツーマン個別相談';
    } else if (isNisa) {
      notionType = 'NISA初心者セミナー';
    } else if (isCfg) {
      notionType = 'キャッシュフローゲーム会';
    }

    const notionMessageParts: string[] = [];
    if (phone) notionMessageParts.push(`【電話番号】${phone}`);
    if (message) notionMessageParts.push(message);

    // Notionへ顧客データを登録
    await addCustomerToNotion({
      name,
      email,
      type: notionType,
      subject: eventString,
      message: notionMessageParts.join('\n\n'),
    });

    // 3. Send automatic reply email
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS, // App Password
      },
    });

    const mailOptions = {
      from: `"東京米国株クラブ" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: isConsultation 
        ? `【受付完了】個別相談のお申し込み・日程調整のご案内 | 東京米国株クラブ`
        : isNisa
        ? `【受付完了】NISA初心者セミナーのお申し込みのご案内 | 東京米国株クラブ`
        : isCfg
        ? `【受付完了】キャッシュフローゲーム会お申し込みのご案内 | 東京米国株クラブ`
        : `【受付完了】米国株投資セミナーお申し込みのご案内 | 東京米国株クラブ`,
      text: isConsultation ? `
${name} 様

東京米国株クラブのマンツーマン個別相談にお申し込みいただき、誠にありがとうございます。
ご入力いただいた内容を受け付けいたしました。

※重要：この時点ではまだ日時・開催は確定しておりません。
ご入力いただいたご希望日時を元に、運営より改めて日程調整・確定のご案内メールをお送りいたします。

■ご送信いただいたお申し込み内容
種別：マンツーマン個別相談
詳細：${eventString}

■事前にいただいたご質問・メッセージ
${message || '（なし）'}

■今後の流れ
1. ご希望日時を確認し、運営より日程確定および詳細（会場またはZoomリンク）の案内メールを送信いたします。
2. 日程調整完了後、個別相談の実施となります。

しばらくお待ちくださいますようお願い申し上げます。

--------------------------------------------------
東京米国株クラブ 運営
公式サイト: https://www.tokyo-us-stock.com
--------------------------------------------------
` : isCfg ? `
${name} 様

東京米国株クラブの「キャッシュフローゲーム会」にお申し込みいただき、誠にありがとうございます。
ご入力いただいたお申し込み内容を受け付けいたしました。

追って運営より、開催場所など詳細なご案内メールをお送りいたします。

■ご送信いただいたお申し込み内容
日程・詳細：${eventString}

■事前にいただいたご質問・メッセージ
${message || '（なし）'}

■今後の流れ
1. ご希望日程を確認し、運営より詳細（会場へのアクセス等）の案内メールを送信いたします。
2. 当日、会場にてお会いしましょう！

しばらくお待ちくださいますようお願い申し上げます。

--------------------------------------------------
東京米国株クラブ 運営
公式サイト: https://www.tokyo-us-stock.com
--------------------------------------------------
` : isOfflineSession ? `${name} 様

東京米国株クラブの「${offlineSeminarLabel}」にお申し込みいただき、誠にありがとうございます。
ご入力いただいたお申し込み内容を受け付けいたしました。

■ご送信いただいたお申し込み内容
セミナー：${eventString}

■開催場所
${offlineVenue}
※お店の名前・住所・地図は、開催日の前日までに運営からメールでお送りします。

${OFFLINE_MAIL_FEE_SECTION}

■キャンセルについて
キャンセルや変更は、このメールへの返信でお知らせください。

■当日について
お店に着きましたら、ご案内メールに記載の連絡先までご連絡ください。

皆様にお会いできるのを楽しみにしております。
どうぞよろしくお願いいたします。

--------------------------------------------------
東京米国株クラブ 運営
公式サイト: https://www.tokyo-us-stock.com
--------------------------------------------------` : isNisa ? `
${name} 様

東京米国株クラブの「NISA初心者セミナー」にお申し込みいただき、誠にありがとうございます。
ご入力いただいた内容を受け付けいたしました。
${session ? '' : `
※重要：この時点ではまだ日時・開催は確定しておりません。
ご入力いただいたご希望日時を元に、運営より改めて日程調整・確定のご案内メールをお送りいたします。
`}
■ご送信いただいたお申し込み内容
種別：NISA初心者セミナー
詳細：${eventString}
${sessionDetails}
■事前にいただいたご質問・メッセージ
${message || '（なし）'}

■今後の流れ
${session ? (isZoom ? `1. 当日は開始5分前を目安に上記のZoomリンクよりご入室ください。
2. キャンセルや変更のご連絡は、このメールへの返信にてお知らせください。` : `1. 当日は開始5分前を目安に会場へお越しください。`) : `1. ご希望内容を確認し、運営より日程確定および詳細（会場またはZoomリンク）の案内メールを送信いたします。
2. 日程調整完了後、当日のセミナー実施となります。`}

皆様にお会いできるのを楽しみにしております。
どうぞよろしくお願いいたします。

--------------------------------------------------
東京米国株クラブ 運営
公式サイト: https://www.tokyo-us-stock.com
--------------------------------------------------
` : `
${name} 様

東京米国株クラブの「米国株投資セミナー」にお申し込みいただき、誠にありがとうございます。
ご入力いただいたお申し込み内容を受け付けいたしました。
${isZoom ? '' : `
追って運営より、詳細なご案内メールをお送りいたします。
`}
■ご送信いただいたお申し込み内容
セミナー：${eventString}
${sessionDetails}

■注意事項
・キャンセルや変更のご連絡は、このメールへの返信にてお知らせください。
・当日は開始5分前を目安にお集まり（または入室）ください。

皆様にお会いできるのを楽しみにしております。
どうぞよろしくお願いいたします。

--------------------------------------------------
東京米国株クラブ 運営
公式サイト: https://www.tokyo-us-stock.com
--------------------------------------------------
`,
    };

    const adminMailOptions = {
      from: `"東京米国株クラブ" <${process.env.GMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL || process.env.GMAIL_USER,
      subject: isConsultation
        ? `【個別相談お申し込み】${name} 様`
        : isNisa
        ? `【NISA初心者セミナーお申し込み】${name} 様`
        : isCfg
        ? `【キャッシュフローゲーム会お申し込み】${name} 様`
        : `【米国株セミナーお申し込み】${eventString}`,
      text: isConsultation ? `
以下の内容でマンツーマン個別相談への新規お申し込みがありました。

■お客様情報
お名前：${name} 様
メールアドレス：${email}
電話番号：${phone || '未入力'}

■お申し込み内容・希望詳細
${eventString}

■詳細・メッセージ
${message || '（記入なし）'}

--------------------------------------------------
※このメールはシステムから自動送信されています。
` : isNisa ? `
以下の内容でNISA初心者セミナーへの新規お申し込みがありました。

■お客様情報
お名前：${name} 様
メールアドレス：${email}
電話番号：${phone || '未入力'}

■お申し込み内容・希望詳細
${eventString}

■詳細・メッセージ
${message || '（記入なし）'}

--------------------------------------------------
※このメールはシステムから自動送信されています。
` : isCfg ? `
以下の内容でキャッシュフローゲーム会への新規お申し込みがありました。

■お客様情報
お名前：${name} 様
メールアドレス：${email}
電話番号：${phone || '未入力'}

■お申し込み内容・希望詳細
${eventString}

■詳細・メッセージ
${message || '（記入なし）'}

--------------------------------------------------
※このメールはシステムから自動送信されています。
` : `
以下の内容で米国株投資セミナーへの新規お申し込みがありました。

■お申し込み内容
希望日程・形式：${eventString}

■お客様情報
お名前：${name} 様
メールアドレス：${email}
電話番号：${phone || '未入力'}

■参加動機・メッセージ
${message || '（記入なし）'}

--------------------------------------------------
※このメールはシステムから自動送信されています。
`,
    };

    if (process.env.GMAIL_USER && process.env.GMAIL_PASS) {
      await transporter.sendMail(mailOptions);
      await transporter.sendMail(adminMailOptions);
    } else {
      console.warn('GMAIL_USER or GMAIL_PASS is not set. Email not sent.');
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Apply API error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

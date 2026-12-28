import { NextResponse } from 'next/server';
import { timingSafeEquals } from '../../../../src/lib/server-security';
import { createClient } from '@supabase/supabase-js';
import { pickRotatedHook } from '@/src/lib/hookRotator';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const BASE_URL = 'https://kau-affiliate-center.vercel.app';
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function tg(method: string, body: Record<string, unknown>) {
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function buildPromoText(p: any, source = 'tg') {
  const link = `${BASE_URL}/go/${encodeURIComponent(p.id)}?src=${encodeURIComponent(source)}`;
  const hook = pickRotatedHook(p);

  if (p.ai_caption?.trim()) {
    return `${hook}\n\n${p.ai_caption.trim()}\n\nLihat foto & harga promonya:\n${link}`;
  }
  const desc = (p.ai_description || p.description || '').trim();
  return `${hook}${desc ? `\n\n${desc}` : ''}\n\nLihat foto & harga promonya:\n${link}`;
}

async function getUserSettingsByChatId(chatId: string | number) {
  const { data, error } = await supabase
    .from('user_settings')
    .select('user_id, distribution_mode, telegram_chat_id')
    .eq('telegram_chat_id', String(chatId))
    .maybeSingle();

  return { data, error };
}

async function kirimDaftarProduk(chatId: number) {
  const { data: settings } = await getUserSettingsByChatId(chatId);
  if (!settings?.user_id) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Akun Telegram ini belum terhubung.\nKetik /myid lalu masukkan Chat ID kamu (${chatId}) di pengaturan akun KAU Affiliate Center.`,
    });
  }
  const query = supabase
    .from('products')
    .select('id, name, marketplace, price, ai_hook, ai_caption')
    .eq('user_id', settings.user_id)
    .order('id', { ascending: false })
    .limit(5);

  const { data } = await query;
  if (!data || data.length === 0) {
    return tg('sendMessage', { chat_id: chatId, text: 'ℹ️ Belum ada produk di katalog akun ini.' });
  }

  const inline_keyboard = data.map((p) => {
    const nama = p.name || `Produk ${p.id}`;
    const shortName = nama.length > 26 ? `${nama.slice(0, 26)}…` : nama;
    return [
      { text: `${p.ai_caption ? '✨ ' : '🛍 '}${shortName}`, url: `${BASE_URL}/go/${encodeURIComponent(p.id)}?src=tg` },
      { text: '📋 Salin Promosi', callback_data: `promosi_${p.id}` },
    ];
  });

  await tg('sendMessage', {
    chat_id: chatId,
    text: '🔥 5 Produk Pilihan KAU Affiliate Center:\n• Klik nama produk untuk buka link pantau\n• Klik "Salin Promosi" untuk ambil Hook + Caption',
    reply_markup: { inline_keyboard },
  });
}

async function kirimPromosiProduk(chatId: number, productId: string) {
  const { data: settings } = await getUserSettingsByChatId(chatId);
  if (!settings?.user_id) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Akun Telegram ini belum terhubung.\nKetik /myid lalu masukkan Chat ID kamu (${chatId}) di pengaturan akun KAU Affiliate Center.`,
    });
  }
  const cleanId = String(productId || '').trim();
  if (!/^\d+$/.test(cleanId)) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: 'ℹ️ ID produk harus berupa angka. Contoh: /go 12',
    });
  }
  const { data } = await supabase
    .from('products')
    .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption')
    .eq('id', Number(cleanId))
    .eq('user_id', settings.user_id)
    .maybeSingle();

  if (!data) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Produk #${cleanId} tidak ditemukan pada akun Telegram ini.`,
    });
  }

  const link = `${BASE_URL}/go/${encodeURIComponent(String(data.id))}?src=tg`;
  const text = buildPromoText(data, 'tg');
  await tg('sendMessage', {
    chat_id: chatId,
    text,
    disable_web_page_preview: false,
    reply_markup: { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] },
  });
}

async function kirimRekap(chatId: number, filterRoom = '') {
  const { data: settings, error } = await getUserSettingsByChatId(chatId);
  if (error) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `❌ Error baca user_settings:\n${error.message}`,
    });
  }
  if (!settings?.user_id) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Tidak ketemu baris dengan telegram_chat_id = ${chatId} di user_settings.`,
    });
  }

  const normalizedRoom = filterRoom.trim().toLowerCase();
  const isFiltered =
    normalizedRoom !== '' && normalizedRoom !== 'all' && normalizedRoom !== 'semua';

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  let query = supabase
    .from('products')
    .select('id, name, marketplace, last_shared_at, share_count, click_count')
    .eq('user_id', settings.user_id)
    .order('last_shared_at', { ascending: true, nullsFirst: true });

  if (isFiltered) {
    query = query.ilike('marketplace', `%${normalizedRoom}%`);
  }

  const { data: allProducts } = await query;

  const list = allProducts || [];
  const total = list.length;
  const labelRoom = isFiltered ? `Room: ${normalizedRoom.toUpperCase()}` : 'Semua Room';

  if (total === 0) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `📊 Rekap Penyebaran (${labelRoom})\n\nℹ️ Belum ada produk pada filter ini.`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '📦 Semua', callback_data: 'rekap' },
            { text: '🟠 Shopee', callback_data: 'rekap_shopee' },
            { text: '⚫ TikTok', callback_data: 'rekap_tiktok' },
            { text: '🟣 Lynk', callback_data: 'rekap_lynk' },
          ],
          [{ text: '⚙️ Ubah Mode Distribusi', callback_data: 'menu_mode' }],
        ],
      },
    });
  }

  const sharedThisMonth = list.filter(
    (p) => p.last_shared_at && new Date(p.last_shared_at) >= startOfMonth
  );
  const notSharedThisMonth = list.filter(
    (p) => !p.last_shared_at || new Date(p.last_shared_at) < startOfMonth
  );

  const totalClicks = list.reduce((sum, p) => sum + Number(p.click_count || 0), 0);

  const nextList = notSharedThisMonth
    .slice(0, 5)
    .map(
      (p, idx) =>
        `${idx + 1}. ${(p.name || `Produk ${p.id}`).slice(0, 36)} (${p.marketplace || 'Shopee'})`
    )
    .join('\n');

  const modeLabel =
    (settings.distribution_mode || 'round_robin') === 'round_robin'
      ? '🔄 Rotasi Merata'
      : '🎲 Acak';

  const estimasiHari = Math.ceil(notSharedThisMonth.length / 2);

  await tg('sendMessage', {
    chat_id: chatId,
    text:
      `📊 Rekap Penyebaran Bulan Ini\n` +
      `🏷️ ${labelRoom}\n` +
      `Mode aktif: ${modeLabel}\n\n` +
      `• Total produk: ${total}\n` +
      `• Sudah disebar: ${sharedThisMonth.length} produk ✅\n` +
      `• Belum disebar: ${notSharedThisMonth.length} produk ⏳\n` +
      `• Total klik: ${totalClicks}\n` +
      `• Estimasi rata semua (2×/hari): ${estimasiHari} hari lagi\n` +
      (nextList
        ? `\nAntrean berikutnya:\n${nextList}`
        : `\n🎉 Semua produk bulan ini sudah rata disebar!`) +
      `\n\n💡 Tip: ketik /rekap shopee, /rekap tiktok, atau /rekap lynk`,
    reply_markup: {
        inline_keyboard: [
          [
            { text: '📦 Semua', callback_data: 'rekap' },
            { text: '🟠 Shopee', callback_data: 'rekap_shopee' },
            { text: '⚫ TikTok', callback_data: 'rekap_tiktok' },
          ],
          [
            { text: '🟢 Tokped', callback_data: 'rekap_tokopedia' },
            { text: '🔵 Lazada', callback_data: 'rekap_lazada' },
            { text: '🟣 Lynk', callback_data: 'rekap_lynk' },
          ],
          [{ text: '⚙️ Ubah Mode Distribusi', callback_data: 'menu_mode' }],
        ],
      },
  });
}

async function kirimMenuMode(chatId: number) {
  const { data: settings } = await getUserSettingsByChatId(chatId);
  if (!settings?.user_id) {
    return tg('sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Akun Telegram ini belum terhubung.\nKetik /myid lalu masukkan Chat ID kamu (${chatId}) di pengaturan akun KAU Affiliate Center.`,
    });
  }
  const current = settings.distribution_mode || 'round_robin';
  await tg('sendMessage', {
    chat_id: chatId,
    text: `⚙️ Pilih Mode Distribusi Produk:\nMode saat ini: *${current === 'round_robin' ? '🔄 Rotasi Merata' : '🎲 Acak'}*`,
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🔄 Rotasi Merata', callback_data: 'setmode_round_robin' },
          { text: '🎲 Acak', callback_data: 'setmode_random' },
        ],
      ],
    },
  });
}

export async function POST(req: Request) {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    const incoming = req.headers.get('x-telegram-bot-api-secret-token')?.trim() || '';
    if (!timingSafeEquals(incoming, webhookSecret)) {
      return NextResponse.json({ error: 'Unauthorized webhook' }, { status: 401 });
    }
  }
  try {
    const update = await req.json();

    if (update.callback_query) {
      const q = update.callback_query;
      const chatId = q.message?.chat?.id;
      if (!chatId) {
        if (q.id) await tg('answerCallbackQuery', { callback_query_id: q.id });
        return NextResponse.json({ ok: true });
      }
      if (q.data === 'status') {
        await tg('sendMessage', { chat_id: chatId, text: '✅ Bot Online 24 Jam di Vercel (Webhook Multi-User Aktif)' });
      } else if (q.data === 'produk') {
        await kirimDaftarProduk(chatId);
      } else if (q.data === 'rekap') {
        await kirimRekap(chatId);
      } else if (q.data?.startsWith('rekap_')) {
        const room = q.data.replace('rekap_', '');
        await kirimRekap(chatId, room);
      } else if (q.data === 'menu_mode') {
        await kirimMenuMode(chatId);
      } else if (q.data === 'setmode_round_robin' || q.data === 'setmode_random') {
        const { data: settings } = await getUserSettingsByChatId(chatId);
        if (!settings?.user_id) {
          await tg('sendMessage', {
            chat_id: chatId,
            text: `ℹ️ Akun Telegram ini belum terhubung.\nKetik /myid lalu masukkan Chat ID kamu (${chatId}) di pengaturan akun KAU Affiliate Center.`,
          });
        } else {
          const newMode = q.data === 'setmode_round_robin' ? 'round_robin' : 'random';
          await supabase
            .from('user_settings')
            .update({ distribution_mode: newMode })
            .eq('user_id', settings.user_id)
            .eq('telegram_chat_id', String(chatId));
          await tg('sendMessage', {
            chat_id: chatId,
            text: `✅ Mode distribusi diubah ke: *${newMode === 'round_robin' ? '🔄 Rotasi Merata' : '🎲 Acak'}*`,
            parse_mode: 'Markdown',
          });
        }
      } else if (q.data === 'bantuan_go') {
        await tg('sendMessage', { chat_id: chatId, text: 'ℹ️ Ketik /go <id_produk>\nContoh: /go 12' });
      } else if (q.data?.startsWith('promosi_')) {
        await kirimPromosiProduk(chatId, q.data.replace('promosi_', ''));
      }
      await tg('answerCallbackQuery', { callback_query_id: q.id });
      return NextResponse.json({ ok: true });
    }

    const msg = update.message;
    if (!msg?.text) return NextResponse.json({ ok: true });

    const chatId = msg.chat.id;
    const text = msg.text.trim();

    if (text.startsWith('/start')) {
      const name = msg.from?.first_name || 'Kak';
      await tg('sendMessage', {
        chat_id: chatId,
        text: `Assalamu'alaikum ${name}! 👋\n\nKAU Affiliate Center Bot (Mode Vercel 24 Jam).\n• /produk — 5 produk & teks promosi\n• /rekap [room] — Cek progres sebar (mis: /rekap shopee)\n• /mode — Pilih Rotasi Merata / Acak\n• /myid — Lihat Chat ID kamu\n• /go <id> — Buat cepat link /go/<id>\n• /tesauto — Tes kirim promo otomatis`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🛒 Buka Katalog Resmi', url: BASE_URL }],
            [
              { text: '🔥 5 Produk Pilihan', callback_data: 'produk' },
              { text: '📊 Rekap Sebar', callback_data: 'rekap' },
            ],
            [
              { text: '⚙️ Mode Distribusi', callback_data: 'menu_mode' },
              { text: '📡 Cek Status', callback_data: 'status' },
            ],
          ],
        },
      });
    } else if (text.startsWith('/myid')) {
      await tg('sendMessage', {
        chat_id: chatId,
        text: `🆔 Chat ID Telegram kamu:\n\`${chatId}\``,
        parse_mode: 'Markdown',
      });
    } else if (text.startsWith('/katalog')) {
      await tg('sendMessage', {
        chat_id: chatId,
        text: '🛒 Katalog Resmi KAU Affiliate Center',
        reply_markup: { inline_keyboard: [[{ text: '🌐 Buka Katalog Sekarang', url: BASE_URL }]] },
      });
    } else if (text.startsWith('/produk')) {
      await kirimDaftarProduk(chatId);
    } else if (text.startsWith('/rekap')) {
      const parts = text.split(/\s+/);
      const roomArg = parts[1] || '';
      await kirimRekap(chatId, roomArg);
    } else if (text.startsWith('/mode')) {
      await kirimMenuMode(chatId);
    } else if (text.startsWith('/status')) {
      await tg('sendMessage', { chat_id: chatId, text: '✅ Bot Online 24 Jam di Vercel (Webhook Multi-User Aktif)' });
    } else if (text.startsWith('/go')) {
      const id = text.replace('/go', '').trim();
      if (!id) {
        await tg('sendMessage', { chat_id: chatId, text: 'ℹ️ Sertakan ID produknya!\nContoh: /go 12' });
      } else {
        await kirimPromosiProduk(chatId, id);
      }
    } else if (text.startsWith('/tesauto')) {
      const { data: settings } = await getUserSettingsByChatId(chatId);
      if (!settings?.user_id) {
        await tg('sendMessage', {
          chat_id: chatId,
          text: `ℹ️ Akun Telegram ini belum terhubung.\nKetik /myid lalu masukkan Chat ID kamu (${chatId}) di pengaturan akun KAU Affiliate Center.`,
        });
        return NextResponse.json({ ok: true });
      }
      const { data } = await supabase
        .from('products')
        .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption')
        .eq('user_id', settings.user_id)
        .order('last_shared_at', { ascending: true, nullsFirst: true })
        .limit(1);
      if (data && data.length > 0) {
        const chosen = data[0];
        const link = `${BASE_URL}/go/${encodeURIComponent(chosen.id)}?src=wa`;
        await tg('sendMessage', {
          chat_id: chatId,
          text: `⏰ Tes Promosi Otomatis (Antrean Berikutnya)\n\n${buildPromoText(chosen, 'wa')}`,
          disable_web_page_preview: false,
          reply_markup: { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] },
        });
      } else {
        await tg('sendMessage', { chat_id: chatId, text: 'ℹ️ Belum ada produk untuk dites.' });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('Webhook error:', err.message);
    return NextResponse.json({ ok: true });
  }
}
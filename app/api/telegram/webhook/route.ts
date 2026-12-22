import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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
  const nama = p.name || `Produk ${p.id}`;
  const toko = p.marketplace || 'Shopee';
  const harga =
    p.price && Number(p.price) > 0
      ? `\nKisaran harga: Rp ${Number(p.price).toLocaleString('id-ID')}`
      : '';

  if (p.ai_caption?.trim()) {
    const hookPart = p.ai_hook?.trim() ? `${p.ai_hook.trim()}\n\n` : '';
    return `${hookPart}${p.ai_caption.trim()}\n\nLihat foto & harga promonya:\n${link}`;
  }
  const desc = (p.ai_description || p.description || '').trim();
  return `Rekomendasi ${toko}: ${nama}${harga}${desc ? `\n\n${desc}` : ''}\n\nLihat foto & harga promonya:\n${link}`;
}

async function getUserIdByChatId(chatId: string | number) {
  const { data } = await supabase
    .from('user_settings')
    .select('user_id')
    .eq('telegram_chat_id', String(chatId))
    .maybeSingle();
  return data?.user_id || null;
}

async function kirimDaftarProduk(chatId: number) {
  const userId = await getUserIdByChatId(chatId);
  let query = supabase
    .from('products')
    .select('id, name, marketplace, price, ai_hook, ai_caption')
    .order('id', { ascending: false })
    .limit(5);
  if (userId) query = query.eq('user_id', userId);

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
  const link = `${BASE_URL}/go/${encodeURIComponent(productId)}?src=tg`;
  const { data } = await supabase
    .from('products')
    .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption')
    .eq('id', productId)
    .maybeSingle();

  const text = data ? buildPromoText(data, 'tg') : `🔗 Link Cepat Produk:\n${link}`;
  await tg('sendMessage', {
    chat_id: chatId,
    text,
    disable_web_page_preview: false,
    reply_markup: { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] },
  });
}

export async function POST(req: Request) {
  try {
    const update = await req.json();

    if (update.callback_query) {
      const q = update.callback_query;
      const chatId = q.message.chat.id;
      if (q.data === 'status') {
        await tg('sendMessage', { chat_id: chatId, text: '✅ Bot Online 24 Jam di Vercel (Webhook Multi-User Aktif)' });
      } else if (q.data === 'produk') {
        await kirimDaftarProduk(chatId);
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
        text: `Assalamu'alaikum ${name}! 👋\n\nKAU Affiliate Center Bot (Mode Vercel 24 Jam).\n• /produk — 5 produk & teks promosi\n• /myid — Lihat Chat ID kamu\n• /go <id> — Buat cepat link /go/<id>\n• /tesauto — Tes kirim promo otomatis`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🛒 Buka Katalog Resmi', url: BASE_URL }],
            [{ text: '🔥 5 Produk Pilihan', callback_data: 'produk' }, { text: '📊 Cek Status Bot', callback_data: 'status' }],
            [{ text: '🔗 Cara Buat Link /go', callback_data: 'bantuan_go' }],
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
      const userId = await getUserIdByChatId(chatId);
      let q = supabase.from('products').select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption').order('id', { ascending: false }).limit(5);
      if (userId) q = q.eq('user_id', userId);
      const { data } = await q;
      if (data && data.length > 0) {
        const chosen = data[Math.floor(Math.random() * data.length)];
        const link = `${BASE_URL}/go/${encodeURIComponent(chosen.id)}?src=wa`;
        await tg('sendMessage', {
          chat_id: chatId,
          text: `⏰ Tes Promosi Otomatis\n\n${buildPromoText(chosen, 'wa')}`,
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
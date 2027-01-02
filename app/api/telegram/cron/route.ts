import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { timingSafeEquals } from '../../../../src/lib/server-security';
import { pickRotatedHook } from '@/src/lib/hookRotator';

export const dynamic = 'force-dynamic';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const BASE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  'https://kau-affiliate-center.vercel.app'
).replace(/\/$/, '');

type CronProduct = {
  id: number;
  name: string | null;
  marketplace: string | null;
  price: number | null;
  description: string | null;
  ai_hook: string | null;
  ai_description: string | null;
  ai_caption: string | null;
  share_count: number | null;
  click_count?: number | null;
  status?: string | null;
  is_active?: boolean | null;
};

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function stripMarkdownForWa(text: string): string {
  return text.replace(/[*#`]/g, '').trim();
}

function buildPromoText(p: CronProduct, source = 'wa') {
  const link = `${BASE_URL}/go/${encodeURIComponent(String(p.id))}?src=${encodeURIComponent(source)}`;
  const hook = stripMarkdownForWa(pickRotatedHook(p));
  if (p.ai_caption?.trim()) {
    return `${hook}\n\n${stripMarkdownForWa(p.ai_caption)}\n\nLihat foto & harga promonya:\n${link}`;
  }
  const harga =
    p.price && Number(p.price) > 0
      ? `\nKisaran harga: Rp ${Number(p.price).toLocaleString('id-ID')}`
      : '';
  const desc = stripMarkdownForWa(p.ai_description || p.description || '');
  return `${hook}${harga}${desc ? `\n\n${desc}` : ''}\n\nLihat foto & harga promonya:\n${link}`;
}

async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: false,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[telegram/cron] Gagal kirim pesan:', err);
    return false;
  }
}

export async function GET(req: Request) {
  // Fail-closed: wajib ada CRON_SECRET di server agar rute tidak bisa dipicu sembarang orang
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: 'CRON_SECRET belum dikonfigurasi di server.' },
      { status: 503 }
    );
  }

  const authHeader = req.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const customHeader = req.headers.get('x-cron-secret')?.trim() || '';
  if (!timingSafeEquals(bearer, cronSecret) && !timingSafeEquals(customHeader, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized cron' }, { status: 401 });
  }

  if (!BOT_TOKEN) {
    return NextResponse.json(
      { ok: false, error: 'BOT_TOKEN belum dikonfigurasi.' },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Konfigurasi Supabase service role belum lengkap.' },
      { status: 503 }
    );
  }

  const { data: users } = await supabase
    .from('user_settings')
    .select('user_id, telegram_chat_id, distribution_mode')
    .eq('bot_active', true)
    .not('telegram_chat_id', 'is', null);

  if (!users || users.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  const reqUrl = new URL(req.url);
  const modeParam = (reqUrl.searchParams.get('mode') || '').trim().toLowerCase();

  // Mode Digest Mingguan: GET /api/telegram/cron?mode=weekly
  if (modeParam === 'weekly') {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    let sentWeekly = 0;

    for (const user of users) {
      const { data: rawProducts } = await supabase
        .from('products')
        .select(
          'id, name, marketplace, price, description, ai_hook, ai_description, ai_caption, share_count, click_count, status, is_active'
        )
        .eq('user_id', user.user_id);

      const activeProducts = ((rawProducts ?? []) as CronProduct[]).filter(
        (p) =>
          p.is_active !== false &&
          String(p.status || 'active').toLowerCase() === 'active'
      );

      if (activeProducts.length === 0) continue;

      const productIds = activeProducts.map((p) => p.id);
      const { data: weeklyClicks } = await supabase
        .from('clicks')
        .select('product_id, source')
        .in('product_id', productIds)
        .gte('created_at', sevenDaysAgo)
        .limit(5000);

      const clicksByProduct = new Map<number, number>();
      const clicksBySource = new Map<string, number>();

      for (const row of weeklyClicks ?? []) {
        const pid = Number(row.product_id);
        if (Number.isFinite(pid)) {
          clicksByProduct.set(pid, (clicksByProduct.get(pid) || 0) + 1);
        }
        const src = String(row.source || 'wa').trim().toLowerCase() || 'wa';
        clicksBySource.set(src, (clicksBySource.get(src) || 0) + 1);
      }

      const totalWeekClicks = Array.from(clicksByProduct.values()).reduce(
        (acc, n) => acc + n,
        0
      );

      const ranked = [...activeProducts].sort((a, b) => {
        const diffWeek =
          (clicksByProduct.get(b.id) || 0) - (clicksByProduct.get(a.id) || 0);
        if (diffWeek !== 0) return diffWeek;
        return Number(b.click_count || 0) - Number(a.click_count || 0);
      });

      const top3 = ranked.slice(0, 3);
      const topLines = top3.map((p, idx) => {
        const wk = clicksByProduct.get(p.id) || 0;
        const tot = Number(p.click_count || 0);
        const label = (p.name || `Produk #${p.id}`).slice(0, 42);
        return `${idx + 1}. ${label} (${wk} klik 7h | ${tot} total)`;
      });

      const channelEntries = Array.from(clicksBySource.entries()).sort(
        (a, b) => b[1] - a[1]
      );
      const channelText =
        channelEntries.length > 0
          ? channelEntries.map(([src, cnt]) => `${src}: ${cnt}`).join(' | ')
          : 'Belum ada klik tercatat 7 hari terakhir';

      const boostPick = top3[0];
      const boostDraft = boostPick ? buildPromoText(boostPick, 'wa') : '';
      const boostLink = `${BASE_URL}/go/${encodeURIComponent(String(boostPick.id))}?src=wa`;

      const message = [
        '📊 DIGEST MINGGUAN KAU AFFILIATE (7 HARI)',
        '',
        `Produk aktif: ${activeProducts.length}`,
        `Total klik 7 hari: ${totalWeekClicks}`,
        `Sebaran kanal: ${channelText}`,
        '',
        'Top 3 Produk Siap Boost:',
        ...topLines,
        '',
        'Draf Status WA Polos (langsung salin):',
        '------------------------------',
        boostDraft,
        '------------------------------',
        '',
        `Cek detektor klik tinggi 0 jual: ${BASE_URL}/ranking`,
        'Tips: sempatkan cek link mati mingguan di dashboard agar komisi tidak bocor.',
      ].join('\n');

      const ok = await sendTelegramMessage(user.telegram_chat_id, message, {
        inline_keyboard: [
          [
            { text: '📈 Buka Ranking', url: `${BASE_URL}/ranking` },
            { text: '🚀 Link Top #1', url: boostLink },
          ],
        ],
      });
      if (ok) sentWeekly++;
    }

    return NextResponse.json({ ok: true, mode: 'weekly', sent: sentWeekly });
  }

  // Mode Promosi Harian (default: round_robin / random)
  let sent = 0;
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  for (const user of users) {
    const mode = user.distribution_mode || 'round_robin';
    let chosen: CronProduct | null = null;

    if (mode === 'random') {
      const { data: products } = await supabase
        .from('products')
        .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption, share_count')
        .eq('user_id', user.user_id)
        .order('id', { ascending: false })
        .limit(20);
      if (products && products.length > 0) {
        chosen = products[Math.floor(Math.random() * products.length)] as CronProduct;
      }
    } else {
      const { data: products } = await supabase
        .from('products')
        .select('id, name, marketplace, price, description, ai_hook, ai_description, ai_caption, share_count')
        .eq('user_id', user.user_id)
        .order('last_shared_at', { ascending: true, nullsFirst: true })
        .order('id', { ascending: true })
        .limit(1);
      if (products && products.length > 0) {
        chosen = products[0] as CronProduct;
      }
    }

    if (!chosen) continue;

    const nowIso = new Date().toISOString();
    await supabase
      .from('products')
      .update({
        last_shared_at: nowIso,
        share_count: Number(chosen.share_count || 0) + 1,
      })
      .eq('id', chosen.id)
      .eq('user_id', user.user_id);

    const { count: totalCount } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.user_id);

    const { count: sharedCount } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.user_id)
      .gte('last_shared_at', startOfMonth.toISOString());

    const total = totalCount || 0;
    const shared = sharedCount || 0;
    const remaining = Math.max(0, total - shared);
    const modeLabel = mode === 'round_robin' ? '🔄 Rotasi Merata' : '🎲 Acak';

    const link = `${BASE_URL}/go/${encodeURIComponent(String(chosen.id))}?src=wa`;
    const footer = `\n\n━━━━━━━━━━━━━━━\n📊 Progres Bulan Ini (${modeLabel}):\n✅ Sudah disebar: ${shared}/${total} produk\n⏳ Belum disebar: ${remaining} produk`;

    const ok = await sendTelegramMessage(
      user.telegram_chat_id,
      `⏰ Jadwal Promosi Otomatis\nSiap salin & sebar ke Status WA / FB:\n\n${buildPromoText(chosen, 'wa')}${footer}`,
      { inline_keyboard: [[{ text: '🚀 Buka Link Produk', url: link }]] }
    );
    if (ok) sent++;
  }

  return NextResponse.json({ ok: true, sent });
}
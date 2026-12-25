const DB_URL = 'https://arif-sms-redar-default-rtdb.firebaseio.com';

// শুধু আসল "টাকা পেয়েছেন" SMS গ্রহণ করে
export function parseSms(from, text) {
  from = String(from || '').trim().toLowerCase();
  text = String(text || '').trim();
  const patterns = {
    bkash: /^You have received (?:payment )?Tk ?([\d,]+(?:\.\d+)?) from (01\d{9})/i,
    nagad: /^Money Received\.\s*Amount:\s*Tk ?([\d,]+(?:\.\d+)?)\s*Sender:\s*(01\d{9})/i,
  };
  if (!Object.hasOwn(patterns, from)) return null;
  const m = text.match(patterns[from]);
  // Reference-এ ভুয়া TrxID থাকতে পারে, তাই শেষেরটা নেওয়া হয়
  const ids = [...text.matchAll(/(?:TrxID|TxnID):?\s*([A-Z0-9]{8,12})\b/gi)];
  if (!m || !ids.length) return null;
  return {
    method: from,
    amount: Number(m[1].replace(/,/g, '')),
    sender: m[2],
    trxid: ids.at(-1)[1].toUpperCase(),
  };
}

export default async (req) => {
  const { SECRET_KEY, DB_SECRET } = process.env;
  const key = new URL(req.url).searchParams.get('key');
  if (!SECRET_KEY || key !== SECRET_KEY) return new Response('forbidden', { status: 403 });
  if (req.method !== 'POST') return new Response('ready');

  const body = await req.json().catch(() => null);
  const sms = parseSms(body?.from, body?.text);
  if (!sms) return new Response('ignored');

  const res = await fetch(`${DB_URL}/payments/${sms.trxid}.json?auth=${encodeURIComponent(DB_SECRET)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'if-match': 'null_etag' },
    body: JSON.stringify({ ...sms, used: false, time: Math.floor(Date.now() / 1000) }),
  });
  if (res.ok) return new Response('saved');
  if (res.status === 412) return new Response('duplicate');
  return new Response(`firebase error ${res.status}`, { status: 500 });
};

export const config = { path: '/sms' };

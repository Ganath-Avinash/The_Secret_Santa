import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api.js';
import { validatePurchase } from '../lib/purchase.js';

// Shrinks a photo in the browser so uploads stay small (max 1280px, JPEG).
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad_image')); };
    img.src = url;
  });
}

const MSG = { window_over: 'The week is over, so purchases are closed.', proof_too_large: 'That photo is too large. Try a smaller one.', invalid_proof: 'That file isn’t a usable image. Use a JPG, PNG or WebP photo.' };

export default function PurchaseCard({ groupId, budget, onChange }) {
  const [p, setP] = useState(undefined);
  const [item, setItem] = useState('');
  const [price, setPrice] = useState('');
  const [proof, setProof] = useState('');
  const [errs, setErrs] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => { api(`/purchase?groupId=${groupId}`).then((d) => setP(d.purchase)).catch(() => setP(null)); }, [groupId]);
  if (p === undefined) return null;

  async function pick(e) {
    const f = e.target.files?.[0]; if (!f) return;
    setMsg('');
    try { setProof(await shrink(f)); } catch { setProof(''); setMsg(MSG.invalid_proof); }
  }
  async function submit(e) {
    e.preventDefault(); setMsg('');
    const v = validatePurchase({ item, price }, budget);
    if (v.errors) return setErrs(v.errors);
    if (!proof) return setErrs({ proof: 'Add a photo of the receipt or the order screen.' });
    setErrs({}); setBusy(true);
    try {
      const d = await api('/purchase', { method: 'POST', body: { groupId, item, price: Number(price), proof } });
      setP(d.purchase); setEditing(false); setProof(''); onChange?.();
    } catch (x) { setMsg(x instanceof ApiError && x.fields ? Object.values(x.fields).join(' ') : MSG[x.code] || 'Could not save. Try again.'); }
    finally { setBusy(false); }
  }

  if (p && !editing) {
    return (
      <div className="card panel">
        <h2>Gift marked as bought</h2>
        <p className="onb-sub">{p.item} · ₹{p.price}{p.late ? ' · marked after day 5' : ''}</p>
        <img className="proof-img" alt="Your purchase proof" src={`/api/proof?groupId=${groupId}&v=${encodeURIComponent(p.purchasedAt)}`} />
        <div className="onb-actions"><button className="btn btn-ghost" onClick={() => { setEditing(true); setItem(p.item); setPrice(String(p.price)); }}>Replace proof</button></div>
      </div>
    );
  }
  return (
    <form className="card panel" onSubmit={submit} noValidate>
      <h2>Mark as purchased</h2>
      <p className="onb-sub">Bought the gift? Add what it was, the price (₹{budget} or less) and a photo of the receipt. Only you can see it, plus the organizer if they are not playing.</p>
      <div className="form-grid">
        <div className="field"><label htmlFor="pitem">What did you buy?</label><input id="pitem" value={item} maxLength={100} onChange={(e) => setItem(e.target.value)} aria-invalid={Boolean(errs.item)} />{errs.item && <span className="field-err">{errs.item}</span>}</div>
        <div className="field"><label htmlFor="pprice">Price (₹)</label><input id="pprice" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} aria-invalid={Boolean(errs.price)} />{errs.price && <span className="field-err">{errs.price}</span>}</div>
      </div>
      <div className="field"><label htmlFor="pproof">Proof photo</label><input id="pproof" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />{errs.proof && <span className="field-err">{errs.proof}</span>}</div>
      {proof && <img className="proof-img" alt="Selected proof preview" src={proof} />}
      {msg && <p className="auth-err" role="alert">{msg}</p>}
      <div className="onb-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Mark as purchased'}</button>{editing && <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Cancel</button>}</div>
    </form>
  );
}

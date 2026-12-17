import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';
import { needsAddress } from '../lib/roles.js';

export default function Details() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const wantsAddress = needsAddress(user.role);
  const [f, setF] = useState({
    name: user.name || '', phone: user.phone || '', addressLine: user.addressLine || '',
    city: user.city || '', state: user.state || '', pincode: user.pincode || '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (!f.name.trim()) local.name = 'Enter your name.';
    if (wantsAddress) {
      if (!f.addressLine.trim()) local.addressLine = 'Enter your street address.';
      if (!f.city.trim()) local.city = 'Enter your city.';
      if (!f.state.trim()) local.state = 'Enter your state.';
      if (!f.pincode.trim()) local.pincode = 'Enter your PIN code.';
    }
    if (Object.keys(local).length) return setErrors(local);
    setBusy(true); setErrors({});
    try {
      const body = wantsAddress ? f : { name: f.name, phone: f.phone };
      const d = await api('/me', { method: 'PATCH', body });
      setUser(d.user);
      navigate('/group');
    } catch (err) {
      setErrors(err instanceof ApiError && err.fields ? err.fields : { form: 'Could not save. Please try again.' });
      setBusy(false);
    }
  }

  const field = (id, label, props = {}) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={f[id]} onChange={set(id)} aria-invalid={errors[id] ? 'true' : undefined} aria-describedby={errors[id] ? id + '-e' : undefined} {...props} />
      {errors[id] && <p id={id + '-e'} className="field-err" role="alert">{errors[id]}</p>}
    </div>
  );

  return (
    <section className="onb">
      <div className="onb-in onb-narrow">
        <span className="pill">Step 2 of 3 · Your details</span>
        <h1>Where should gifts go?</h1>
        <p className="onb-sub">
          {wantsAddress
            ? 'Your Santa only ever sees what they need to ship your gift, and only after the draw.'
            : 'As an organizer-only user you don’t receive a gift, so no address is needed.'}
        </p>
        <form className="card details-card" onSubmit={submit} noValidate>
          <div className="form-grid">
            {field('name', 'Full name', { autoComplete: 'name', maxLength: 80 })}
            {field('phone', 'Mobile number (optional)', { autoComplete: 'tel', inputMode: 'tel', placeholder: '98765 43210' })}
          </div>
          {wantsAddress && (
            <>
              {field('addressLine', 'Street address', { autoComplete: 'street-address', placeholder: 'Flat, street, area' })}
              <div className="form-grid">
                {field('city', 'City', { autoComplete: 'address-level2' })}
                {field('state', 'State', { autoComplete: 'address-level1' })}
                {field('pincode', 'PIN code', { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6, placeholder: '600001' })}
              </div>
            </>
          )}
          {errors.form && <p className="auth-err" role="alert">{errors.form}</p>}
          <div className="onb-actions">
            <Link to="/options" className="btn btn-ghost">Back</Link>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'} <Icon name="arrow" /></button>
          </div>
        </form>
      </div>
    </section>
  );
}

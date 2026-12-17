import { ROLES } from '../../src/lib/roles.js';

const str = (v) => String(v ?? '').trim();

// Validates a partial profile update. Returns { value } (snake_case columns ready for SQL) or { errors }.
export function validateProfilePatch(body = {}) {
  const value = {};
  const errors = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);

  if (has('name')) {
    const v = str(body.name);
    if (v.length < 1 || v.length > 80) errors.name = 'Enter your name (up to 80 characters).';
    else value.name = v;
  }
  if (has('role')) {
    if (!ROLES.includes(body.role)) errors.role = 'Pick one of the three roles.';
    else value.role = body.role;
  }
  if (has('phone')) {
    const digits = str(body.phone).replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
    if (!digits) value.phone = null;
    else if (!/^[6-9]\d{9}$/.test(digits)) errors.phone = 'Enter a 10-digit mobile number.';
    else value.phone = digits;
  }
  const text = (key, col, min, max, msg) => {
    if (!has(key)) return;
    const v = str(body[key]);
    if (!v) value[col] = null;
    else if (v.length < min || v.length > max) errors[key] = msg;
    else value[col] = v;
  };
  text('addressLine', 'address_line', 5, 200, 'Enter your full street address.');
  text('city', 'city', 2, 60, 'Enter your city.');
  text('state', 'state', 2, 60, 'Enter your state.');
  if (has('pincode')) {
    const v = str(body.pincode);
    if (!v) value.pincode = null;
    else if (!/^[1-9]\d{5}$/.test(v)) errors.pincode = 'Enter a 6-digit PIN code.';
    else value.pincode = v;
  }
  return Object.keys(errors).length ? { errors } : { value };
}

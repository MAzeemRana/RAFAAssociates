import { auth } from './auth/server';
import { query } from './neon-db';
export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function authMessage(error, fallback) {
  const code = String(error?.code || error?.cause?.code || '');
  if (/invalid_credentials|INVALID_EMAIL_OR_PASSWORD/i.test(code)) return 'Email or password is incorrect.';
  if (/user_already_exists|USER_ALREADY_EXISTS/i.test(code)) return 'An account with that email already exists. Try logging in instead.';
  if (/password|PASSWORD/i.test(code)) return 'Choose a password between 8 and 200 characters.';
  if (/rate|TOO_MANY/i.test(code)) return 'Too many attempts. Wait a minute and try again.';
  return error?.message || fallback;
}
export async function currentUser() {
  const { data, error } = await auth.getSession();
  if (error || !data?.user) return null;
  const user = data.user;
  let role = 'user';
  try {
    const rows = await query('SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1', [String(user.id)]);
    if (!rows.length) await query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'user') ON CONFLICT (user_id) DO NOTHING", [String(user.id)]);
    role = rows[0]?.role === 'admin' ? 'admin' : 'user';
  } catch (lookupError) {
    console.error('Could not load account role:', lookupError?.message || lookupError);
  }
  return { id: String(user.id), email: user.email, fullName: user.name || '', role };
}
export async function signIn({ email, password }) {
  const { data, error } = await auth.signIn.email({ email, password });
  if (error) throw new AuthError(401, authMessage(error, 'Email or password is incorrect.'));
  const user = data?.user;
  if (!user) throw new AuthError(401, 'Email or password is incorrect.');
  const rows = await query('SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1', [String(user.id)]);
  if (!rows.length) await query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'user') ON CONFLICT (user_id) DO NOTHING", [String(user.id)]);
  return { user: { id: String(user.id), email: user.email, fullName: user.name || '', role: rows[0]?.role === 'admin' ? 'admin' : 'user' } };
}
export async function signUp({ fullName, email, password, callbackURL }) {
  const { data, error } = await auth.signUp.email({ name: fullName, email, password, callbackURL });
  if (error) throw new AuthError(400, authMessage(error, 'We could not create your account.'));
  const user = data?.user;
  if (user) await query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'user') ON CONFLICT (user_id) DO NOTHING", [String(user.id)]);
  if (!user || !data?.session) return { needsConfirmation: true, email };
  return { user: { id: String(user.id), email: user.email, fullName: user.name || fullName, role: 'user' } };
}
export async function signOut() {
  const { error } = await auth.signOut();
  if (error) throw new AuthError(500, authMessage(error, 'We could not sign you out.'));
}

// Pesan error sama persis dengan Figma (02 · Daftar validasi).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Email wajib diisi';
  if (!EMAIL_RE.test(email.trim())) return 'Format email tidak valid';
  return undefined;
}

export function validateLogin(v: { email: string; password: string }): FieldErrors<'email' | 'password'> {
  return {
    email: validateEmail(v.email),
    password: v.password ? undefined : 'Password wajib diisi',
  };
}

export function validateRegister(v: {
  name: string;
  email: string;
  password: string;
  confirm: string;
  agree: boolean;
}): FieldErrors<'name' | 'email' | 'password' | 'confirm' | 'agree'> {
  return {
    name: v.name.trim() ? undefined : 'Nama wajib diisi',
    email: validateEmail(v.email),
    password: v.password.length >= 8 ? undefined : 'Password minimal 8 karakter',
    confirm: v.confirm && v.confirm === v.password ? undefined : 'Password tidak sama',
    agree: v.agree ? undefined : 'Setujui penggunaan data untuk melanjutkan',
  };
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}

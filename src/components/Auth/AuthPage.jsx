import { useState } from 'react';
import { BookOpen, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const OAUTH_PROVIDERS = [
  {
    id: 'google',
    label: 'Tiếp tục với Google',
  },
  // Sau này có thể mở thêm: { id: 'github', label: 'Tiếp tục với GitHub' }
];

function translateAuthError(error) {
  const msg = (error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu chưa đúng.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Kiểm tra hộp thư đến của bạn.';
  }
  if (msg.includes('user already registered')) {
    return 'Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.';
  }
  if (msg.includes('password should be at least')) {
    return 'Mật khẩu cần ít nhất 6 ký tự.';
  }
  if (msg.includes('unable to validate email address')) {
    return 'Địa chỉ email không hợp lệ.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'Phương thức đăng nhập này chưa được bật trong Supabase Dashboard.';
  }
  return error?.message || 'Có lỗi xảy ra. Vui lòng thử lại.';
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.73 4.34-5.27 4.34-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.15 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.14-1.27z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const { isConfigured, signInWithEmail, signUpWithEmail, signInWithOAuth } =
    useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoadingId, setOauthLoadingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Nhập đầy đủ email và mật khẩu.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        setErrorMsg('Mật khẩu cần tối thiểu 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Mật khẩu nhập lại chưa khớp.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        const res = await signUpWithEmail(email, password, fullName);
        if (!res?.session) {
          setSuccessMsg(
            'Đã tạo tài khoản. Kiểm tra email để xác nhận rồi đăng nhập.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      }
    } catch (err) {
      setErrorMsg(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuthClick = async (providerId) => {
    setErrorMsg('');
    setSuccessMsg('');
    setOauthLoadingId(providerId);
    try {
      await signInWithOAuth(providerId);
    } catch (err) {
      setErrorMsg(translateAuthError(err));
      setOauthLoadingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-paper px-5 py-10 text-ink">
      <div className="mx-auto w-full max-w-md">
        {/* Brand */}
        <div className="mb-7 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-surface text-ink">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Sổ Từ Vựng
            </h1>
            <p className="text-xs text-muted">
              Đăng nhập để đồng bộ từ vựng giữa máy tính và điện thoại
            </p>
          </div>
        </div>

        {/* Missing Env Notice */}
        {!isConfigured ? (
          <div className="rounded-md border border-terracotta/40 bg-surface p-6">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Chưa cấu hình kết nối Supabase
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Tạo file <code className="rounded-sm bg-paper px-1.5 py-0.5 text-xs text-ink">.env.local</code> ở thư mục gốc dự án với 2 biến sau (xem mẫu trong{' '}
              <code className="rounded-sm bg-paper px-1.5 py-0.5 text-xs text-ink">.env.example</code>):
            </p>
            <pre className="mt-3 overflow-x-auto rounded-md border border-ink/15 bg-paper p-3 font-mono text-xs text-ink">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...`}
            </pre>
            <p className="mt-3 text-xs text-muted">
              Sau khi tạo file <code className="text-ink">.env.local</code> và chạy script trong{' '}
              <code className="text-ink">supabase/schema.sql</code>, hãy khởi động lại{' '}
              <code className="text-ink">npm run dev</code>.
            </p>
          </div>
        ) : (
          <div className="rounded-md border border-ink/15 bg-surface p-6 sm:p-7">
            {/* Mode Tabs */}
            <div className="mb-6 grid grid-cols-2 rounded-md border border-ink/15 bg-paper p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-sm py-2 text-sm font-medium transition ${
                  mode === 'login'
                    ? 'bg-surface text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`rounded-sm py-2 text-sm font-medium transition ${
                  mode === 'signup'
                    ? 'bg-surface text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Tạo tài khoản
              </button>
            </div>

            {/* OAuth Providers (extensible list) */}
            <div className="space-y-2.5">
              {OAUTH_PROVIDERS.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  disabled={Boolean(oauthLoadingId) || submitting}
                  onClick={() => handleOAuthClick(provider.id)}
                  className="flex w-full items-center justify-center gap-2.5 rounded-md border border-ink/20 bg-paper px-4 py-2.5 text-sm font-medium text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {provider.id === 'google' && <GoogleMark />}
                  <span>
                    {oauthLoadingId === provider.id
                      ? 'Đang chuyển hướng...'
                      : provider.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-ink/15" />
              <span className="text-xs text-muted">hoặc bằng email</span>
              <div className="h-px flex-1 bg-ink/15" />
            </div>

            {/* Email / Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-xs font-medium text-ink"
                  >
                    Tên hiển thị (tùy chọn)
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      id="auth-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Tên của bạn"
                      className="w-full rounded-md border border-ink/15 bg-paper py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@example.com"
                    autoComplete="email"
                    className="w-full rounded-md border border-ink/15 bg-paper py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'Tối thiểu 6 ký tự' : 'Nhập mật khẩu'
                    }
                    autoComplete={
                      mode === 'signup' ? 'new-password' : 'current-password'
                    }
                    className="w-full rounded-md border border-ink/15 bg-paper py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                  />
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1 block text-xs font-medium text-ink"
                  >
                    Nhập lại mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      id="auth-confirm-password"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      autoComplete="new-password"
                      className="w-full rounded-md border border-ink/15 bg-paper py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted outline-none focus:border-ink"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <p className="rounded-md border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs font-medium text-terracotta">
                  {errorMsg}
                </p>
              )}

              {successMsg && (
                <p className="rounded-md border border-sage/40 bg-sage/10 px-3 py-2 text-xs font-medium text-sage">
                  {successMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || Boolean(oauthLoadingId)}
                className="w-full rounded-md bg-terracotta px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'login'
                    ? 'Đăng nhập'
                    : 'Tạo tài khoản'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

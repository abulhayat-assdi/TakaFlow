import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { ShieldCheck } from '@phosphor-icons/react';
import googleLogo from './assets/google-g.svg';
import type { Session } from '@supabase/supabase-js';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { auth, native, callback, openExternal } from './client';
import type { Copy } from './copy';
import { normalizeDigits } from '../../../../packages/shared/src/money';
import { Field, Notice } from '../demo/components';

const localAdminPasswordOnly =
  import.meta.env.DEV &&
  import.meta.env.MODE === 'local-runtime' &&
  import.meta.env.VITE_LOCAL_ADMIN_PASSWORD_ONLY === '1' &&
  ['127.0.0.1', 'localhost'].includes(location.hostname);

export function AuthGate({
  c,
  admin,
  children,
}: {
  c: Copy;
  admin: boolean;
  children: (session: Session) => ReactNode;
}) {
  const nativeCallback = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('flow') === 'recovery';
  });
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'verify'>(
    'login',
  );
  const [email, setEmail] = useState('');
  const [emailCodeStatus, setEmailCodeStatus] = useState<
    'invalid' | 'resent' | 'rate' | 'error' | null
  >(null);
  const [resendUntil, setResendUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!resendUntil) return;
    const update = () =>
      setSeconds(Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [resendUntil]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!auth) {
      setReady(true);
      return;
    }
    let cancelled = false;
    const url = new URL(location.href);
    const hash = url.searchParams.get('token_hash');
    let verifyingRecovery = Boolean(
      hash && url.searchParams.get('type') === 'recovery',
    );
    const { data } = auth.onAuthStateChange((event, current) => {
      if (cancelled) return;
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') {
        setRecovery(false);
        setMode('login');
      }
      setSession(current);
      if (!verifyingRecovery) setReady(true);
    });
    if (hash && verifyingRecovery) {
      setReady(false);
      setRecovery(true);
      url.searchParams.delete('token_hash');
      url.searchParams.delete('type');
      history.replaceState(null, '', url);
      void auth
        .verifyOtp({ token_hash: hash, type: 'recovery' })
        .then(({ error }) => {
          if (cancelled) return;
          verifyingRecovery = false;
          if (error) {
            setRecovery(false);
            setMessage(c.l('authError'));
          }
          setReady(true);
        });
    }
    const handleNative = async (raw: string) => {
      const incoming = new URL(raw);
      if (
        incoming.protocol !== 'com.takaflow.app:' ||
        incoming.hostname !== 'auth' ||
        incoming.pathname !== '/callback'
      )
        return;
      const tokenHash = incoming.searchParams.get('token_hash');
      const code = incoming.searchParams.get('code');
      if (cancelled || (!tokenHash && !code) || nativeCallback.current === raw)
        return;
      nativeCallback.current = raw;
      if (
        incoming.searchParams.get('type') === 'recovery' ||
        incoming.searchParams.get('flow') === 'recovery'
      )
        setRecovery(true);
      const result = tokenHash
        ? await auth!.verifyOtp({
            token_hash: tokenHash,
            type:
              incoming.searchParams.get('type') === 'recovery'
                ? 'recovery'
                : 'email',
          })
        : await auth!.exchangeCodeForSession(code!);
      void Browser.close().catch(() => undefined);
      if (!cancelled && result.error) {
        setRecovery(false);
        setMessage(c.l('authError'));
      }
    };
    const listener = native
      ? CapacitorApp.addListener(
          'appUrlOpen',
          (event) =>
            void handleNative(event.url).catch(() =>
              setMessage(c.l('authError')),
            ),
        )
      : null;
    if (native)
      void CapacitorApp.getLaunchUrl()
        .then((x) => x && handleNative(x.url))
        .catch(() => setMessage(c.l('authError')));
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
      void listener?.then((x) => x.remove());
    };
  }, []);
  const resetting = recovery && Boolean(session);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    const submittedEmail = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const redirectTo = native
      ? callback
      : location.origin + (admin ? '/admin' : '/');
    try {
      if (resetting) {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        setRecovery(false);
        const url = new URL(location.href);
        url.searchParams.delete('flow');
        history.replaceState(null, '', url);
        return;
      }
      if (mode === 'login') {
        const { error } = await auth.signInWithPassword({
          email: submittedEmail,
          password,
        });
        if (error?.code === 'email_not_confirmed') {
          startVerification(submittedEmail);
          return;
        }
        if (error) throw error;
      }
      if (mode === 'signup') {
        const { data, error } = await auth.signUp({
          email: submittedEmail,
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: { display_name: String(form.get('name') ?? '') },
          },
        });
        if (error) throw error;
        if (!data.session) {
          startVerification(submittedEmail);
          startResendTimer();
        }
      }
      if (mode === 'reset') {
        const { error } = await auth.resetPasswordForEmail(submittedEmail, {
          redirectTo,
        });
        if (error) throw error;
        setMessage(c.l('checkEmail'));
      }
    } catch {
      setMessage(c.l('authError'));
    } finally {
      setBusy(false);
    }
  }
  if (!auth) return <Notice kind="error">{c.l('setup')}</Notice>;
  if (!ready) return <p role="status">{c.b('loading')}</p>;
  if (session && !resetting)
    return admin && !localAdminPasswordOnly ? (
      <MfaGate
        key={session.user.id}
        session={session}
        c={c}
        render={children}
      />
    ) : (
      children(session)
    );
  const title = resetting
    ? c.l('newPassword')
    : mode === 'signup'
      ? c.b('signup')
      : mode === 'reset'
        ? c.l('recovery')
        : c.l('login');
  const description = c.l(
    resetting
      ? 'authPasswordHint'
      : mode === 'signup'
        ? 'authSignupHint'
        : mode === 'reset'
          ? 'authRecoveryHint'
          : 'authLoginHint',
  );
  function changeMode(next: typeof mode) {
    setMode(next);
    setEmailCodeStatus(null);
    setMessage('');
    requestAnimationFrame(() => document.getElementById('auth-title')?.focus());
  }
  function startVerification(address: string) {
    setEmail(address);
    changeMode('verify');
  }
  function startResendTimer() {
    setSeconds(60);
    setResendUntil(Date.now() + 60_000);
  }
  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || busy) return;
    const token = normalizeDigits(
      String(new FormData(event.currentTarget).get('emailCode') ?? '').trim(),
    );
    if (!/^[0-9]{6}$/.test(token)) {
      setEmailCodeStatus('invalid');
      return;
    }
    setBusy(true);
    setEmailCodeStatus(null);
    try {
      const { data, error } = await auth.verifyOtp({
        email,
        token,
        type: 'email',
      });
      if (error || !data.session) {
        setEmailCodeStatus(error?.status === 429 ? 'rate' : 'invalid');
      }
    } catch {
      setEmailCodeStatus('error');
    } finally {
      setBusy(false);
    }
  }
  async function resendEmailCode() {
    if (!auth || busy || seconds > 0) return;
    setBusy(true);
    setEmailCodeStatus(null);
    try {
      const { error } = await auth.resend({ type: 'signup', email });
      if (error?.status === 429) {
        startResendTimer();
        setEmailCodeStatus('rate');
      } else if (error) {
        setEmailCodeStatus('error');
      } else {
        startResendTimer();
        setEmailCodeStatus('resent');
      }
    } catch {
      setEmailCodeStatus('error');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'verify' && !resetting) {
    const statusKey =
      emailCodeStatus &&
      (
        {
          invalid: 'invalidEmailCode',
          resent: 'emailCodeResent',
          rate: 'emailCodeRate',
          error: 'authError',
        } as const
      )[emailCodeStatus];
    return (
      <AuthCard
        title={c.l('verifyEmail')}
        description={c.l('verifyEmailHint')}
        secure={admin}
      >
        <p className="auth-verification-address">{email}</p>
        <form
          className="saas-form auth-form"
          onSubmit={verifyEmail}
          aria-busy={busy}
        >
          <Field label={c.l('otp')}>
            <input
              name="emailCode"
              required
              maxLength={6}
              pattern="[0-9০-৯]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-invalid={emailCodeStatus === 'invalid' || undefined}
            />
          </Field>
          {statusKey && (
            <Notice kind={emailCodeStatus === 'resent' ? 'info' : 'error'}>
              {c.l(statusKey)}
            </Notice>
          )}
          <button className="primary auth-submit" disabled={busy}>
            {c.l('verify')}
          </button>
        </form>
        <div className="auth-footer">
          <button
            className="auth-link"
            disabled={busy || seconds > 0}
            onClick={() => void resendEmailCode()}
          >
            {c.l('resendEmailCode')}
          </button>
          <button
            className="auth-link"
            disabled={busy}
            onClick={() => changeMode('login')}
          >
            {c.l('backToSignIn')}
          </button>
        </div>
        {seconds > 0 && (
          <p className="auth-verification-countdown">
            {c.l('resendIn')}{' '}
            {new Intl.NumberFormat(document.documentElement.lang).format(
              seconds,
            )}
            s
          </p>
        )}
      </AuthCard>
    );
  }
  async function googleSignIn() {
    if (!auth || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback, skipBrowserRedirect: native },
      });
      if (error) throw error;
      if (native && data.url) await openExternal(data.url);
    } catch {
      setMessage(c.l('authError'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthCard title={title} description={description} secure={admin}>
      <form className="saas-form auth-form" onSubmit={submit} aria-busy={busy}>
        {!resetting && (
          <Field label={c.t('email')}>
            <input
              key={mode}
              name="email"
              defaultValue={email}
              required
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
            />
          </Field>
        )}
        {!resetting && mode === 'signup' && (
          <Field label={c.l('name')}>
            <input name="name" maxLength={80} required autoComplete="name" />
          </Field>
        )}
        {(resetting || mode !== 'reset') && (
          <Field label={resetting ? c.l('newPassword') : c.l('password')}>
            <input
              name="password"
              required
              type="password"
              minLength={resetting || mode === 'signup' ? 8 : 1}
              autoComplete={
                resetting || mode === 'signup'
                  ? 'new-password'
                  : 'current-password'
              }
            />
          </Field>
        )}
        {!resetting && mode === 'login' && (
          <button
            type="button"
            className="auth-link auth-forgot"
            onClick={() => changeMode('reset')}
          >
            {c.l('forgotPassword')}
          </button>
        )}
        {message && (
          <Notice kind={message === c.l('authError') ? 'error' : 'info'}>
            {message}
          </Notice>
        )}
        <button className="primary auth-submit" disabled={busy}>
          {resetting ? c.l('save') : title}
        </button>
      </form>
      {!resetting &&
        !admin &&
        mode !== 'reset' &&
        import.meta.env.VITE_GOOGLE_SIGN_IN_ENABLED !== 'false' && (
          <>
            <div className="auth-divider">
              <span>{c.l('authOr')}</span>
            </div>
            <button
              className="auth-google"
              type="button"
              disabled={busy}
              onClick={() => void googleSignIn()}
            >
              <img src={googleLogo} width={20} height={20} alt="" />
              {c.b('google')}
            </button>
          </>
        )}
      {!resetting && (
        <div className="auth-footer">
          {mode === 'login' && !admin && (
            <>
              <span>{c.l('noAccount')}</span>
              <button
                className="auth-link"
                onClick={() => changeMode('signup')}
              >
                {c.b('signup')}
              </button>
            </>
          )}
          {mode === 'signup' && (
            <>
              <span>{c.l('haveAccount')}</span>
              <button className="auth-link" onClick={() => changeMode('login')}>
                {c.l('login')}
              </button>
            </>
          )}
          {mode === 'reset' && (
            <button className="auth-link" onClick={() => changeMode('login')}>
              {c.l('backToSignIn')}
            </button>
          )}
        </div>
      )}
      {!admin && (
        <div className="auth-footer">
          <a href="/privacy">{c.b('privacy')}</a>
        </div>
      )}
    </AuthCard>
  );
}

function AuthCard({
  title,
  description,
  secure,
  children,
}: {
  title: string;
  description: string;
  secure?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="live-auth" aria-labelledby="auth-title">
      <div className="auth-intro">
        <span className="auth-emblem" aria-hidden="true">
          {secure ? <ShieldCheck size={25} weight="duotone" /> : '৳'}
        </span>
        <h1 id="auth-title" tabIndex={-1}>
          {title}
        </h1>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}

function MfaGate({
  session,
  c,
  render,
}: {
  session: Session;
  c: Copy;
  render: (session: Session) => ReactNode;
}) {
  const [level, setLevel] = useState<'loading' | 'aal1' | 'aal2'>('loading');
  const [factor, setFactor] = useState('');
  const [reauth, setReauth] = useState(false);
  const [qr, setQr] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [verifying, setVerifying] = useState(false);
  useEffect(() => {
    let active = true;
    void auth!.mfa
      .getAuthenticatorAssuranceLevel(session.access_token)
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error || !data) {
          setError(true);
          setLevel('aal1');
          return;
        }
        if (data.currentLevel === 'aal2') {
          setLevel('aal2');
          return;
        }
        const list = await auth!.mfa.listFactors();
        if (active) {
          setError(Boolean(list.error));
          setFactor(
            list.data?.totp.find((f) => f.status === 'verified')?.id ?? '',
          );
          setLevel('aal1');
        }
      });
    return () => {
      active = false;
    };
  }, [session.access_token]);

  async function enrollAuthenticator() {
    setEnrolling(true);
    setError(false);
    try {
      const mfa = auth!.mfa;
      const { data: factors, error: listError } = await mfa.listFactors();
      if (listError) throw listError;
      const verified = factors.totp[0];
      if (verified) {
        setFactor(verified.id);
        return;
      }

      // A reload loses the setup QR code. Remove only the unfinished enrollment
      // created by this screen before asking the provider for a new QR code.
      const pending = factors.all.find(
        (factor) =>
          factor.factor_type === 'totp' &&
          factor.status === 'unverified' &&
          !factor.friendly_name,
      );
      if (pending) {
        const { error } = await mfa.unenroll({ factorId: pending.id });
        if (error) throw error;
      }

      const { data, error } = await mfa.enroll({ factorType: 'totp' });
      if (error) throw error;
      setFactor(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch {
      setError(true);
    } finally {
      setEnrolling(false);
    }
  }

  if (level === 'aal2' && !reauth)
    return (
      <>
        <div className="live-admin-tools">
          <button
            onClick={() => {
              setReauth(true);
              void auth!.mfa.listFactors().then(({ data, error }) => {
                if (error) setError(true);
                else
                  setFactor(
                    data.totp.find((f) => f.status === 'verified')?.id ?? '',
                  );
              });
            }}
          >
            {c.l('mfa')}
          </button>
        </div>
        {render(session)}
      </>
    );
  if (level === 'loading') return <p role="status">{c.b('loading')}</p>;
  return (
    <AuthCard
      title={c.l('mfa')}
      description={c.l(factor ? 'authMfaHint' : 'authMfaSetupHint')}
      secure
    >
      {error && <Notice kind="error">{c.l('authError')}</Notice>}
      {!factor && !reauth && (
        <button disabled={enrolling} onClick={() => void enrollAuthenticator()}>
          {c.l('enroll')}
        </button>
      )}
      {qr && (
        <div className="auth-qr">
          <img width={170} height={170} src={qr} alt={c.l('enroll')} />
          <code>{secret}</code>
        </div>
      )}
      {factor && (
        <form
          className="saas-form auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (verifying) return;
            setVerifying(true);
            const code = normalizeDigits(
              String(new FormData(event.currentTarget).get('otp')),
            );
            void auth!.mfa
              .challengeAndVerify({ factorId: factor, code })
              .then(({ error }) => {
                setError(Boolean(error));
                if (!error) setReauth(false);
              })
              .catch(() => setError(true))
              .finally(() => setVerifying(false));
          }}
        >
          <Field label={c.l('otp')}>
            <input
              name="otp"
              required
              pattern="[0-9০-৯]{6}"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </Field>
          <button className="primary auth-submit" disabled={verifying}>
            {c.l('verify')}
          </button>
        </form>
      )}
      <div className="auth-footer">
        <button className="auth-link" onClick={() => void auth!.signOut()}>
          {c.l('signOut')}
        </button>
      </div>
    </AuthCard>
  );
}

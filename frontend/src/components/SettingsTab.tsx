import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ShieldCheck, ShieldOff, Copy, Check, QrCode, KeyRound, Lock, AlertTriangle } from 'lucide-react';
import { adminFetch } from '../api';

type TotpSource = 'env' | 'db' | 'none';

interface TwoFactorStatus {
  enabled: boolean;
  source: TotpSource;
}

interface SetupPayload {
  secret: string;
  otpauthUri: string;
}

function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

export const SettingsTab: React.FC = () => {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupData, setSetupData] = useState<SetupPayload | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [verifyCode, setVerifyCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedField, setCopiedField] = useState<'secret' | 'uri' | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await adminFetch('/api/admin/2fa');
      if (res.ok) {
        const json = (await res.json()) as TwoFactorStatus;
        setStatus(json);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (!setupData?.otpauthUri) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(setupData.otpauthUri, {
      width: 200,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [setupData]);

  const copyText = (value: string, field: 'secret' | 'uri') => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleStartSetup = async () => {
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await adminFetch('/api/admin/2fa/setup', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to start 2FA setup.');
        return;
      }
      setSetupData(json as SetupPayload);
      setVerifyCode('');
    } catch {
      setError('Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await adminFetch('/api/admin/2fa/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: verifyCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Invalid verification code.');
        return;
      }
      setStatus({ enabled: true, source: 'db' });
      setSetupData(null);
      setVerifyCode('');
      setSuccessMsg('Two-factor authentication is now enabled for dashboard logins.');
    } catch {
      setError('Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disableCode.trim()) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await adminFetch('/api/admin/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: disableCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to disable 2FA.');
        return;
      }
      setStatus({ enabled: false, source: 'none' });
      setShowDisableConfirm(false);
      setDisableCode('');
      setSuccessMsg('Two-factor authentication has been disabled.');
    } catch {
      setError('Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-white">Security &amp; Settings</h2>
        <p className="text-slate-400 text-sm">Configure dashboard authentication and two-factor security</p>
      </div>

      <div className="glass-panel p-6 rounded-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-brand-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Two-Factor Authentication (TOTP)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Require a 6-digit code from an authenticator app (Google Authenticator, 1Password, Aegis) when signing in.
              </p>
            </div>
          </div>

          {!loading && status && (
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border self-start sm:self-center shrink-0 ${
                status.enabled
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {status.source === 'env'
                ? 'Enabled (Env)'
                : status.enabled
                ? 'Enabled'
                : 'Disabled'}
            </span>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-rose-400 text-xs bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 text-emerald-400 text-xs bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {loading && (
          <p className="text-sm text-slate-500">Loading 2FA status...</p>
        )}

        {!loading && status?.source === 'env' && (
          <div className="bg-dark-900/70 border border-slate-800 rounded-xl p-4 text-xs text-slate-400 space-y-1">
            <p className="text-slate-200 font-medium">Managed by server environment</p>
            <p>
              2FA is enforced via the <span className="font-mono text-slate-300">ADMIN_TOTP_SECRET</span> environment variable and cannot be changed from the dashboard.
            </p>
          </div>
        )}

        {!loading && status?.source === 'none' && !setupData && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
            <p className="text-xs text-slate-400">
              2FA is currently off. Only <span className="font-mono text-slate-300">ADMIN_SECRET</span> is required to unlock the dashboard.
            </p>
            <button
              onClick={handleStartSetup}
              disabled={submitting}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white text-sm font-medium rounded-xl shadow-lg shadow-brand-500/20 transition shrink-0"
            >
              <QrCode className="w-4 h-4" />
              {submitting ? 'Generating...' : 'Set Up Authenticator'}
            </button>
          </div>
        )}

        {!loading && status?.source === 'none' && setupData && (
          <div className="space-y-5 pt-4 border-t border-slate-800/80">
            <div className="grid grid-cols-1 sm:grid-cols-[auto,1fr] gap-5 items-start">
              <div className="bg-white p-3 rounded-xl inline-flex items-center justify-center self-center sm:self-start">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Authenticator QR Code" className="w-44 h-44" />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-500">
                    Generating QR...
                  </div>
                )}
              </div>

              <div className="space-y-3 min-w-0">
                <div>
                  <h4 className="text-sm font-semibold text-white">1. Scan QR Code</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Open your authenticator app and scan this QR code, or enter the setup key manually.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Manual Setup Key</label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-dark-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-amber-300 break-all">
                      {formatSecret(setupData.secret)}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(setupData.secret, 'secret')}
                      className="p-2 bg-dark-900 border border-slate-700 hover:border-slate-500 rounded-xl text-slate-300 transition"
                      title="Copy secret key"
                    >
                      {copiedField === 'secret' ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => copyText(setupData.otpauthUri, 'uri')}
                  className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 transition"
                >
                  {copiedField === 'uri' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied otpauth:// URI
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy otpauth:// URI
                    </>
                  )}
                </button>
              </div>
            </div>

            <form onSubmit={handleEnable} className="space-y-3 pt-4 border-t border-slate-800/80">
              <div>
                <h4 className="text-sm font-semibold text-white">2. Verify &amp; Activate</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Enter the 6-digit code shown in your authenticator app to confirm setup.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  className="w-full sm:w-48 bg-dark-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-500 font-mono tracking-widest"
                  required
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={submitting || verifyCode.trim().length < 6}
                    className="px-4 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white text-sm font-medium rounded-xl shadow-lg shadow-brand-500/20 transition"
                  >
                    {submitting ? 'Verifying...' : 'Verify & Enable 2FA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSetupData(null);
                      setVerifyCode('');
                      setError('');
                    }}
                    className="px-4 py-2.5 text-slate-400 hover:text-white text-sm font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {!loading && status?.source === 'db' && (
          <div className="space-y-4 pt-3 border-t border-slate-800/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Authenticator verification is active for dashboard logins. Machine access via the{' '}
                <span className="font-mono text-slate-300">x-admin-secret</span> header remains exempt.
              </p>
              {!showDisableConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDisableConfirm(true);
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="flex items-center gap-2 px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-medium transition shrink-0"
                >
                  <ShieldOff className="w-4 h-4" /> Disable 2FA
                </button>
              )}
            </div>

            {showDisableConfirm && (
              <form
                onSubmit={handleDisable}
                className="bg-dark-900/70 border border-rose-500/20 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Enter your current 6-digit authenticator code to disable 2FA.</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1 sm:max-w-xs">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="6-digit code"
                      maxLength={6}
                      value={disableCode}
                      onChange={(e) => setDisableCode(e.target.value)}
                      className="w-full bg-dark-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-rose-500 font-mono tracking-widest"
                      required
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={submitting || disableCode.trim().length < 6}
                      className="px-4 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white text-xs font-medium rounded-xl transition"
                    >
                      {submitting ? 'Disabling...' : 'Confirm Disable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDisableConfirm(false);
                        setDisableCode('');
                        setError('');
                      }}
                      className="px-3 py-2 text-slate-400 hover:text-white text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

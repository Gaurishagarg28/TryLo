import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Bug,
  Terminal,
  X,
  Send,
  ShoppingCart,
} from 'lucide-react';
import {
  getWidgetPublicConfig,
  submitWidgetBug,
  type WidgetPublicConfigResponse,
} from '../api/releaseGate';
import { Button } from '../components/ui/Button';

export const WidgetSandboxPage: React.FC = () => {
  const { campaignId } = useParams<{ campaignId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [config, setConfig] = useState<WidgetPublicConfigResponse | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);

  const effectiveConfigError =
    !campaignId || !token ? 'Missing campaign ID or widget token.' : configError;

  // Simulated staging telemetry buffers matching trylo-widget.js
  const [consoleErrors, setConsoleErrors] = useState<string[]>([]);
  const [networkFailures, setNetworkFailures] = useState<Array<{ url: string; status: number }>>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<string[]>([
    'a.nav-pricing @ /staging/checkout',
  ]);
  const [simStatus, setSimStatus] = useState<string | null>(null);

  // Widget bug report form state
  const [bugTitle, setBugTitle] = useState('');
  const [bugSeverity, setBugSeverity] = useState<'critical' | 'high' | 'medium' | 'low'>('critical');
  const [bugDesc, setBugDesc] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!campaignId || !token) return;
    getWidgetPublicConfig(campaignId, token)
      .then((res) => {
        setConfig(res);
        if (res.testing_tasks.length > 0) {
          setSelectedTaskId(res.testing_tasks[0].id);
        }
      })
      .catch((err) => {
        setConfigError(err?.message || 'Unable to load widget configuration.');
      });
  }, [campaignId, token]);

  const handleSimulateHealthyCheckout = () => {
    setBreadcrumbs((prev) => [...prev.slice(-4), 'button#apply-coupon @ /staging/checkout']);
    setSimStatus('Coupon code BETA20 applied cleanly (HTTP 200).');
  };

  const handleTriggerBrokenCheckout = () => {
    const errMsg = "TypeError: Cannot read properties of undefined (reading 'paymentIntentId') at CheckoutForm.tsx:142";
    const netFail = { url: '/api/staging/payments/confirm', status: 500 };

    setConsoleErrors((prev) => [...prev.slice(-4), errMsg]);
    setNetworkFailures((prev) => [...prev.slice(-4), netFail]);
    setBreadcrumbs((prev) => [...prev.slice(-4), 'button#complete-purchase @ /staging/checkout']);
    setSimStatus('Simulated payment confirmation crash (HTTP 500 + Console TypeError captured by widget).');

    if (!bugTitle) {
      setBugTitle('Checkout confirmation crashes with HTTP 500 on Complete Purchase');
    }
    if (!bugDesc) {
      setBugDesc('Clicking Complete Purchase throws a TypeError and returns HTTP 500 from /api/staging/payments/confirm.');
    }
    setIsWidgetOpen(true);
  };

  const handleSubmitCapturedBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignId || !token) return;
    if (bugTitle.trim().length < 3 || bugDesc.trim().length < 5) {
      setSubmitBanner('Please enter both a short summary and bug description.');
      return;
    }

    setSubmitting(true);
    setSubmitBanner(null);
    try {
      const res = await submitWidgetBug(campaignId, token, {
        title: bugTitle.trim(),
        description: bugDesc.trim(),
        severity: bugSeverity,
        task_id: selectedTaskId || null,
        route_url: `${window.location.origin}/staging/checkout`,
        clicked_selector: breadcrumbs[breadcrumbs.length - 1] || 'button#complete-purchase',
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        user_agent: navigator.userAgent,
        console_errors: consoleErrors,
        network_failures: networkFailures,
        breadcrumbs,
      });
      setSubmitBanner(`Bug ${res.feedback_id.slice(0, 8)} captured & synced to TryLo dashboard.`);
      setBugTitle('');
      setBugDesc('');
    } catch (err: unknown) {
      setSubmitBanner(err instanceof Error ? err.message : 'Failed to submit captured report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5ED] text-[#102A35] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/founder/campaigns/${campaignId}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#087C80] hover:text-[#07545A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Campaign &amp; Release Gate</span>
          </Link>

          <span className="px-3 py-1 rounded-full bg-white border border-[#DCE7E3] text-xs font-bold text-[#07545A]">
            Staging App Demo &bull; TryLo Widget Embedded
          </span>
        </div>

        {effectiveConfigError && (
          <div className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] p-4 text-xs text-[#B91C1C]">
            {effectiveConfigError}
          </div>
        )}

        {/* Simulated Target Startup App */}
        <div className="rounded-3xl bg-white border border-[#DCE7E3] shadow-sm overflow-hidden">
          <div className="bg-[#102A35] text-white px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="h-5 w-5 text-[#D7EFEB]" />
              <div>
                <h1 className="text-sm font-extrabold">
                  {config ? `${config.startup_name} — Staging Checkout` : 'Staging App Preview'}
                </h1>
                <p className="text-[11px] text-[#DCE7E3]">
                  Simulate user interactions below, then report a captured bug via the bottom-right widget.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#D7EFEB]">/staging/checkout</span>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-7 space-y-4">
              <h2 className="text-base font-extrabold text-[#102A35]">Order Summary (Staging)</h2>
              <div className="rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#52656B]">Pro Annual Workspace Plan</span>
                  <span className="font-bold text-[#102A35]">₹4,999</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52656B]">GST (18%)</span>
                  <span className="font-bold text-[#102A35]">₹900</span>
                </div>
                <div className="pt-2 border-t border-[#DCE7E3] flex justify-between text-sm font-extrabold">
                  <span>Total</span>
                  <span>₹5,899</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSimulateHealthyCheckout}
                >
                  Apply Coupon (Healthy 200)
                </Button>
                <button
                  type="button"
                  onClick={handleTriggerBrokenCheckout}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white cursor-pointer transition-colors"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Trigger Broken Checkout (HTTP 500)</span>
                </button>
              </div>

              {simStatus && (
                <div className="rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] p-3 text-xs font-medium text-[#102A35]">
                  {simStatus}
                </div>
              )}
            </div>

            <div className="md:col-span-5 rounded-2xl bg-[#102A35] text-white p-4 font-mono text-[11px] space-y-2.5">
              <div className="flex items-center gap-1.5 text-[#D7EFEB] font-bold uppercase text-[10px]">
                <Terminal className="h-3.5 w-3.5" />
                <span>Live Widget Telemetry Buffer</span>
              </div>
              <div>Route: /staging/checkout</div>
              <div>Console Errors: {consoleErrors.length}</div>
              <div>Network Failures: {networkFailures.length}</div>
              <div>Breadcrumbs: {breadcrumbs.length}</div>
              {consoleErrors.length > 0 && (
                <div className="pt-2 border-t border-white/15 text-[#FECACA] break-words">
                  {consoleErrors[consoleErrors.length - 1]}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating TryLo Beta Widget Pill & Drawer */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
        {isWidgetOpen && (
          <div className="w-[360px] max-w-[calc(100vw-2rem)] rounded-3xl bg-white border border-[#DCE7E3] shadow-2xl overflow-hidden">
            <div className="bg-[#102A35] text-white px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-xs font-extrabold">TryLo Beta Capture</div>
                <div className="text-[11px] text-[#D7EFEB] truncate max-w-[260px]">
                  {config ? `${config.startup_name} · ${config.campaign_title}` : 'Campaign Widget'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsWidgetOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
                aria-label="Close widget"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCapturedBug} className="p-4 bg-[#F6F5ED] space-y-3">
              {config && config.testing_tasks.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#07545A] block">
                    Linked Beta Task
                  </label>
                  <select
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#DCE7E3] px-3 py-1.5 text-xs text-[#102A35]"
                  >
                    {config.testing_tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <input
                type="text"
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
                placeholder="Bug title..."
                className="w-full rounded-xl bg-white border border-[#DCE7E3] px-3 py-2 text-xs text-[#102A35]"
              />

              <select
                value={bugSeverity}
                onChange={(e) =>
                  setBugSeverity(e.target.value as 'critical' | 'high' | 'medium' | 'low')
                }
                className="w-full rounded-xl bg-white border border-[#DCE7E3] px-3 py-2 text-xs text-[#102A35]"
              >
                <option value="critical">Critical Blocker</option>
                <option value="high">High Severity</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <textarea
                rows={3}
                value={bugDesc}
                onChange={(e) => setBugDesc(e.target.value)}
                placeholder="Describe what failed..."
                className="w-full rounded-xl bg-white border border-[#DCE7E3] px-3 py-2 text-xs text-[#102A35]"
              />

              <div className="rounded-xl bg-white border border-[#DCE7E3] px-3 py-2 text-[11px] text-[#52656B]">
                Auto-capture attached: <strong>{consoleErrors.length}</strong> console error(s),{' '}
                <strong>{networkFailures.length}</strong> failed request(s)
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#087C80] hover:bg-[#07545A] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? 'Syncing to TryLo...' : 'Submit Captured Bug to TryLo'}</span>
              </button>

              {submitBanner && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#07545A]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{submitBanner}</span>
                </div>
              )}
            </form>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsWidgetOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#087C80] hover:bg-[#07545A] text-white text-xs font-bold shadow-lg border border-[#07545A] cursor-pointer transition-colors"
        >
          <Bug className="h-4 w-4" />
          <span>TryLo Beta · Report Bug</span>
        </button>
      </div>
    </div>
  );
};

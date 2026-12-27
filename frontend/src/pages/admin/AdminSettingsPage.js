import React from 'react';
import { ExternalLink, Lock, Server, ShieldCheck } from 'lucide-react';
import { PageSceneBanner } from '../../components/common/PageSceneGraphics';

export function AdminSettingsPage() {
  const isProd = process.env.REACT_APP_ENVIRONMENT === 'production';
  const apiBase = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080/api';
  const swaggerUrl = `${apiBase.replace(/\/api\/?$/, '')}/swagger-ui.html`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageSceneBanner
        scene="admin-settings"
        eyebrow="Configuration"
        title="Platform Settings"
        subtitle="Runtime configuration, scheduling defaults, and developer documentation reference."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="ss-card p-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-lavender text-brand-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-brand-slate">Authentication & Token Policy</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-600">
            <li>• Access JWT TTL: <strong>15 minutes</strong> (in-memory only)</li>
            <li>• Refresh Token: <strong>HttpOnly Cookie</strong> with SHA-256 DB storage</li>
            <li>• Reuse Detection: Revokes full token family on replay</li>
            <li>• CSRF Guard: Origin check + <code>X-Requested-With: SlotSync</code></li>
            <li>• Password Hashing: BCrypt (strength 10)</li>
          </ul>
        </div>

        <div className="ss-card p-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
            <Server className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-brand-slate">Scheduling Engine Defaults</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-600">
            <li>• Concurrency Control: <strong>Pessimistic Row Locks</strong> (<code>FOR UPDATE</code>)</li>
            <li>• Waitlist Offer Window: <strong>15 min</strong> (configurable via env)</li>
            <li>• Reminder Lead Time: <strong>30 min</strong> before start</li>
            <li>• Queue Weights: Wait 40% · Urgency 30% · Misses 20% · Fairness 10%</li>
            <li>• Migrations: Flyway (<code>V1</code>–<code>V6</code>)</li>
          </ul>
        </div>
      </div>

      <div className="ss-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-brand-slate">OpenAPI / Swagger Documentation</h2>
            <p className="text-xs text-slate-500">
              {isProd
                ? 'OpenAPI JSON and Swagger UI are intentionally disabled in production for security.'
                : 'Environment-driven secrets are never exposed via the UI. Swagger is enabled in development mode.'}
            </p>
          </div>
        </div>
        {!isProd ? (
          <a href={swaggerUrl} target="_blank" rel="noreferrer" className="ss-btn-secondary text-xs">
            Open Swagger UI <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="rounded-xl border border-cobalt/15 bg-cobalt-ice/60 px-3 py-1.5 text-xs font-bold text-cobalt">
            Disabled in Prod
          </span>
        )}
      </div>
    </div>
  );
}

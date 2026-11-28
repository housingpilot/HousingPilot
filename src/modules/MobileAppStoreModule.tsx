import React, { useState } from 'react';
import {
  AlertOctagon,
  Apple,
  Car,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  Package,
  Receipt,
  Share2,
  ShieldCheck,
  Smartphone,
  Terminal,
  UserCheck,
  Users,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { PageHeader, SecondaryButton } from '../components/ui/Primitives';

const STORE_COMMANDS = `# 1. Build the production web bundle
npm run build

# 2. Initialize Capacitor native Android & iOS projects (uses capacitor.config.ts)
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor/push-notifications
npx cap add android
npx cap add ios
npx cap sync

# 3. Google Play Store (Android): open Android Studio -> Build -> Generate Signed Bundle (.aab)
npx cap open android

# 4. Apple App Store (iOS, requires macOS + Xcode): Archive -> Distribute to App Store Connect (.ipa)
npx cap open ios`;

const BUBBLEWRAP_COMMANDS = `# Fastest Google Play Store (Android) wrapper using your live PWA manifest
npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://housingpilot.ai.studio/manifest.webmanifest
bubblewrap build`;

export function MobileAppStoreModule() {
  const {
    activeSociety,
    activeUser,
    setActiveSection,
    scopedVisitors,
    scopedDailyHelp,
    scopedParcelsAndPasses,
    scopedInvoices,
    notify,
  } = useSociety();

  const [copiedCmd, setCopiedCmd] = useState<'capacitor' | 'bubblewrap' | 'link' | null>(null);

  const pendingDuesCount = scopedInvoices.filter((i) => i.status !== 'Paid').length;
  const insideVisitors = scopedVisitors.filter((v) => v.status === 'Inside').length;
  const insideHelp = scopedDailyHelp.filter((d) => d.insideStatus === 'Inside').length;
  const atGateParcels = scopedParcelsAndPasses.filter((p) => p.status === 'At Gate').length;

  const liveInstallUrl =
    typeof window !== 'undefined' && window.location.origin
      ? `${window.location.origin}/`
      : 'https://housingpilot.ai.studio/';

  const copyText = (text: string, type: 'capacitor' | 'bubblewrap' | 'link', title: string, desc: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedCmd(type);
    notify('success', title, desc);
    window.setTimeout(() => setCopiedCmd(null), 2500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mobile App, Google Play Store & Apple App Store"
        subtitle="Instant Android & iOS mobile installation (PWA) + store-ready packaging for Google Play Store (Android) and Apple App Store (iOS)"
        actions={<PWAInstallButton variant="prominent" />}
      />

      {/* Transparent Store Publishing Notice */}
      <div className="bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
        <Info className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-950 dark:text-amber-100 space-y-1.5 leading-relaxed">
          <div className="font-semibold">
            Why HousingPilot does not appear in Google Play Store (Android) or Apple App Store (iOS) automatically
          </div>
          <p className="text-amber-900/90 dark:text-amber-200/90">
            Both stores require the app owner to submit signed native packages under their own verified developer accounts:{' '}
            <strong>Google Play Console</strong> for <strong>Android</strong> ($25 one-time fee) and{' '}
            <strong>Apple Developer Program</strong> for <strong>iOS / iPhone</strong> ($99/year). Meanwhile,{' '}
            <strong>anyone can install HousingPilot on Android or iPhone right now</strong> via the one-tap mobile app installer below—full-screen with a home-screen icon and offline caching.
          </p>
        </div>
      </div>

      {/* Top Two-Column Split: Mobile App Showcase + Interactive Resident Quick Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Brand Visual & Instant Install Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-56 overflow-hidden bg-[#0A192F]">
            <img
              src="/src/assets/images/luxury_society_courtyard_1795778096513.jpg"
              alt="Modern gated community residential complex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/95 via-[#0A192F]/50 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end gap-4">
              <img
                src="/pwa-512x512.png"
                alt="HousingPilot mobile app icon"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl border-2 border-white/25 shadow-lg shrink-0 object-cover"
              />
              <div className="min-w-0 text-white">
                <h2 className="font-display text-xl font-bold tracking-tight">HousingPilot Mobile</h2>
                <p className="text-xs text-slate-200 mt-0.5">
                  Resident, Admin & Gate App · Bundle / Package ID <span className="font-mono">com.housingpilot.app</span>
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#0A192F] dark:text-white flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-teal-600" /> Instant Install (Today)
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Install directly on <strong>Android (Chrome)</strong> and <strong>iPhone (Safari → Share → Add to Home Screen)</strong> with offline support and 192px/512px/180px PNG icons.
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#0A192F] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Google Play Store (Android)
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Ready for Android <span className="font-mono">.aab</span> via <span className="font-mono">capacitor.config.ts</span> or <strong>PWABuilder / Bubblewrap TWA</strong> with <span className="font-mono">/.well-known/assetlinks.json</span>.
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#0A192F] dark:text-white flex items-center gap-1.5">
                  <Apple className="w-4 h-4 text-slate-700 dark:text-slate-200" /> Apple App Store (iOS)
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Ready for iPhone/iPad <span className="font-mono">.ipa</span> via Capacitor Xcode or PWABuilder iOS package with <span className="font-mono">/.well-known/apple-app-site-association</span>.
                </p>
              </div>
            </div>

            {/* Shareable Resident Install Link + Store Icon Downloads */}
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Shareable Mobile App Install Link (Android & iOS)
                  </div>
                  <div className="text-xs font-mono font-semibold text-[#0A192F] dark:text-white truncate mt-0.5">
                    {liveInstallUrl}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    onClick={() =>
                      copyText(
                        liveInstallUrl,
                        'link',
                        'Install link copied',
                        'Share this link with society admins and residents to install HousingPilot on Android or iPhone.'
                      )
                    }
                    className="!min-h-[36px] !text-xs"
                  >
                    <Share2 className="w-3.5 h-3.5" /> {copiedCmd === 'link' ? 'Copied' : 'Copy Link'}
                  </SecondaryButton>
                  <PWAInstallButton />
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Store-Ready App Icons:</span>
                <a
                  href="/pwa-512x512.png"
                  download="housingpilot-play-store-512x512.png"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 transition-colors font-medium"
                >
                  <Download className="w-3 h-3 text-emerald-600" /> Play Store 512px PNG
                </a>
                <a
                  href="/pwa-1024x1024.png"
                  download="housingpilot-app-store-1024x1024.png"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 transition-colors font-medium"
                >
                  <Download className="w-3 h-3 text-slate-700 dark:text-slate-200" /> App Store 1024px PNG
                </a>
                <a
                  href="/pwa-maskable-512x512.png"
                  download="housingpilot-android-maskable-512x512.png"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 transition-colors font-medium"
                >
                  <Download className="w-3 h-3 text-teal-600" /> Android Adaptive Icon
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Live Mobile Resident Companion Preview */}
        <div className="lg:col-span-5 bg-[#0A192F] text-white border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-xs text-teal-400 font-medium">Mobile Companion Quick Actions</div>
                <div className="font-display text-base font-bold mt-0.5 truncate">
                  {activeSociety.name || 'HousingPilot Workspace'}
                </div>
              </div>
              <div className="text-right text-xs text-slate-300 font-mono">
                {activeUser.flatNumber || activeUser.role}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveSection('visitors')}
                className="text-left p-3.5 rounded-xl bg-white/8 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <UserCheck className="w-4.5 h-4.5 text-teal-400" />
                <div className="mt-2 text-xs font-semibold">Pre-Approve Visitor</div>
                <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{insideVisitors} inside campus</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('deliveries-passes')}
                className="text-left p-3.5 rounded-xl bg-white/8 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <Package className="w-4.5 h-4.5 text-amber-400" />
                <div className="mt-2 text-xs font-semibold">Leave at Gate</div>
                <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{atGateParcels} parcel(s) at gate</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('daily-help')}
                className="text-left p-3.5 rounded-xl bg-white/8 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <Users className="w-4.5 h-4.5 text-emerald-400" />
                <div className="mt-2 text-xs font-semibold">Daily Help Status</div>
                <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{insideHelp} checked in</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('billing')}
                className="text-left p-3.5 rounded-xl bg-white/8 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <Receipt className="w-4.5 h-4.5 text-sky-400" />
                <div className="mt-2 text-xs font-semibold">Pay Maintenance</div>
                <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{pendingDuesCount} open bill(s)</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('vehicles-parking')}
                className="text-left p-3.5 rounded-xl bg-white/8 hover:bg-white/14 transition-colors cursor-pointer"
              >
                <Car className="w-4.5 h-4.5 text-slate-200" />
                <div className="mt-2 text-xs font-semibold">Vehicle Lookup</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Wrong-parking alert</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('community-hub')}
                className="text-left p-3.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 transition-colors cursor-pointer"
              >
                <AlertOctagon className="w-4.5 h-4.5 text-red-400" />
                <div className="mt-2 text-xs font-semibold text-red-200">Emergency SOS</div>
                <div className="text-[11px] text-red-300/80 mt-0.5">Instant guard panic</div>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400">
            All actions write directly to your isolated Cloud Firestore society workspace.
          </div>
        </div>
      </section>

      {/* Play Store & App Store Packaging Commands + Readiness Checklist */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-teal-600" />
                Google Play Store (Android .aab) & Apple App Store (iOS .ipa) Packaging
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Export your repository and run these commands locally with <span className="font-mono">capacitor.config.ts</span>, or paste your published URL into <strong>PWABuilder</strong> to generate store packages in minutes.
              </p>
            </div>
            <SecondaryButton
              onClick={() =>
                copyText(
                  STORE_COMMANDS,
                  'capacitor',
                  'Capacitor commands copied',
                  'See MOBILE_APP_STORE_GUIDE.md for Play Console & App Store Connect submission steps.'
                )
              }
              className="!min-h-[36px] !text-xs"
            >
              <Copy className="w-3.5 h-3.5" /> {copiedCmd === 'capacitor' ? 'Copied' : 'Copy'}
            </SecondaryButton>
          </div>
          <pre className="bg-[#06101E] text-slate-200 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
            {STORE_COMMANDS}
          </pre>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="text-xs font-semibold text-[#0A192F] dark:text-white">
              Fastest Google Play Store (Android TWA) Command:
            </div>
            <SecondaryButton
              onClick={() =>
                copyText(
                  BUBBLEWRAP_COMMANDS,
                  'bubblewrap',
                  'Bubblewrap TWA commands copied',
                  'Update public/.well-known/assetlinks.json with your Google Play signing SHA-256 fingerprint.'
                )
              }
              className="!min-h-[32px] !text-xs"
            >
              <Copy className="w-3.5 h-3.5" /> {copiedCmd === 'bubblewrap' ? 'Copied' : 'Copy'}
            </SecondaryButton>
          </div>
          <pre className="bg-[#06101E] text-slate-200 rounded-xl p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
            {BUBBLEWRAP_COMMANDS}
          </pre>

          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            <a
              href="https://www.pwabuilder.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
            >
              Open PWABuilder <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://play.google.com/console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:border-slate-400 transition-colors"
            >
              Google Play Console (Android) <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://appstoreconnect.apple.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:border-slate-400 transition-colors"
            >
              Apple App Store Connect (iOS) <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
            Store Submission Readiness Checklist
          </h3>
          <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
            {[
              { done: true, label: 'Web App Manifest (standalone, 192px & 512px PNG + maskable icon)' },
              { done: true, label: 'Store-ready PNG icons generated in /public/ (180px, 192px, 512px, 1024px)' },
              { done: true, label: 'Workbox Service Worker & Offline Mode banner' },
              { done: true, label: 'Android Digital Asset Links (/.well-known/assetlinks.json) & iOS Universal Links (/.well-known/apple-app-site-association) endpoints' },
              { done: true, label: 'Capacitor native config (com.housingpilot.app, HTTPS scheme)' },
              { done: true, label: 'Firebase Auth (Password + SMS OTP) & Multi-Tenant Firestore Isolation' },
              { done: false, label: 'Enroll Google Play Console (Android, $25) & Apple Developer Program (iOS, $99/yr)' },
              { done: false, label: 'Replace SHA-256 fingerprint & Apple Team ID in /.well-known/ files and upload signed .aab / .ipa' },
            ].map((item) => (
              <li key={item.label} className="flex items-start gap-2">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    item.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'
                  }`}
                />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

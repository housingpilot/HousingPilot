import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  BarChart2,
  CheckCircle2,
  Flame,
  HeartPulse,
  MessageCircle,
  Plus,
  Send,
  ShieldAlert,
  ShoppingBag,
  ThumbsUp,
  Wrench,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { CommunityPost, SosAlert } from '../types/models';
import { formatINR } from '../lib/formatters';
import {
  AccentButton,
  EmptyState,
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

const SOS_OPTIONS: Array<{
  type: SosAlert['alertType'];
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'Medical Emergency', desc: 'Alert gate guards & ambulance entry', Icon: HeartPulse },
  { type: 'Fire Alert', desc: 'Immediate fire alarm & evacuation check', Icon: Flame },
  { type: 'Lift Stuck', desc: 'Dispatch technician & guard to lift shaft', Icon: Wrench },
  { type: 'Security Threat', desc: 'Urgent guard response to flat/block', Icon: ShieldAlert },
];

export function CommunityHubModule() {
  const {
    firebaseUser,
    activeUser,
    capabilities,
    scopedCommunityPosts,
    scopedSosAlerts,
    addCommunityPost,
    voteCommunityPoll,
    replyCommunityPost,
    likeCommunityPost,
    triggerSosAlert,
    updateSosAlertStatus,
  } = useSociety();

  const [tab, setTab] = useState<'ALL' | 'Poll' | 'Discussion' | 'Classified'>('ALL');
  const [composeType, setComposeType] = useState<'Poll' | 'Discussion' | 'Classified' | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sosModalType, setSosModalType] = useState<SosAlert['alertType'] | null>(null);
  const [sosNote, setSosNote] = useState('');

  const [form, setForm] = useState({
    title: '',
    body: '',
    category: 'General',
    classifiedKind: 'For Sale' as NonNullable<CommunityPost['classifiedKind']>,
    priceInr: '',
    option1: 'Yes, approve',
    option2: 'No, keep existing',
    option3: '',
    closesAt: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  });

  const canResolveSos =
    capabilities.canManageSecurity ||
    activeUser.role === 'Security Guard' ||
    activeUser.role === 'Platform Super Admin';

  const activeSos = useMemo(
    () => scopedSosAlerts.filter((a) => a.status !== 'Resolved'),
    [scopedSosAlerts]
  );

  const filteredPosts = useMemo(() => {
    const sorted = [...scopedCommunityPosts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (tab === 'ALL') return sorted;
    return sorted.filter((p) => p.postType === tab);
  }, [scopedCommunityPosts, tab]);

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeType) return;

    const pollOptions =
      composeType === 'Poll'
        ? [form.option1, form.option2, form.option3]
            .map((label) => label.trim())
            .filter(Boolean)
            .map((label, idx) => ({ id: `opt_${idx + 1}`, label, votes: 0 }))
        : undefined;

    addCommunityPost({
      postType: composeType,
      title: form.title.trim(),
      body: form.body.trim(),
      category: form.category,
      flatNumber: activeUser.flatNumber || activeUser.role,
      classifiedKind: composeType === 'Classified' ? form.classifiedKind : undefined,
      priceInr: composeType === 'Classified' && form.priceInr ? Number(form.priceInr) : undefined,
      pollOptions,
      closesAt: composeType === 'Poll' ? form.closesAt : undefined,
      status: 'Open',
    });

    setComposeType(null);
    setForm((prev) => ({ ...prev, title: '', body: '', priceInr: '' }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Community Engage & Emergency SOS"
        subtitle="Resident Polls & Voting · Discussion Forum · Buy / Sell / Rent Classifieds · One-Tap Security Panic Alert"
        actions={
          <>
            <AccentButton onClick={() => setComposeType('Poll')}>
              <BarChart2 className="w-4 h-4" /> Create Poll
            </AccentButton>
            <PrimaryButton onClick={() => setComposeType('Discussion')}>
              <Plus className="w-4 h-4" /> New Post
            </PrimaryButton>
          </>
        }
      />

      {/* Emergency SOS Quick Panel */}
      <section className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
              <AlertOctagon className="w-4.5 h-4.5" />
              One-Tap Emergency SOS Desk
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Immediately alerts security gate guards and society admins in Cloud Firestore and triggers the notification engine.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
            {activeSos.length} Active SOS Alert(s)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SOS_OPTIONS.map(({ type, desc, Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setSosModalType(type);
                setSosNote('');
              }}
              className="text-left p-3.5 min-h-[44px] rounded-xl border border-red-200/80 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-red-800 dark:text-red-300">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{type}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{desc}</p>
            </button>
          ))}
        </div>

        {/* Live SOS Feed */}
        {scopedSosAlerts.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {[...scopedSosAlerts]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 5)
              .map((alert) => (
                <div key={alert.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-red-700 dark:text-red-400">{alert.alertType}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="font-mono font-semibold text-[#0A192F] dark:text-white">{alert.flatNumber}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{alert.triggeredByName} — {alert.locationNote}</span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <StatusText
                      label={alert.status}
                      tone={alert.status === 'Resolved' ? 'positive' : alert.status === 'Acknowledged' ? 'warning' : 'danger'}
                    />
                    {canResolveSos && alert.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => updateSosAlertStatus(alert.id, 'Acknowledged')}
                        className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {canResolveSos && alert.status !== 'Resolved' && (
                      <button
                        type="button"
                        onClick={() => updateSosAlertStatus(alert.id, 'Resolved')}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Community Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ALL', label: 'All Activity', count: scopedCommunityPosts.length },
            { value: 'Poll', label: 'Polls & Voting', count: scopedCommunityPosts.filter((p) => p.postType === 'Poll').length },
            { value: 'Discussion', label: 'Discussions', count: scopedCommunityPosts.filter((p) => p.postType === 'Discussion').length },
            { value: 'Classified', label: 'Classifieds', count: scopedCommunityPosts.filter((p) => p.postType === 'Classified').length },
          ]}
        />
        <SecondaryButton onClick={() => setComposeType('Classified')}>
          <ShoppingBag className="w-4 h-4" /> Post Classified
        </SecondaryButton>
      </div>

      {/* Posts Feed */}
      {filteredPosts.length === 0 ? (
        <EmptyState
          title="Start your society community feed"
          description="Launch resident polls for AGM decisions, open neighborhood discussions, or list items for sale, rent, and carpooling."
          action={
            <PrimaryButton onClick={() => setComposeType('Poll')}>
              <BarChart2 className="w-4 h-4" /> Launch First Community Poll
            </PrimaryButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredPosts.map((post) => {
            const totalVotes = (post.pollOptions ?? []).reduce((s, o) => s + o.votes, 0);
            const hasVoted = firebaseUser ? (post.votedUids ?? []).includes(firebaseUser.uid) : false;

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="font-semibold text-teal-700 dark:text-teal-400">{post.postType}</span>
                        {post.classifiedKind && (
                          <>
                            <span>·</span>
                            <span>{post.classifiedKind}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>{post.authorName}</span>
                        {post.flatNumber && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{post.flatNumber}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-[#0A192F] dark:text-white">
                        {post.title}
                      </h3>
                    </div>
                    {post.priceInr !== undefined && (
                      <span className="font-mono tabular-nums text-sm font-bold text-teal-700 dark:text-teal-400 shrink-0">
                        {formatINR(post.priceInr)}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {post.body}
                  </p>

                  {/* Interactive Poll Options */}
                  {post.postType === 'Poll' && post.pollOptions && (
                    <div className="space-y-2 pt-1">
                      {post.pollOptions.map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={hasVoted}
                            onClick={() => voteCommunityPoll(post.id, opt.id)}
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 disabled:cursor-default transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                              <span>{opt.label}</span>
                              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {opt.votes} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </button>
                        );
                      })}
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span className="tabular-nums">{totalVotes} total vote(s)</span>
                        {hasVoted && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Your vote recorded
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Threaded Replies */}
                  {(post.replies ?? []).length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      {(post.replies ?? []).slice(-3).map((r) => (
                        <div key={r.id} className="text-xs bg-slate-50 dark:bg-slate-950/60 rounded-lg p-2.5">
                          <span className="font-semibold text-[#0A192F] dark:text-white">{r.authorName}</span>
                          {r.flatNumber && <span className="text-slate-400 ml-1 font-mono">({r.flatNumber})</span>}
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">{r.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => likeCommunityPost(post.id)}
                      className="inline-flex items-center gap-1.5 font-medium hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{post.likesCount}</span>
                    </button>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{(post.replies ?? []).length} replies</span>
                    </span>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = replyDrafts[post.id] || '';
                      if (!text.trim()) return;
                      replyCommunityPost(post.id, text);
                      setReplyDrafts((prev) => ({ ...prev, [post.id]: '' }));
                    }}
                    className="flex gap-2"
                  >
                    <input
                      className={`${INPUT_CLS} !min-h-[36px] !py-1.5 !text-xs`}
                      placeholder="Write a neighborhood reply..."
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    />
                    <button
                      type="submit"
                      aria-label="Send reply"
                      className="px-3 min-h-[36px] rounded-lg bg-[#0A192F] dark:bg-teal-600 text-white hover:opacity-90 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Compose Post / Poll / Classified Modal */}
      <Modal
        open={Boolean(composeType)}
        onClose={() => setComposeType(null)}
        title={
          composeType === 'Poll'
            ? 'Launch Society Poll'
            : composeType === 'Classified'
              ? 'Post Community Classified'
              : 'Start Society Discussion'
        }
      >
        <form onSubmit={handleCreatePost} className="space-y-4">
          <div>
            <FieldLabel required>Title</FieldLabel>
            <input
              className={INPUT_CLS}
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={
                composeType === 'Poll'
                  ? 'Should we upgrade Basement 1 to EV fast-charging bays?'
                  : composeType === 'Classified'
                    ? '3 BHK Furnished Flat Available for Rent in Block B'
                    : 'Weekend Badminton Tournament Registration'
              }
            />
          </div>

          {composeType === 'Classified' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel required>Listing Type</FieldLabel>
                <select
                  className={INPUT_CLS}
                  value={form.classifiedKind}
                  onChange={(e) =>
                    setForm({ ...form, classifiedKind: e.target.value as NonNullable<CommunityPost['classifiedKind']> })
                  }
                >
                  <option value="For Sale">For Sale</option>
                  <option value="For Rent">For Rent</option>
                  <option value="Carpool">Carpool</option>
                  <option value="Lost & Found">Lost & Found</option>
                </select>
              </div>
              <div>
                <FieldLabel>Price / Monthly Rent (INR, optional)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={form.priceInr}
                  onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
                  placeholder="25000"
                />
              </div>
            </div>
          )}

          <div>
            <FieldLabel required>Details</FieldLabel>
            <textarea
              rows={3}
              required
              className={INPUT_CLS}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              placeholder="Provide helpful context for fellow society residents..."
            />
          </div>

          {composeType === 'Poll' && (
            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel required>Option 1</FieldLabel>
                  <input className={INPUT_CLS} required value={form.option1} onChange={(e) => setForm({ ...form, option1: e.target.value })} />
                </div>
                <div>
                  <FieldLabel required>Option 2</FieldLabel>
                  <input className={INPUT_CLS} required value={form.option2} onChange={(e) => setForm({ ...form, option2: e.target.value })} />
                </div>
                <div>
                  <FieldLabel>Option 3 (Optional)</FieldLabel>
                  <input className={INPUT_CLS} value={form.option3} onChange={(e) => setForm({ ...form, option3: e.target.value })} placeholder="Need more discussion" />
                </div>
                <div>
                  <FieldLabel>Poll Closing Date</FieldLabel>
                  <input type="date" className={INPUT_CLS} value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} />
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setComposeType(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Publish to Society</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* SOS Confirmation Modal */}
      <Modal
        open={Boolean(sosModalType)}
        onClose={() => setSosModalType(null)}
        title={`Confirm Emergency SOS — ${sosModalType ?? ''}`}
        subtitle="Alerts security gate guards & society committee immediately"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Exact Location / Assistance Needed</FieldLabel>
            <input
              className={INPUT_CLS}
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              placeholder="e.g., Block A Lift #2 stuck on 4th floor"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <SecondaryButton onClick={() => setSosModalType(null)}>Cancel</SecondaryButton>
            <button
              type="button"
              onClick={() => {
                if (!sosModalType) return;
                triggerSosAlert({
                  alertType: sosModalType,
                  flatNumber: activeUser.flatNumber || 'Campus',
                  locationNote: sosNote || `${sosModalType} — immediate help needed`,
                });
                setSosModalType(null);
              }}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
            >
              Trigger SOS Now
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

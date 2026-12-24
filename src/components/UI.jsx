import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Minus, X, RefreshCw, ImageOff } from 'lucide-react';
import { asset, FALLBACK_DRIVER } from '../lib/assets';
import { statusStyle } from '../lib/format';

export function SectionHeading({ eyebrow, title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-3 mb-5 ${className}`}>
      <div>
        {eyebrow && <div className="eyebrow mb-1 flex items-center gap-2"><span className="w-4 h-[2px] red-bar inline-block" />{eyebrow}</div>}
        <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none">{title}</h2>
        {subtitle && <p className="muted text-xs sm:text-sm mt-1.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', style, className = '' }) {
  const tones = {
    neutral: { background: 'var(--surface-3)', color: 'var(--muted)', border: '1px solid var(--border)' },
    red: { background: 'var(--red-soft)', color: '#ff4769', border: '1px solid rgba(232,0,45,.35)' },
    green: { background: 'rgba(34,197,94,.13)', color: '#4ade80', border: '1px solid rgba(34,197,94,.30)' },
    gold: { background: 'rgba(245,196,81,.14)', color: '#f5c451', border: '1px solid rgba(245,196,81,.35)' },
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${className}`}
      style={{ ...(tones[tone] || tones.neutral), ...style }}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, live = false }) {
  if (live) return (
    <Badge tone="red"><span className="w-1.5 h-1.5 rounded-full live-dot" style={{ background: '#ff4769' }} />LIVE</Badge>
  );
  const s = statusStyle(status);
  return <Badge style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>{status || 'Unknown'}</Badge>;
}

export function Img({ src, alt = '', fallback = FALLBACK_DRIVER, className = '', style, ...rest }) {
  const [source, setSource] = useState(() => asset(src));
  const [status, setStatus] = useState('loading');
  const [usedFallback, setUsedFallback] = useState(false);
  const imgRef = React.useRef(null);

  useEffect(() => {
    setSource(asset(src));
    setStatus('loading');
    setUsedFallback(false);
  }, [src]);

  // Cached broken images can finish before React attaches onError.
  useEffect(() => {
    const el = imgRef.current;
    if (el?.complete) setStatus(el.naturalWidth ? 'loaded' : 'error');
  }, [source]);

  if (!source) return null;
  const handleError = () => {
    if (!usedFallback && fallback) {
      setSource(asset(fallback));
      setUsedFallback(true);
      setStatus('loading');
    } else {
      setSource(null);
      setStatus('error');
    }
  };
  if (!source) return null;
  return (
    <img
      ref={imgRef}
      src={source}
      alt={alt}
      loading="lazy"
      decoding="async"
      data-fallback={usedFallback ? 'true' : undefined}
      onLoad={() => setStatus('loaded')}
      onError={handleError}
      className={`${className} ${status === 'loading' ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
      style={{ background: status === 'loading' ? 'var(--surface-3)' : undefined, ...style }}
      {...rest}
    />
  );
}

export function driverInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'F1';
  return (parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase();
}

export function DriverPortrait({ driver, className = 'w-16 h-20', glow = true, style }) {
  const color = driver?.teamColour || 'var(--red)';
  const name = driver?.name || 'Driver';
  const [status, setStatus] = useState('loading');
  const [src, setSrc] = useState(() => asset(driver?.image));
  const imgRef = React.useRef(null);

  useEffect(() => {
    setSrc(asset(driver?.image));
    setStatus(driver?.image ? 'loading' : 'error');
  }, [driver?.image]);

  useEffect(() => {
    const el = imgRef.current;
    if (src && el?.complete) setStatus(el.naturalWidth ? 'loaded' : 'error');
  }, [src]);

  const showFallback = !src || status === 'error';
  return (
    <div className={`relative shrink-0 flex items-end justify-center overflow-hidden rounded-lg ${className}`}
      style={{ background: `linear-gradient(160deg, ${color}28, rgba(0,0,0,.55) 70%)`, border: `1px solid ${color}44`, ...style }}>
      {showFallback ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5" aria-label={`${name} portrait unavailable`}>
          <span className="font-display font-black tracking-tight leading-none" style={{ color, fontSize: 'clamp(14px, 1.6vw, 34px)' }}>
            {driverInitials(name)}
          </span>
          {driver?.number != null && <span className="font-num text-[10px] font-bold text-white/70">#{driver.number}</span>}
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={`${name} portrait`}
          loading="lazy"
          decoding="async"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`w-full h-full object-cover object-top transition-opacity duration-200 ${status === 'loading' ? 'opacity-0 skeleton' : 'opacity-100'}`}
        />
      )}
      {glow && <div className="absolute inset-x-0 bottom-0 h-1" style={{ background: color }} />}
    </div>
  );
}

export function TeamLogo({ src, alt, className = 'w-12 h-8' }) {
  return <Img src={src} alt={alt || 'Team logo'} fallback={null} className={`${className} object-contain`} />;
}

export function CountryFlag({ src, country, className = 'w-6 h-4' }) {
  return <Img src={src} alt={country || 'Flag'} fallback={null} className={`${className} object-cover rounded-[2px] border border-white/15 inline-block align-middle`} />;
}

export function Stat({ label, value, sub, accent, className = '' }) {
  return (
    <div className={`rounded-xl inset border border-[var(--border)] px-4 py-3 ${className}`}>
      <div className="eyebrow text-[10px]">{label}</div>
      <div className="font-num text-2xl sm:text-3xl font-extrabold leading-tight mt-0.5" style={accent ? { color: accent } : undefined}>{value ?? '—'}</div>
      {sub && <div className="muted text-[11px] mt-0.5">{sub}</div>}
    </div>
  );
}

export function ChangeIndicator({ change }) {
  if (change == null || change === 0) return <span className="inline-flex items-center gap-1 dim text-xs"><Minus size={13} /> 0</span>;
  return change > 0
    ? <span className="inline-flex items-center gap-0.5 text-xs font-bold" style={{ color: '#4ade80' }}><ArrowUpRight size={14} />{change}</span>
    : <span className="inline-flex items-center gap-0.5 text-xs font-bold" style={{ color: '#ff6b81' }}><ArrowDownRight size={14} />{Math.abs(change)}</span>;
}

export function Skeleton({ className = 'h-24' }) {
  return <div className={`skeleton rounded-xl ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-fade-up">
      <Skeleton className="h-12 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

export function EmptyState({ title = 'No data available', message = 'Data is not available from the API for this selection.', icon: Icon = AlertTriangle, action }) {
  return (
    <div className="panel p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'var(--red-soft)', color: '#ff4769' }}>
        <Icon size={22} />
      </div>
      <h3 className="font-display font-bold text-lg uppercase tracking-wide">{title}</h3>
      <p className="muted text-sm max-w-md">{message}</p>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, eyebrow, children, width = 'max-w-4xl' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] modal-backdrop flex items-start justify-center overflow-y-auto p-3 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`w-full ${width} panel rounded-2xl my-auto overflow-hidden animate-fade-up relative`} style={{ boxShadow: 'var(--shadow)' }}>
        <div className="h-1 red-bar" />
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-4 border-b border-[var(--border)] sticky top-0 z-10" style={{ background: 'var(--surface)' }}>
          <div>
            {eyebrow && <div className="eyebrow mb-0.5">{eyebrow}</div>}
            <h3 className="font-display text-xl sm:text-2xl font-black uppercase tracking-tight">{title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 border border-[var(--border)] hover:border-[var(--red)] hover:text-[var(--red)] transition" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 sm:p-7">{children}</div>
      </div>
    </div>
  );
}

export function RefreshButton({ onClick, loading, label = 'Refresh' }) {
  return (
    <button onClick={onClick} disabled={loading} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] inset text-xs font-semibold uppercase tracking-wider hover:border-[var(--red)] transition disabled:opacity-50">
      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> {label}
    </button>
  );
}

export function BrokenImageNotice() {
  return <div className="muted text-xs inline-flex items-center gap-1"><ImageOff size={14} /> Image unavailable</div>;
}

import React from 'react';

export const REELS_APP_PRESETS = ['Instagram Reels', 'YT Shorts', 'Moj', 'Other'] as const;

interface ReelsAppReasonFieldsProps {
  app: string;
  reason: string;
  onChangeApp: (app: string) => void;
  onChangeReason: (reason: string) => void;
  compact?: boolean;
}

/** Shared app-source selector (Instagram Reels, YT Shorts, Moj, Other) and reason input for Reels logs. */
export const ReelsAppReasonFields: React.FC<ReelsAppReasonFieldsProps> = ({
  app,
  reason,
  onChangeApp,
  onChangeReason,
  compact = false,
}) => {
  const isKnownPreset = app === 'Instagram Reels' || app === 'YT Shorts' || app === 'Moj';
  const isOtherSelected = Boolean(app) && !isKnownPreset;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
          Which App?
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {REELS_APP_PRESETS.map((preset) => {
            const active = preset === 'Other' ? isOtherSelected : app === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  if (preset === 'Other') {
                    onChangeApp(isOtherSelected ? '' : 'Other');
                  } else {
                    onChangeApp(app === preset ? '' : preset);
                  }
                }}
                className="px-2.5 py-1 rounded-xl text-[11px] font-semibold border cursor-pointer transition-colors"
                style={{
                  borderColor: active ? 'var(--orchid)' : 'var(--border-soft)',
                  backgroundColor: active ? 'var(--orchid-soft)' : 'var(--bg-subtle)',
                  color: active ? 'var(--orchid)' : 'var(--text-main)',
                }}
              >
                {preset}
              </button>
            );
          })}
        </div>
        {isOtherSelected && (
          <input
            type="text"
            value={app === 'Other' ? '' : app}
            onChange={(e) => onChangeApp(e.target.value || 'Other')}
            placeholder="Specify app name (e.g. Snapchat, Josh, Facebook)..."
            className="mt-1.5 w-full px-3 py-1.5 rounded-xl border text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
          />
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          Reason / Trigger (optional)
        </label>
        <input
          type="text"
          value={reason}
          onChange={(e) => onChangeReason(e.target.value)}
          placeholder="e.g. Boredom, study break, late-night scrolling..."
          className={`w-full px-3 ${compact ? 'py-1.5 text-xs' : 'py-2 text-xs'} rounded-xl border outline-none`}
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
        />
      </div>
    </div>
  );
};

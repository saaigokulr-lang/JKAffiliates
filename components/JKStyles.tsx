"use client";

/**
 * Shared visual system for the creator-side flows (onboarding, dashboard,
 * add-bundle). Matches LoginRolePage — Cormorant Garamond + Jost, cream/ink
 * palette, thin rules, italic display type. Drop this once at the top of any
 * client tree and everything underneath inherits the look.
 */
export default function JKStyles() {
  return (
    <style jsx global>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400;1,500&family=Jost:wght@200;300;400;500&display=swap');

      :root {
        --cream: #f8f6f2;
        --parchment: #f2efe9;
        --ink: #0d0d0b;
        --stone: #7a7771;
        --mist: #ddd9d2;
        --hover-bg: #f0ede7;
        --serif: 'Cormorant Garamond', Georgia, serif;
        --sans: 'Jost', system-ui, sans-serif;
      }

      .jk-root, .jk-root * { box-sizing: border-box; }
      .jk-root { font-family: var(--sans); color: var(--ink); background: var(--cream); min-height: 100vh; }

      @keyframes jk-fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes jk-fadeIn { from { opacity: 0; } to { opacity: 1; } }
      .jk-anim-up { animation: jk-fadeUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) both; }
      .jk-anim-in { animation: jk-fadeIn 0.8s ease both; }

      /* Page chrome */
      .jk-page { min-height: 100vh; padding: 52px 64px; display: flex; flex-direction: column; gap: 36px; }
      .jk-topbar { display: flex; align-items: center; justify-content: space-between; }
      .jk-brand { font-size: 10px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--stone); font-weight: 400; }
      .jk-eyebrow { font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--stone); font-weight: 300; }
      .jk-display { font-family: var(--serif); font-weight: 300; font-style: italic; line-height: 0.96; letter-spacing: -0.02em; }
      .jk-h1 { font-size: clamp(52px, 6vw, 84px); }
      .jk-h2 { font-size: clamp(34px, 4vw, 52px); }
      .jk-h3 { font-size: clamp(22px, 2.2vw, 28px); font-style: normal; font-weight: 400; }
      .jk-sub { font-family: var(--serif); font-size: clamp(18px, 1.6vw, 22px); font-weight: 300; line-height: 1.4; color: var(--ink); }
      .jk-copy { font-size: 13px; font-weight: 300; line-height: 1.8; color: var(--stone); max-width: 60ch; }
      .jk-rule { width: 40px; height: 1px; background: var(--ink); opacity: 0.22; }

      .jk-back {
        background: none; border: none; padding: 0;
        font-family: var(--sans); font-size: 10px; font-weight: 300;
        letter-spacing: 0.18em; text-transform: uppercase; color: var(--stone);
        cursor: pointer; display: inline-flex; align-items: center; gap: 8px;
        transition: color 0.2s;
      }
      .jk-back:hover { color: var(--ink); }

      .jk-pill {
        display: inline-flex; align-items: center; gap: 7px;
        padding: 5px 14px; border: 1px solid var(--mist);
        font-size: 9px; font-weight: 300; letter-spacing: 0.18em;
        text-transform: uppercase; color: var(--stone);
      }
      .jk-pill::before { content: ''; width: 4px; height: 4px; border-radius: 50%; background: var(--ink); opacity: 0.4; }

      /* Form atoms */
      .jk-field { display: flex; flex-direction: column; gap: 9px; }
      .jk-label { font-size: 9px; font-weight: 300; letter-spacing: 0.2em; text-transform: uppercase; color: var(--stone); }
      .jk-input, .jk-textarea, .jk-select {
        width: 100%; padding: 10px 0; border: none;
        border-bottom: 1px solid var(--mist); background: transparent;
        font-family: var(--sans); font-size: 14px; font-weight: 300;
        color: var(--ink); outline: none; transition: border-color 0.25s;
      }
      .jk-textarea { padding: 10px 0; min-height: 76px; resize: vertical; }
      .jk-input:focus, .jk-textarea:focus, .jk-select:focus { border-bottom-color: var(--ink); }
      .jk-input.error, .jk-textarea.error { border-bottom-color: #c0392b; }
      .jk-input::placeholder, .jk-textarea::placeholder { color: var(--stone); opacity: 0.45; }
      .jk-error-msg { font-size: 10px; color: #c0392b; letter-spacing: 0.03em; margin-top: 4px; }
      .jk-info-msg { padding: 12px 14px; border: 1px solid rgba(45, 106, 79, 0.18); background: rgba(45, 106, 79, 0.08); color: #2d6a4f; font-size: 12px; line-height: 1.5; }
      .jk-success-msg {
        padding: 14px 16px; border: 1px solid var(--ink);
        background: var(--ink); color: var(--cream);
        font-size: 11px; font-weight: 300; letter-spacing: 0.18em;
        text-transform: uppercase; display: flex; align-items: center; gap: 10px;
        animation: jk-fadeIn 0.4s ease;
      }
      .jk-success-msg::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--cream); opacity: 0.85; }

      /* Buttons */
      .jk-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 10px;
        padding: 13px 26px; background: var(--ink); border: 1px solid var(--ink);
        color: var(--cream); font-family: var(--sans); font-size: 10px;
        font-weight: 300; letter-spacing: 0.22em; text-transform: uppercase;
        cursor: pointer; transition: background 0.25s, color 0.25s;
      }
      .jk-btn:hover:not(:disabled) { background: transparent; color: var(--ink); }
      .jk-btn:disabled { opacity: 0.55; cursor: not-allowed; }

      .jk-btn-ghost {
        display: inline-flex; align-items: center; justify-content: center; gap: 10px;
        padding: 13px 26px; background: transparent; border: 1px solid var(--mist);
        color: var(--ink); font-family: var(--sans); font-size: 10px;
        font-weight: 300; letter-spacing: 0.22em; text-transform: uppercase;
        cursor: pointer; transition: border-color 0.25s, background 0.25s;
      }
      .jk-btn-ghost:hover:not(:disabled) { border-color: var(--ink); background: var(--parchment); }
      .jk-btn-ghost:disabled { opacity: 0.5; cursor: not-allowed; }

      /* Circle action button (the + and - that the user asked for) */
      .jk-circle-btn {
        width: 44px; height: 44px; border-radius: 50%;
        border: 1px solid var(--ink); background: transparent;
        display: inline-flex; align-items: center; justify-content: center;
        font-family: var(--serif); font-size: 26px; font-weight: 300;
        color: var(--ink); cursor: pointer; transition: background 0.25s, color 0.25s, transform 0.2s;
        text-decoration: none; line-height: 1; padding: 0;
      }
      .jk-circle-btn:hover { background: var(--ink); color: var(--cream); transform: scale(1.04); }
      .jk-circle-btn.danger { border-color: rgba(192, 57, 43, 0.6); color: #8a2418; }
      .jk-circle-btn.danger:hover { background: #8a2418; color: var(--cream); }

      /* Cards / grid */
      .jk-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
      .jk-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
      .jk-bundle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px; }

      .jk-card { padding: 28px; background: var(--parchment); border: 1px solid var(--mist); transition: border-color 0.25s; }
      .jk-card:hover { border-color: rgba(13, 13, 11, 0.35); }
      .jk-bundle-card {
        background: var(--cream); border: 1px solid var(--mist);
        display: flex; flex-direction: column; overflow: hidden;
        transition: transform 0.25s, border-color 0.25s;
      }
      .jk-bundle-card:hover { transform: translateY(-3px); border-color: rgba(13, 13, 11, 0.45); }
      .jk-bundle-cover { aspect-ratio: 4 / 5; overflow: hidden; background: var(--mist); position: relative; }
      .jk-bundle-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .jk-bundle-body { padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
      .jk-bundle-title { font-family: var(--serif); font-size: 20px; font-weight: 400; line-height: 1.18; letter-spacing: -0.01em; }
      .jk-bundle-meta { font-size: 11px; color: var(--stone); letter-spacing: 0.06em; text-transform: uppercase; }
      .jk-bundle-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-top: auto; padding-top: 12px; }
      .jk-price { font-family: var(--serif); font-size: 22px; font-style: italic; font-weight: 400; }
      .jk-price-strike { font-size: 12px; color: var(--stone); text-decoration: line-through; margin-left: 8px; }

      /* Status badges */
      .jk-status {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 4px 10px; border: 1px solid;
        font-size: 9px; font-weight: 300; letter-spacing: 0.16em; text-transform: uppercase;
      }
      .jk-status.pending  { border-color: rgba(122, 119, 113, 0.45); color: var(--stone); background: transparent; }
      .jk-status.approved { border-color: var(--ink); color: var(--cream); background: var(--ink); }
      .jk-status.rejected { border-color: rgba(192, 57, 43, 0.45); color: #8a2418; background: rgba(192, 57, 43, 0.06); }

      /* Tab bar */
      .jk-tabs { display: flex; border-bottom: 1px solid var(--mist); gap: 24px; }
      .jk-tab {
        background: none; border: none; padding: 0 0 12px;
        font-family: var(--sans); font-size: 10px; font-weight: 300;
        letter-spacing: 0.18em; text-transform: uppercase; color: var(--stone);
        cursor: pointer; position: relative; transition: color 0.2s;
      }
      .jk-tab.active { color: var(--ink); }
      .jk-tab.active::after { content: ''; position: absolute; bottom: -1px; left: 0; right: 0; height: 1px; background: var(--ink); }

      /* Layout split */
      .jk-split { display: grid; grid-template-columns: 1fr 1fr; min-height: 100vh; }
      .jk-split-left { padding: 52px 64px; display: flex; flex-direction: column; justify-content: space-between; border-right: 1px solid var(--mist); position: relative; overflow: hidden; background: var(--cream); }
      .jk-split-right { padding: 52px 64px; display: flex; flex-direction: column; gap: 24px; background: var(--cream); overflow-y: auto; }

      .jk-deco {
        position: absolute; bottom: 52px; left: 64px;
        font-family: var(--serif); font-size: clamp(80px, 10vw, 140px);
        font-weight: 300; font-style: italic; color: var(--ink);
        opacity: 0.04; line-height: 1; letter-spacing: -0.04em;
        pointer-events: none; user-select: none;
      }

      @media (max-width: 900px) {
        .jk-split { grid-template-columns: 1fr; }
        .jk-split-left { border-right: none; border-bottom: 1px solid var(--mist); padding: 32px 28px; }
        .jk-split-right { padding: 32px 28px; }
        .jk-page { padding: 32px 28px; }
        .jk-grid-2, .jk-grid-3 { grid-template-columns: 1fr; }
      }
    `}</style>
  );
}

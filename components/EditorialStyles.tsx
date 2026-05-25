export default function EditorialStyles() {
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

      * { box-sizing: border-box; }
      html, body { height: 100%; background: var(--cream); }

      .jk-app {
        min-height: 100vh;
        background: var(--cream);
        color: var(--ink);
        font-family: var(--sans);
      }

      .jk-shell {
        min-height: 100vh;
        display: grid;
        grid-template-columns: minmax(320px, 0.88fr) minmax(0, 1.12fr);
      }

      .jk-left {
        background: linear-gradient(180deg, #171312 0%, #12100e 100%);
        color: white;
        padding: 48px 40px;
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .jk-left::after {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at top right, rgba(255,255,255,0.1), transparent 35%), linear-gradient(140deg, rgba(255,255,255,0.06), transparent 50%);
        pointer-events: none;
      }

      .jk-leftContent {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        gap: 1.4rem;
      }

      .jk-right {
        padding: 48px 40px;
        background: linear-gradient(180deg, rgba(255,255,255,0.72), rgba(255,255,255,0.86));
      }

      .jk-eyebrow {
        font-size: 0.68rem;
        letter-spacing: 0.45em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.52);
      }

      .jk-eyebrowDark {
        font-size: 0.68rem;
        letter-spacing: 0.45em;
        text-transform: uppercase;
        color: rgba(26,26,26,0.55);
      }

      .jk-title {
        font-family: var(--serif);
        font-size: clamp(3rem, 6vw, 5.4rem);
        line-height: 0.9;
        letter-spacing: -0.06em;
        font-weight: 300;
        margin: 0;
      }

      .jk-titleStrong {
        font-family: var(--serif);
        font-size: clamp(2.2rem, 4vw, 3.8rem);
        line-height: 0.95;
        letter-spacing: -0.05em;
        font-weight: 400;
        margin: 0;
      }

      .jk-copy {
        font-size: 0.98rem;
        line-height: 1.75;
        color: rgba(255,255,255,0.72);
        max-width: 34rem;
      }

      .jk-copyDark {
        font-size: 0.98rem;
        line-height: 1.75;
        color: rgba(26,26,26,0.66);
        max-width: 34rem;
      }

      .jk-card {
        border: 1px solid rgba(26,26,26,0.1);
        border-radius: 1.5rem;
        background: rgba(255,255,255,0.84);
        box-shadow: 0 30px 90px rgba(24,18,13,0.08);
      }

      .jk-cardDark {
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 1.5rem;
        background: rgba(255,255,255,0.06);
        box-shadow: 0 30px 90px rgba(0,0,0,0.2);
      }

      .jk-formCard {
        padding: 1.5rem;
      }

      .jk-field {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
        margin-bottom: 1.15rem;
      }

      .jk-label {
        font-size: 0.66rem;
        letter-spacing: 0.32em;
        text-transform: uppercase;
        color: rgba(26,26,26,0.56);
      }

      .jk-input,
      .jk-textarea,
      .jk-select {
        width: 100%;
        border: 1px solid rgba(26,26,26,0.12);
        border-radius: 1rem;
        background: #fff;
        padding: 0.9rem 1rem;
        font-family: var(--sans);
        font-size: 0.95rem;
        color: #171312;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }

      .jk-input:focus,
      .jk-textarea:focus,
      .jk-select:focus {
        border-color: rgba(26,26,26,0.3);
        box-shadow: 0 0 0 3px rgba(26,26,26,0.06);
      }

      .jk-textarea {
        min-height: 7rem;
        resize: vertical;
      }

      .jk-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.55rem;
        border: 1px solid #171312;
        background: #171312;
        color: white;
        padding: 0.95rem 1.25rem;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 500;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        transition: transform 0.18s ease, background 0.18s ease, color 0.18s ease;
      }

      .jk-button:hover {
        transform: translateY(-1px);
        background: #000;
      }

      .jk-buttonSecondary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.55rem;
        border: 1px solid rgba(26,26,26,0.12);
        background: white;
        color: #171312;
        padding: 0.95rem 1.25rem;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 500;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        transition: transform 0.18s ease, border-color 0.18s ease;
      }

      .jk-buttonSecondary:hover {
        transform: translateY(-1px);
        border-color: rgba(26,26,26,0.24);
      }

      .jk-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        border: 1px solid rgba(26,26,26,0.12);
        border-radius: 999px;
        padding: 0.45rem 0.8rem;
        font-size: 0.65rem;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: rgba(26,26,26,0.62);
        background: rgba(255,255,255,0.72);
      }

      .jk-tabBar {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
        border-bottom: 1px solid rgba(26,26,26,0.1);
        padding-bottom: 1rem;
        margin-bottom: 1.25rem;
      }

      .jk-tab {
        border: 1px solid rgba(26,26,26,0.1);
        border-radius: 999px;
        padding: 0.5rem 0.85rem;
        font-size: 0.72rem;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: rgba(26,26,26,0.58);
        background: white;
      }

      .jk-tabActive {
        background: #171312;
        color: white;
        border-color: #171312;
      }

      .jk-grid {
        display: grid;
        gap: 1rem;
      }

      .jk-grid2 {
        display: grid;
        gap: 1rem;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .jk-grid3 {
        display: grid;
        gap: 1rem;
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .jk-stat {
        padding: 1rem;
        border-radius: 1.25rem;
        border: 1px solid rgba(26,26,26,0.1);
        background: #fff;
      }

      .jk-statValue {
        font-family: var(--serif);
        font-size: 2.2rem;
        line-height: 1;
        margin-bottom: 0.35rem;
      }

      .jk-statLabel {
        font-size: 0.65rem;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: rgba(26,26,26,0.52);
      }

      .jk-listingCard {
        overflow: hidden;
        border-radius: 1.35rem;
        border: 1px solid rgba(26,26,26,0.1);
        background: #111111;
        color: white;
        box-shadow: 0 22px 60px rgba(0,0,0,0.12);
      }

      .jk-listingImage {
        position: relative;
        aspect-ratio: 3 / 4;
        overflow: hidden;
        background: #2b2623;
      }

      .jk-listingImage img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .jk-listingOverlay {
        position: absolute;
        inset: 0;
        background: linear-gradient(to top, rgba(0,0,0,0.72), transparent 55%);
      }

      .jk-listingBody {
        padding: 1rem;
      }

      .jk-listingTopRow {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        align-items: flex-start;
        margin-bottom: 0.75rem;
      }

      .jk-status {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        padding: 0.35rem 0.6rem;
        font-size: 0.6rem;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        background: rgba(255,255,255,0.12);
        color: #fff;
        border: 1px solid rgba(255,255,255,0.1);
      }

      .jk-statusPending { background: rgba(255,198,88,0.18); color: #ffd67a; }
      .jk-statusPublished { background: rgba(96,211,148,0.16); color: #b8f2cf; }
      .jk-statusApproved { background: rgba(88,164,255,0.16); color: #b7d7ff; }
      .jk-statusDraft { background: rgba(255,255,255,0.08); color: #fff; }

      .jk-listingTitle {
        font-family: var(--serif);
        font-size: 1.55rem;
        line-height: 1;
        letter-spacing: -0.03em;
        margin: 0;
      }

      .jk-listingSubtitle {
        color: rgba(255,255,255,0.72);
        font-size: 0.92rem;
        line-height: 1.6;
        margin-top: 0.35rem;
      }

      .jk-chipRow {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
        margin-top: 0.85rem;
      }

      .jk-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        border-radius: 999px;
        border: 1px solid rgba(255,255,255,0.12);
        background: rgba(255,255,255,0.06);
        padding: 0.35rem 0.6rem;
        font-size: 0.62rem;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: rgba(255,255,255,0.8);
      }

      .jk-muted {
        color: rgba(26,26,26,0.58);
      }

      @media (max-width: 960px) {
        .jk-shell { grid-template-columns: 1fr; }
        .jk-left, .jk-right { padding: 28px 20px; }
        .jk-grid2, .jk-grid3 { grid-template-columns: 1fr; }
      }
    `}</style>
  );
}

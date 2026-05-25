
import { useEffect } from "react";
import gsap from "gsap";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";

gsap.registerPlugin(MorphSVGPlugin);

export default function MorphLanding() {
  useEffect(() => {
    const label = document.getElementById("shapeLabel");
    const cameras = document.getElementById("phoneCameras");
    const sneakerD = document.getElementById("sneakerDetails");
    const handbagD = document.getElementById("handbagDetails");
    function hideAll() {
      gsap.to([cameras, sneakerD, handbagD], { opacity: 0, duration: 0.15 });
    }
    const sequence = [
      { id: "#dress", label: "dress" },
      { id: "#outfit", label: "outfit" },
      { id: "#handbag", label: "handbag" },
      { id: "#sneaker", label: "sneaker" },
      { id: "#watch", label: "watch" },
      { id: "#phone", label: "phone" },
      { id: "#sunglasses", label: "sunglasses" },
      { id: "#utensils", label: "cooking utensils" },
      { id: "#laptop", label: "laptop" },
      { id: "#lights", label: "lights" }
    ];
    const tl = gsap.timeline({ defaults: { duration: 1.5, ease: "expo.inOut" }, repeat: -1 });
    sequence.forEach(item => {
      tl.to("#morph", {
        morphSVG: item.id,
        onStart: () => {
          if (label) label.textContent = item.label;
          hideAll();
          if (item.id === "#phone")   gsap.to(cameras,  { opacity: 1, duration: 0.18, delay: 0.8 });
          if (item.id === "#sneaker") gsap.to(sneakerD, { opacity: 1, duration: 0.25, delay: 0.9 });
          if (item.id === "#handbag") gsap.to(handbagD, { opacity: 1, duration: 0.25, delay: 0.9 });
        }
      });
    });
    tl.to("#morph", {
      morphSVG: "#dress",
      onStart: () => { if (label) label.textContent = "dress"; hideAll(); }
    });
    return () => {
      tl.kill();
    };
  }, []);

  return (
    <div className="container" style={{ textAlign: "center" }}>
      <svg id="svg-stage" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" style={{ width: "100%", height: "auto", maxWidth: 320 }}>
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="99" y2="99" gradientUnits="userSpaceOnUse">
            <stop offset="0.05" stopColor="#0f0718" />
            <stop offset="0.35" stopColor="#26113c" />
            <stop offset="0.7" stopColor="#3e1f67" />
            <stop offset="1" stopColor="#1f335a" />
          </linearGradient>
          <path id="dress" d="M50 9 C53.6 10.6 56.9 13.7 58.3 18.1 C59.4 21.7 58.8 26.2 56.7 30.5 C55.6 32.8 54.7 35.2 54.5 37.8 C54 42.9 56.8 49.2 61.7 88 H38.3 C43.2 49.2 46 42.9 45.5 37.8 C45.3 35.2 44.4 32.8 43.3 30.5 C41.2 26.2 40.6 21.7 41.7 18.1 C43.1 13.7 46.4 10.6 50 9 Z M41.2 88 C42.2 92.4 40.6 95.2 37.2 96.1 C39.9 96.8 42.6 95.8 44.2 93.4 C44.9 92.4 45.4 91.3 45.7 90.1 M58.8 88 C57.8 92.4 59.4 95.2 62.8 96.1 C60.1 96.8 57.4 95.8 55.8 93.4 C55.1 92.4 54.6 91.3 54.3 90.1" />
          <path id="outfit" d="M34 12 H66 L70 24 L63 30 L59 28 V52 L62 88 H52 L50 58 H49 L48 58 L46 88 H38 L41 52 V28 L37 30 L30 24 Z M44 12 V26 H56 V12 Z M46 88 L44 96 H50 L50 88 Z M54 88 L50 96 H56 L58 88 Z" />
          <path id="phone" d="M34 8 H66 Q73 8 73 15 V85 Q73 92 66 92 H34 Q27 92 27 85 V15 Q27 8 34 8 Z M42 14 H58 V17 H42 Z M37 20 H63 V80 H37 Z M42 27 A3 3 0 1 0 42 26.9 Z M49 27 A2.6 2.6 0 1 0 49 26.9 Z M42 34 A2.2 2.2 0 1 0 42 33.9 Z M49 34 A1.4 1.4 0 1 0 49 33.9 Z" />
          <path id="utensils" d="M30 12 H36 V88 H30 Z M23 12 H27 V40 H23 Z M39 12 H43 V40 H39 Z M60 12 H66 Q72 12 72 18 V52 Q72 58 66 58 H64 V88 H60 Z" />
          <path id="laptop" d="M22 22 H78 V62 H22 Z M16 66 H84 L78 78 H22 Z" />
          <path id="lights" d="M50 8 C64 8 76 20 76 34 C76 44 70 52 62 58 V66 H38 V58 C30 52 24 44 24 34 C24 20 36 8 50 8 Z M40 72 H60 V78 H40 Z M42 82 H58 V88 H42 Z" />
          <path id="watch" d="M42 8 H58 V24 H42 Z M50 24 C61 24 70 33 70 44 C70 55 61 64 50 64 C39 64 30 55 30 44 C30 33 39 24 50 24 Z M42 64 H58 V92 H42 Z M50 32 V44 L58 48" />
          <path id="sunglasses" d="M14 46 H30 C34 46 38 50 38 54 C38 58 34 62 30 62 H14 C10 62 6 58 6 54 C6 50 10 46 14 46 Z M70 46 H86 C90 46 94 50 94 54 C94 58 90 62 86 62 H70 C66 62 62 58 62 54 C62 50 66 46 70 46 Z M38 54 H62 Z" />
          <path id="sneaker" d={`
            M 5 88 L 5 46
            C 5 32 13 22 25 20
            L 36 19 L 34 10
            C 33 6 37 4 41 5
            C 46 6 48 10 47 14
            L 46 19 L 62 19
            C 78 19 90 32 93 50
            L 95 76 L 95 82
            C 95 86 91 88 87 88
            L 13 88 C 9 88 5 86 5 88 Z
            M 5 82 L 95 82
            M 34 19 C 36 17 39 15 41 15 C 44 15 46 17 46 19
          `} />
          <path id="handbag" d={`
            M 14 44 C 14 40 17 38 21 38
            L 35 38 L 35 24 C 35 18 38 14 42 14
            C 46 14 48 18 48 24 L 48 38
            L 52 38 L 52 24 C 52 18 54 14 58 14
            C 62 14 65 18 65 24 L 65 38
            L 79 38 C 83 38 86 40 86 44
            L 86 88 C 86 92 83 94 79 94
            L 21 94 C 17 94 14 92 14 88 Z
            M 14 56 L 86 56
            M 42 24 C 42 20 44 18 46 18 C 48 18 48 20 48 24
            M 52 24 C 52 20 53 18 55 18 C 58 18 58 20 58 24
          `} />
        </defs>
        <path id="morph" fill="url(#grad)" d="M50 10 C53 12 56 16 57 20 C58 24 56.5 28 55 32 L54 44 L58 88 H42 L46 44 L45 32 C43.5 28 42 24 43 20 C44 16 47 12 50 10 Z M45 88 H55 L53 95 H47 Z" />
        {/* SNEAKER DETAILS */}
        <g id="sneakerDetails" opacity="0">
          <path fill="#c8b0ff" d="M34 19 C36 17 39 15 41 15 C44 15 46 17 46 19 L46 13 C46 9 44 6 41 6 C38 6 36 8 35 11 Z" />
          <line x1="36" y1="22" x2="46" y2="26" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="46" y1="22" x2="36" y2="26" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="36" y1="28" x2="46" y2="32" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="46" y1="28" x2="36" y2="32" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="36" y1="34" x2="46" y2="38" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="46" y1="34" x2="36" y2="38" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="36" cy="22" r="1" fill="white" />
          <circle cx="46" cy="22" r="1" fill="white" />
          <circle cx="36" cy="28" r="1" fill="white" />
          <circle cx="46" cy="28" r="1" fill="white" />
          <circle cx="36" cy="34" r="1" fill="white" />
          <circle cx="46" cy="34" r="1" fill="white" />
          <circle cx="36" cy="40" r="1" fill="white" />
          <circle cx="46" cy="40" r="1" fill="white" />
          <path fill="none" stroke="white" strokeWidth="1.2" strokeLinecap="round" d="M38 40 C36 38 34 39 35 41 C36 43 39 42 41 40 C43 38 46 39 45 41 C44 43 41 42 41 40" />
          <path fill="none" stroke="#c8b0ff" strokeWidth="1.5" strokeLinecap="round" d="M 18 60 C 35 54 60 54 80 62" />
          <line x1="5" y1="82" x2="95" y2="82" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        </g>
        {/* HANDBAG DETAILS */}
        <g id="handbagDetails" opacity="0">
          <path fill="none" stroke="#f9c85a" strokeWidth="1.5" strokeLinecap="round" d="M 37 38 C 37 30 39 22 42 20 C 45 18 47 22 47 30 L 47 38" />
          <path fill="none" stroke="#f9c85a" strokeWidth="1.5" strokeLinecap="round" d="M 53 38 C 53 30 55 22 58 20 C 61 18 63 22 63 30 L 63 38" />
          <rect x="34" y="36" width="15" height="5" rx="2.5" fill="none" stroke="#f9c85a" strokeWidth="1.5" />
          <rect x="51" y="36" width="15" height="5" rx="2.5" fill="none" stroke="#f9c85a" strokeWidth="1.5" />
          <path fill="none" stroke="white" strokeWidth="0.8" strokeDasharray="2 2" strokeLinecap="round" d="M 18 54 L 82 54" />
          <rect x="43" y="59" width="14" height="9" rx="3" fill="#f9c85a" />
          <line x1="50" y1="57" x2="50" y2="62" stroke="#f9c85a" strokeWidth="2" strokeLinecap="round" />
          <circle cx="47" cy="63" r="1" fill="white" opacity="0.7" />
          <path fill="none" stroke="white" strokeWidth="0.8" strokeDasharray="2 2" strokeLinecap="round" d="M 22 74 L 78 74" />
          <circle cx="20" cy="90" r="2" fill="#f9c85a" />
          <circle cx="80" cy="90" r="2" fill="#f9c85a" />
          <circle cx="20" cy="48" r="2" fill="#f9c85a" />
          <circle cx="80" cy="48" r="2" fill="#f9c85a" />
        </g>
        {/* PHONE CAMERAS */}
        <g id="phoneCameras" opacity="0">
          <circle cx="38.8" cy="22.8" r="4.8" fill="#f6f0ff" />
          <circle cx="50.3" cy="22.8" r="4.8" fill="#f6f0ff" />
          <circle cx="38.8" cy="34.2" r="4.8" fill="#f6f0ff" />
          <circle cx="38.8" cy="22.8" r="2.25" fill="#1b1328" />
          <circle cx="50.3" cy="22.8" r="2.25" fill="#1b1328" />
          <circle cx="38.8" cy="34.2" r="2.25" fill="#1b1328" />
          <circle cx="50.7" cy="34.2" r="1.2" fill="#f6f0ff" />
        </g>
      </svg>
      <div className="label" id="shapeLabel">dress</div>
    </div>
  );
}

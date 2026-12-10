# Analytica 3D Physics Lab — Design & Architecture Lock
1. TECH STACK: Plain HTML5 + CSS3 + Vanilla JS (ES Modules) + local `vendor/three/`. Zero build step.
2. LANGUAGE: 100% Bangla (বাংলা) UI, buttons, labels, formulas, and readings.
3. ANALYTICA COLOR PALETTE:
   - Light Mode (Default): --paper: #f5f4ee, --surface: #ffffff, --surface-nested: #eceae1, --ink: #151822, --ink-2: #424656, --hairline: rgba(21,24,34,0.12), --brand-blue: #2563eb, --green: #059669, --amber: #d97706, --red: #dc2626
   - Dark Mode ([data-theme="dark"]): --paper: #12141c, --surface: #1a1d28, --ink: #f3f4f8, --ink-2: #cbd0de, --brand-blue: #60a5fa, --green: #34d399, --amber: #fbbf24, --red: #f87171
   - Grid background on 3D canvas: subtle blueprint grid using rgba(37, 99, 235, 0.06).
4. TYPOGRAPHY: Google Fonts 'Noto Sans Bengali', 'Plus Jakarta Sans', and 'JetBrains Mono'.
5. INKWORKS 3D STYLE:
   - Every 3D mesh uses light-grey cel/toon material (#dce2ec, #eef1f6) with crisp #151822 ink edge outlines (THREE.EdgesGeometry + LineSegments). No dark realistic shadows.
6. CONSTANT ORIENTATION & LAYOUT:
   - Top Header (52px): "← ল্যাব হাব" link, Bangla Lab Title, Light/Dark theme toggle, and Reset button.
   - Desktop: Left 70% = 3D Drafting Canvas (with OrbitControls) | Right 30% = Scrollable Bangla Controls, Formulas, Live Readouts & Table/Graph.
   - Mobile (< 900px): Top 50vh = 3D Canvas | Bottom = Scrollable Controls & Readouts.
7. GUIDED PRACTICAL SYSTEM:
   - প্রতিটি প্র্যাকটিক্যাল ল্যাবে (P-01 থেকে P-08) বাধ্যতামূলকভাবে `core/lab-guide.js` ব্যবহার করে ওয়েলকাম পপআপ, ধাপে ধাপে শিখো (লাইভ ব্যাখ্যাসহ) এবং প্র্যাকটিক্যাল সম্পন্ন করো—এই ৩টি অংশ থাকতে হবে।
8. STRICT PRACTICAL VERIFICATION RULE:
   - "প্র্যাকটিক্যাল সম্পন্ন করো" মোডে (P-01 থেকে P-08) স্কেল পাঠ (`M`/`L` ও `V`/`C`) অবশ্যই প্রকৃত মানের সাথে একদম সমান (`Math.abs(input - expected) < 0.001`) হতে হবে এবং সব গাণিতিক হিসাবের মান (যেমন `D`, `d`, `h`, `r`, `A`, `Volume`, `R`) শতাংশ (%) টলারেন্স ছাড়া সর্বোচ্চ `±0.02` ফিক্সড রাউন্ডিং টলারেন্সে যাচাই করতে হবে। এছাড়া একই রাউন্ডে একই বস্তুর ডুপ্লিকেট রেকর্ড বন্ধ রাখতে হবে।
9. PRACTICAL COMPLETION MODAL:
   - প্রতিটি প্র্যাকটিক্যালে (P-01 থেকে P-08) "প্র্যাকটিক্যাল সম্পন্ন করো" মোডে তথ্য সঠিকভাবে যাচাই ও জমা হওয়ার পর বাধ্যতামূলকভাবে `core/lab-guide.js`-এর `showCompletionModal()` দেখাতে হবে (যাচাইকৃত ফলাফল ও পরবর্তী এক্সপেরিমেন্ট বা ল্যাব হাব বাটনসহ)।

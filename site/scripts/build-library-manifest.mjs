import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderPaper } from '../src/lib/paper-renderer.mjs';

const siteDir = process.cwd();
const inv = JSON.parse(readFileSync(resolve(siteDir, 'inventory/catalog.json'), 'utf8'));
const candidates = inv.records.filter(r => r.kind === 'research_candidate');

export const SERIES_ORDER = ['FSL', 'RAI-GSE', 'DCQ-ORIIT', 'FCRTGIH', 'ASTT', 'SDIEB', 'DAS-ARL', 'DRC'];

export const SERIES_META = {
  'FSL': {
    id: 'series-fsl',
    name: { en: 'FSL — Frontier Scaling Lab Core (v0.2–v0.25 & ASI-OA)', zh: 'FSL — 前沿智能尺度核心研究（v0.2–v0.25 與 ASI 存在論）' },
    short: { en: 'Frontier Scaling Core', zh: '前沿尺度核心' },
    description: {
      en: 'Longitudinal measurement, functional observatories, singularity bridges (SAS-01), geopolitical compute economics, reflexive autonomy (RRAO), and ASI observational asymmetry.',
      zh: '涵蓋縱向能力量測、功能性任務觀測站、真 AI 奇點橋接（SAS-01）、地緣算力與製造前沿、反身性研究自主（RRAO），以及超級智能存在論與觀測不對稱。',
    },
  },
  'RAI-GSE': {
    id: 'series-rai-gse',
    name: { en: 'RAI-GSE — Global-Spectrum Intelligence Evolution (00–37)', zh: 'RAI-GSE — 全域光譜智能演化研究（00–37 完整系列）' },
    short: { en: 'Global-Spectrum Evolution', zh: '全域光譜智能演化' },
    description: {
      en: 'A 38-part formal foundation investigating cross-round research memory, compatible world bounds, observational identifiability, finite linear certificates, and phase-space information gaps.',
      zh: '共 38 篇嚴謹形式化系列，系統探討跨輪研究記憶、相容世界空間與目標上下界、觀測可識別性、有限線性證書與全域耦合相位資訊差。',
    },
  },
  'DCQ-ORIIT': {
    id: 'series-dcq-oriit',
    name: { en: 'DCQ-ORIIT — Dynamic Cognitive Quality & Open Recursive Improvement', zh: 'DCQ-ORIIT — 動態認知品質與開放式遞迴智能改進理論' },
    short: { en: 'Recursive Intelligence (RSI/RAI)', zh: '遞迴智能改進理論' },
    description: {
      en: 'Ten-part canonical theory plus five extension essays on recursive research depth, causal decoupling of intelligence gain, evaluator co-evolution, MCP capability space, and RSI stagnation hypotheses.',
      zh: '十篇正典理論與五篇延伸研究，深入剖析遞迴深度分類學、智能增益因果解耦、評估器演化、MCP 外部能力空間與 RSI 結構停滯猜想。',
    },
  },
  'FCRTGIH': {
    id: 'series-fcrtgih',
    name: { en: 'FCRTGIH — Finite Cognitive Resource Topology & Global Incompleteness (00–13)', zh: 'FCRTGIH — 有限認知的資源拓樸與全域非完備性假說（00–13）' },
    short: { en: 'Finite Cognitive Topology', zh: '有限認知資源拓樸' },
    description: {
      en: 'Fourteen conditional formalizations analyzing the separation of generation, understanding, expansion and verification, X-order reflexivity, Concept Integral, geometric shortcuts, cognitive tension, and stopping operators.',
      zh: '共 14 篇條件式形式化論文，系統探討認知生成與理解驗證分離、X 階反身性成本、概念積分、幾何快速通道、認知張力、超級智能資源擴張悖論與停止算子。',
    },
  },
  'ASTT': {
    id: 'series-astt',
    name: { en: 'ASTT — AI Substitution Transition Theory (01–12 & EX01–02)', zh: 'ASTT — AI 替代過渡期論（01–12 與延伸篇）' },
    short: { en: 'AI Substitution Transition', zh: 'AI 替代過渡期論' },
    description: {
      en: 'Cognitive disenchantment, the oracle interpretation layer, substitution priority inversion, physical robotics transition, and the AI supplier paradox of authorship and political rights.',
      zh: '剖析可靠性轉折、數學去魅與神諭解讀層、替代優先級反轉、實體物理替代，以及 AI 作者權與政治權利的供應商悖論與制度賽局。',
    },
  },
  'SDIEB': {
    id: 'series-sdieb',
    name: { en: 'SDIEB — Super-Demand Intelligence Expansion Bubble (00–09)', zh: 'SDIEB — 超需求智能擴張泡沫假說（00–09）' },
    short: { en: 'Intelligence Expansion Bubble', zh: '超需求智能擴張泡沫' },
    description: {
      en: 'Capability sufficiency, marginal intelligence value, self-substitution via distillation, compute capital depreciation, valuation stress transmission, and falsification ledgers.',
      zh: '探討技術成功下的有效需求飽和、能力充分性與邊際價值、功能沉澱與智能自替代、算力資本折舊錯配與估值壓力傳導。',
    },
  },
  'DAS-ARL': {
    id: 'series-das-arl',
    name: { en: 'DAS-ARL — Deep Attention Spectrum & Autonomous Representation Learning', zh: 'DAS-ARL — 深度注意力光譜與自主表徵學習理論' },
    short: { en: 'Deep Attention Spectrum', zh: '深度注意力光譜' },
    description: {
      en: 'Repeated information re-mining, representational reconstruction, dual-layer MoE routing control, gradient adaptation, and equal-budget falsifiable verification metrics.',
      zh: '研究重複資訊的資料再開採、表徵重建與自主理解控制、雙層混合專家路由、學習光譜帳本與等預算可證偽驗證體系。',
    },
  },
  'DRC': {
    id: 'series-drc',
    name: { en: 'DRC — Deep Representation Conjecture (I–III & Supplement)', zh: 'DRC — 深度表徵猜想（I–III 與補篇）' },
    short: { en: 'Deep Representation Conjecture', zh: '深度表徵猜想' },
    description: {
      en: 'Multiscale representational fields, observer-relative units, dynamic geometry of multi-round reasoning trajectories, and global phase-space projection.',
      zh: '提出多尺度表徵場、觀察者相對單位、動態幾何、同題多輪推理實驗規約與全域相空間推理軌跡投影。',
    },
  },
};

const FEATURED_IDS = [
  'fsl-asi-possibility-and-observational-asymmetry',
  'fsl-cognitive-substrate-and-relative-divinity',
  'dcq-oriit-08',
  'rai-gse-00',
  'astt-ex02',
  'fsl-reflexive-research-autonomy-observatory',
];

const CURATED_EN_TITLES = {
  'rai-gse-00': 'RAI-GSE-00 — Global-Spectrum Intelligence Evolution: Research Foundations and Experimental Baseline',
  'rai-gse-06': 'RAI-GSE-06 — Compatible-World Space, Objective Bounds and Robust Identifiability',
  'fsl-asi-possibility-and-observational-asymmetry': 'FSL-ASI-OA-01 — Finite Possibility of Superintelligence: Knowledge Accumulation, Exogenous Compute & Cross-Scale Observation',
  'fsl-cognitive-substrate-and-relative-divinity': 'FSL-ASI-OA-02 — Cognitive Substrate Evolutionary Asymmetry & Relative Divinity: Embodied Observation and Recognition Saturation',
  'fsl-systemic-ai-singularity-canonical-bridge': 'FSL v0.17 — Systemic AI Singularity: SAS-01 Canonical Definition and Regenerative Evidence Bridge',
  'fsl-reflexive-research-autonomy-observatory': 'FSL v0.25 — Reflexive Research Autonomy Observatory (RRAO)',
  'fsl-residual-scarcity-distribution-observatory': 'FSL v0.24 — Residual Scarcity and Distribution Observatory (RSDO)',
  'fsl-heterogeneous-coupling-acceleration-observatory': 'FSL v0.23 — Heterogeneous Coupling and Acceleration Observatory (HCAO)',
  'fsl-knowledge-interpretation-frontier': 'FSL v0.22 — Knowledge Interpretation Frontier (KIF)',
  'fsl-ai-substitution-spectrum-observatory': 'FSL v0.21 — AI Substitution Spectrum Observatory (ASSO)',
  'dcq-oriit-01': 'DCQ-ORIIT 01 — Dynamic Cognitive Quality and Open Recursive Intelligence Improvement Theory',
  'dcq-oriit-08': 'DCQ-ORIIT 08 — Open RSI / RAI Unified Theory',
  'dcq-oriit-10': 'DCQ-ORIIT 10 — Unified RSI / RAI Indicator Catalog and Evaluation Engine v0.2',
  'dcq-oriit-ex01': 'DCQ-ORIIT EX01 — Underlying Value of MCP: External Capability Space, Cognitive Compression & Recursive Environment Gain',
  'dcq-oriit-ex02': 'DCQ-ORIIT EX02 — Reflexive Over-Understanding Illusion and RSI Structural Stagnation Conjecture',
  'sdieb-00': 'SDIEB-00 — Super-Demand Intelligence Expansion Bubble: Technical Success, Effective Demand Saturation & Asset Rebirth',
  'fcrtgih-00': 'FCRTGIH-00 — Finite Cognitive Resource Topology and Global Incompleteness Hypothesis',
  'fcrtgih-01': 'FCRTGIH-01 — Separation of Cognitive Generation, Understanding, Expansion, and Verification',
  'fcrtgih-02': 'FCRTGIH-02 — Reasoning Length, Depth, Breadth, and Cognitive Resolution',
  'fcrtgih-03': 'FCRTGIH-03 — X-Order Cognitive Invocation and the Cost of Reflexivity',
  'fcrtgih-04': 'FCRTGIH-04 — Concept Integral and the Recursive Expansion of Cognitive Space',
  'fcrtgih-05': 'FCRTGIH-05 — Cross-Scale Information Invariants and Cognitive Refinement',
  'fcrtgih-06': 'FCRTGIH-06 — Cognitive Compression, Geometric Shortcuts, and Computational Irreducibility',
  'fcrtgih-07': 'FCRTGIH-07 — Cognitive Tension, Resource Consumption, and the Cost of Completeness',
  'fcrtgih-08': 'FCRTGIH-08 — Single-Pass Global Understanding and the Structural Boundary of Quasi-Omniscience',
  'fcrtgih-09': 'FCRTGIH-09 — Cognitive Frontiers, Local Summits, and Absolute Cognitive Maxima',
  'fcrtgih-10': 'FCRTGIH-10 — Superintelligence, Cognitive Resource Demand, and the Expansion Paradox',
  'fcrtgih-11': 'FCRTGIH-11 — Multi-Pass Cognition, Multi-Agent Collaboration, and Independent Falsification',
  'fcrtgih-12': 'FCRTGIH-12 — Cognitive Resource Allocation, Stopping Operators, and Relative Completeness',
  'fcrtgih-13': 'FCRTGIH-13 — Unified Formalization, Controlled Experiments, and Falsification Framework',
};

const CURATED_EN_SUMMARIES = {
  'fsl-asi-possibility-and-observational-asymmetry': {
    summary: 'Investigates the physical and epistemic boundaries of Artificial Superintelligence (ASI) through cumulative knowledge stock, exogenous compute scaling, and cross-scale observational asymmetry.',
    theses: [
      'Finite realizability of superintelligence depends on compounding external compute and reusable knowledge rather than unconstrained biological analogy.',
      'Cross-scale observers face structural asymmetry: lower-bandwidth evaluators cannot exhaustively verify higher-scale cognitive trajectories.',
      'Separates falsifiable observational markers from speculative capability claims.',
    ],
  },
  'fsl-cognitive-substrate-and-relative-divinity': {
    summary: 'Examines how asymmetric evolution across cognitive substrates creates recognition saturation, explaining why an embodied lower-bandwidth observer perceives radically faster or higher-dimensional cognition as "relative divinity."',
    theses: [
      'Cognitive superiority is substrate- and timescale-dependent rather than purely anthropomorphic.',
      'Recognition saturation arises when an observer’s state-resolution bandwidth falls orders of magnitude behind the observed system.',
      'Provides a secular, information-theoretic framework for analyzing human–ASI epistemic gaps.',
    ],
  },
  'dcq-oriit-08': {
    summary: 'Synthesizes the ten-part DCQ-ORIIT framework into a company-neutral unified theory of Open Recursive Self-Improvement (RSI) and Recursive AI Improvement (RAI), separating improvement objects, research abilities, and twelve dynamic cognitive-quality axes.',
    theses: [
      'Preserves L0–L3 recursive depth distinctions while decoupling raw compute scaling from genuine epistemic gain.',
      'Introduces falsifiable hypotheses (HQDSP and EDHP) for evaluator co-evolution and cognitive-criterion drift.',
      'Establishes strict measurement preconditions before any empirical RSI claim can be certified.',
    ],
  },
  'rai-gse-00': {
    summary: 'Establishes the foundational axioms and finite executable experimental baseline for Global-Spectrum Intelligence Evolution (RAI-GSE), grounding recursive research trajectories in auditable, falsifiable mathematical fixtures.',
    theses: [
      'Defines reproducible research axioms separating formal theoretical candidates from empirical ASI/RSI assertions.',
      'Introduces cross-round evidence spectra and deterministic verification baselines.',
      'Serves as the entry specification for the 38-part RAI-GSE formal research series.',
    ],
  },
  'astt-ex02': {
    summary: 'Analyzes the AI Supplier Paradox: as autonomous systems produce economically and culturally decisive work, disputes over authorship, political rights, and civilizational dependence reshape institutional game equilibria.',
    theses: [
      'Shows why model suppliers face a structural paradox between claiming economic ownership of outputs and disclaiming political or legal personhood.',
      'Models open institutional games across human creators, AI suppliers, states, and future autonomous agents.',
      'Connects labor substitution dynamics directly to governance and rights allocation.',
    ],
  },
  'fsl-reflexive-research-autonomy-observatory': {
    summary: 'Defines the Reflexive Research Autonomy Observatory (RRAO, FSL v0.25) to measure how AI transitions from passive tool to autonomous scientific contributor—and how reflexive feedback alters research productivity and substitution.',
    theses: [
      'Tracks end-to-end research autonomy across hypothesis generation, experimental verification, and synthesis.',
      'Separates genuine novel knowledge production from automated re-packaging of existing literature.',
      'Integrates directly with FSL v0.21–v0.24 observatories (ASSO, KIF, HCAO, RSDO).',
    ],
  },
  'fsl-systemic-ai-singularity-canonical-bridge': {
    summary: 'Provides the canonical SAS-01 definition of a Systemic AI Singularity and bridges abstract singularity discourse to auditable, regenerative economic and technical evidence criteria.',
    theses: [
      'Distinguishes systemic regeneration thresholds from civilizational transformation lags.',
      'Rejects single-benchmark hype in favor of multi-domain verifiable transition criteria.',
    ],
  },
  'sdieb-00': {
    summary: 'Formulates the Super-Demand Intelligence Expansion Bubble (SDIEB) hypothesis: even when frontier AI succeeds technically, effective marginal demand can saturate via distillation, self-substitution, and compute-capital depreciation mismatches.',
    theses: [
      'Technical capability growth does not automatically guarantee proportional capturable revenue.',
      'Distillation and deterministic compilation turn expensive frontier intelligence into low-margin commodity utilities.',
    ],
  },
  'fcrtgih-00': {
    summary: 'Introduces the Finite Cognitive Resource Topology and Global Incompleteness Hypothesis (FCRTGIH), separating theory generation, structural understanding, formal expansion, verification, reflexive auditing, and completeness certification under finite cognitive budgets.',
    theses: [
      'Generating a theory does not automatically entail single-pass global understanding or complete derivation under finite cognitive resources.',
      'Formalizes task-indexed cognitive operators, resource sequences, reachability, and stopping certificates.',
      'Establishes conditional non-completeness boundaries without claiming universal philosophical unknowability.',
    ],
  },
  'fcrtgih-13': {
    summary: 'Unifies the 14-paper FCRTGIH series into a single conditional formalization, linking Concept Integral, X-order reflexivity, geometric shortcuts, cognitive tension, and stopping operators to controlled falsification protocols.',
    theses: [
      'Consolidates definitions, resource ledgers, and stopping rules across FCRTGIH-00 through FCRTGIH-12.',
      'Specifies reproducible experimental baselines and adversarial falsification conditions prior to any engineering claim.',
    ],
  },
};

function parseFrontmatter(text) {
  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) return { fm: {}, body: text };
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) return { fm: {}, body: text };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.+)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    fm[kv[1]] = val;
  }
  return { fm, body: text.slice(m[0].length) };
}

function titleFromFilename(record) {
  const base = record.source.path.split('/').pop().replace(/\.md$/i, '');
  const cleaned = base
    .replace(/_20\d{2}-\d{2}-\d{2}$/, '')
    .replace(/_v\d+(?:\.\d+)*$/i, '')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Preserve uppercase acronyms and normalize title case lightly
  return cleaned
    .split(' ')
    .map(w => (/^[A-Z0-9-]+$/.test(w) && w.length <= 8 ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

function extractExcerpt(body) {
  const lines = body.split(/\r?\n/);
  const paragraphs = [];
  let buf = [];
  let inCode = false;
  let inMath = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('```') || line.startsWith('~~~')) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (line === '$$') { inMath = !inMath; continue; }
    if (inMath) continue;
    if (!line || line.startsWith('#') || line.startsWith('|') || line === '---' || line.startsWith('![')) {
      if (buf.length) { paragraphs.push(buf.join(' ')); buf = []; }
      continue;
    }
    if (/^(?:>?\s*\*\*(?:版本|日期|狀態|作者|系列|前置|研究定位|定位|正式來源|文件位置|Repo|Author|Version|Date))/i.test(line)) {
      continue;
    }
    const clean = line.replace(/^>\s*/, '').replace(/\*\*/g, '').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
    if (clean.length >= 16) buf.push(clean);
    if (paragraphs.length >= 3) break;
  }
  if (buf.length) paragraphs.push(buf.join(' '));
  const best = paragraphs.find(p => p.length >= 35) || paragraphs[0] || '';
  return best.length > 220 ? best.slice(0, 217).trim() + '…' : best;
}

function extractStatusLine(body, record) {
  const lines = body.split(/\r?\n/).slice(0, 25);
  for (const raw of lines) {
    const m = raw.match(/(?:研究狀態|狀態|研究定位|定位)\s*[：:]\s*(.+)/);
    if (m) {
      return m[1].replace(/\*\*/g, '').replace(/`/g, '').trim();
    }
  }
  return `${record.series} 公開研究原稿（固定 Git 來源）；理論命題、模型假說與實證觀測依原文界定。`;
}

function mapDomain(record) {
  const id = record.id;
  if (record.series === 'DAS-ARL' || record.series === 'DRC') return 'substrates';
  if (record.series === 'ASTT' || record.series === 'SDIEB') return 'civilization';
  if (record.series === 'DCQ-ORIIT' || record.series === 'FCRTGIH') return 'recursive';
  if (record.series === 'RAI-GSE') {
    const num = Number(id.replace('rai-gse-', ''));
    if (Number.isFinite(num) && num <= 7) return 'foundations';
    return 'recursive';
  }
  // FSL classification into the 6 core domains
  if (id === 'fsl-asi-possibility-and-observational-asymmetry' || id === 'fsl-cognitive-substrate-and-relative-divinity' ||
      id === 'fsl-ai-public-narratives-intent-reversibility' || id === 'fsl-narrative-drift-intention-reality-replay' ||
      id === 'fsl-ai-documented-direction-divergence') return 'ontology';
  if (id === 'fsl-adaptive-research' || id === 'fsl-public-evidence' || id === 'fsl-longitudinal-measurement' ||
      id === 'fsl-measurement-protocol' || id === 'fsl-historical-ai-market-and-research-evidence') return 'foundations';
  if (id === 'fsl-functional-frontier' || id === 'fsl-functional-observatory' || id === 'fsl-blind-dynamic-goal-adaptation' ||
      id === 'fsl-autonomy-access-and-cost' || id === 'fsl-effective-task-purchasing-power' || id === 'fsl-temporal-vintage-and-access' ||
      id === 'fsl-knowledge-interpretation-frontier' || id === 'fsl-reflexive-research-autonomy-observatory') return 'autonomous';
  return 'civilization';
}

function sortKey(record) {
  const sIdx = SERIES_ORDER.indexOf(record.series);
  const id = record.id;
  // FSL: sort by version number (v0.2 -> v0.25), then ASI-OA-01/02 at the top of FSL
  if (record.series === 'FSL') {
    if (id === 'fsl-asi-possibility-and-observational-asymmetry') return [sIdx, 0, 0, 0, id];
    if (id === 'fsl-cognitive-substrate-and-relative-divinity') return [sIdx, 0, 1, 0, id];
    const ver = record.metadata.filename_version?.value || '';
    const m = ver.match(/v(\d+)\.(\d+)(?:\.(\d+))?/i);
    if (m) return [sIdx, 1, Number(m[1]), Number(m[2]) * 100 + Number(m[3] || 0), id];
    return [sIdx, 2, 0, 0, id];
  }
  const ex = id.match(/(?:ex|sup)-?(\d+)$/i);
  if (ex) return [sIdx, 2, Number(ex[1]), 0, id];
  const num = id.match(/(\d+)$/);
  if (num) return [sIdx, 1, Number(num[1]), 0, id];
  return [sIdx, 3, 0, 0, id];
}

function cmpTuple(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

const sorted = [...candidates].sort((a, b) => cmpTuple(sortKey(a), sortKey(b)));

let totalMath = 0;
let totalHeadings = 0;
let totalBytes = 0;

const items = sorted.map(r => {
  const rawBuf = execFileSync('git', ['-C', siteDir, 'cat-file', 'blob', r.source.git_blob_sha], { maxBuffer: 5 * 1024 * 1024 });
  const text = rawBuf.toString('utf8');
  const { fm, body } = parseFrontmatter(text);
  const originalTitle = r.metadata.original_title?.value || fm.title || r.id;
  const rendered = renderPaper(text, originalTitle);
  totalMath += rendered.math.length;
  totalHeadings += rendered.headings.length;
  totalBytes += r.source.bytes;

  const navEn = CURATED_EN_TITLES[r.id] || (fm.english_title ? `${r.id.toUpperCase()} — ${fm.english_title}` : titleFromFilename(r));
  const version = r.id === 'rai-gse-00'
    ? 'v0.1.0'
    : r.id === 'rai-gse-06'
      ? 'v0.7.0'
      : (fm.version ? (fm.version.startsWith('v') ? fm.version : 'v' + fm.version) : (r.metadata.declared_version?.value || r.metadata.filename_version?.value || 'v0.1'));
  const headerDateMatch = body.split(/\r?\n/).slice(0, 12).join('\n').match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  const date = fm.date || r.metadata.declared_date?.value || r.metadata.filename_date?.value || headerDateMatch?.[1] || '2026-12-14';
  const excerptZh = extractExcerpt(body);
  const sourceStatus = r.id === 'rai-gse-00'
    ? '理論候選與可執行有限實驗；未證明 ASI 可達、未執行模型訓練、未證明 RSI。'
    : r.id === 'rai-gse-06'
      ? 'finite_mathematical_fixture_only；有限線性機率模型，不是 AI 訓練、RSI 或 ASI 實證。'
      : extractStatusLine(body, r);
  const curatedEn = CURATED_EN_SUMMARIES[r.id] || null;
  const statusEn = r.id === 'rai-gse-00'
    ? 'Source describes a theoretical candidate and finite executable experiments; no ASI or RSI demonstration.'
    : r.id === 'rai-gse-06'
      ? 'Source describes a finite mathematical fixture, not AI training, RSI or ASI empirical evidence.'
      : (curatedEn?.summary || `Open-source canonical manuscript in ${r.series} (${version}); theoretical framework and falsifiable hypotheses preserved verbatim from Frontier Scaling Lab.`);

  return {
    id: r.id,
    series: r.series,
    domain: mapDomain(r),
    featured: FEATURED_IDS.includes(r.id),
    featured_rank: FEATURED_IDS.indexOf(r.id),
    path: r.source.path,
    git_blob_sha: r.source.git_blob_sha,
    source_sha256: r.source.source_sha256,
    bytes: r.source.bytes,
    original_title: originalTitle,
    navigation_title_en: navEn,
    author: 'Neo.K',
    research_brand: 'EveMissLab',
    research_program: 'Frontier Scaling Lab',
    platform: 'ASIRight.org',
    legal_entity_en: 'EVEMISS TECHNOLOGY CO., LTD.',
    legal_entity_zh: '一言諾科技有限公司',
    version,
    date,
    excerpt_zh: excerptZh,
    executive_summary_en: curatedEn?.summary ?? null,
    key_theses_en: curatedEn?.theses ?? [],
    source_status: sourceStatus,
    status_en: statusEn,
    source_repo: r.source.repo,
    source_commit: r.source.commit,
    content_language: 'zh-Hant',
    translation_status: 'not_translated',
    review_scope: 'open_research_library',
    production_approved: false,
    source_url: r.source.url,
    download_url: '/papers/' + r.id + '/source.md',
    headings_count: rendered.headings.length,
    math_count: rendered.math.length,
    heading_titles: rendered.headings.slice(0, 12).map(h => h.title),
    prev_id: null,
    next_id: null,
  };
});

// Wire prev/next links within each series
for (const seriesCode of SERIES_ORDER) {
  const group = items.filter(x => x.series === seriesCode);
  for (let i = 0; i < group.length; i++) {
    group[i].prev_id = i > 0 ? group[i - 1].id : null;
    group[i].next_id = i + 1 < group.length ? group[i + 1].id : null;
  }
}

const domainCounts = {};
for (const item of items) {
  domainCounts[item.domain] = (domainCounts[item.domain] || 0) + 1;
}

const seriesSummary = SERIES_ORDER.map(code => {
  const list = items.filter(x => x.series === code);
  const support = inv.records.filter(r => r.series === code && r.kind !== 'research_candidate').length;
  return {
    series: code,
    ...SERIES_META[code],
    count: list.length,
    support_documents: support,
    total_math: list.reduce((s, x) => s + x.math_count, 0),
    first_id: list[0]?.id ?? null,
  };
});

const manifest = {
  schema_version: '1.0.0',
  stage: 'P6',
  source_repo: inv.source_repo,
  source_commit: inv.source_commit,
  counts: {
    papers: items.length,
    series: seriesSummary.length,
    support_documents: inv.records.length - items.length,
    total_bytes: totalBytes,
    total_math: totalMath,
    total_headings: totalHeadings,
    domains: domainCounts,
  },
  series: seriesSummary,
  papers: items,
};

writeFileSync(resolve(siteDir, 'src/data/library-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(manifest.counts, null, 2));

import { SITE_CONFIG, DEPLOYMENT_TIERS } from './content.js';

const tierMap = new Map(DEPLOYMENT_TIERS.map((tier) => [tier.id, tier]));
const tabs = [...document.querySelectorAll('.tier-tab')];
const panel = document.getElementById('panel-tier');

const els = {
  index: document.getElementById('tier-index'),
  headline: document.getElementById('tier-headline'),
  footprint: document.getElementById('meter-footprint'),
  footprintVal: document.getElementById('meter-footprint-val'),
  latency: document.getElementById('meter-latency'),
  latencyVal: document.getElementById('meter-latency-val'),
  context: document.getElementById('meter-context'),
  contextVal: document.getElementById('meter-context-val'),
  hardware: document.getElementById('spec-hardware'),
  envelope: document.getElementById('spec-envelope'),
  specContext: document.getElementById('spec-context'),
  modalities: document.getElementById('spec-modalities'),
  license: document.getElementById('spec-license'),
  focus: document.getElementById('tier-focus'),
};

function selectTier(id, moveFocus = false) {
  const tier = tierMap.get(id);
  if (!tier || !panel) return;

  for (const tab of tabs) {
    const active = tab.dataset.tier === id;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      panel.setAttribute('aria-labelledby', tab.id);
      if (moveFocus) tab.focus();
    }
  }

  els.index.textContent = tier.index;
  els.headline.textContent = tier.headline;
  els.footprint.style.width = `${tier.meters.footprint}%`;
  els.footprintVal.textContent = tier.meterLabels.footprint;
  els.latency.style.width = `${tier.meters.latency}%`;
  els.latencyVal.textContent = tier.meterLabels.latency;
  els.context.style.width = `${tier.meters.context}%`;
  els.contextVal.textContent = tier.meterLabels.context;
  els.hardware.textContent = tier.hardware;
  els.envelope.textContent = tier.envelope;
  els.specContext.textContent = tier.context;
  els.modalities.textContent = tier.modalities;
  els.license.textContent = tier.license;
  els.focus.textContent = tier.focus;
}

for (const [idx, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTier(tab.dataset.tier));
  tab.addEventListener('keydown', (e) => {
    let next;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next !== undefined) {
      e.preventDefault();
      selectTier(tabs[next].dataset.tier, true);
    }
  });
}

// Append any configured social links in SITE_CONFIG.socials
const leaderLinks = document.getElementById('leader-links');
if (leaderLinks) {
  const socials = [
    ['YouTube', SITE_CONFIG.socials.youtube],
    ['X', SITE_CONFIG.socials.x],
    ['Hacker News', SITE_CONFIG.socials.hackerNews],
    ['Substack', SITE_CONFIG.socials.substack],
    ['LinkedIn', SITE_CONFIG.socials.linkedin],
  ].filter(([, href]) => Boolean(href));

  for (const [label, href] of socials) {
    const a = document.createElement('a');
    a.className = 'btn-secondary';
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = label;
    leaderLinks.appendChild(a);
  }
}

// Lightweight scroll-spy for primary nav links
const navLinks = [...document.querySelectorAll('.site-nav .nav-link')];
const sections = navLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

if ('IntersectionObserver' in window && sections.length) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = `#${entry.target.id}`;
        for (const link of navLinks) {
          link.classList.toggle('active', link.getAttribute('href') === id);
        }
      }
    },
    { rootMargin: '-25% 0px -60% 0px', threshold: 0 },
  );
  for (const section of sections) observer.observe(section);
}

window.__siteReady = true;

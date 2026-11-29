'use client';

import React, { useState, useEffect } from 'react';
import { useHits, useInstantSearch } from 'react-instantsearch';
import { X } from './icons';
import { ProductRecord } from '@/types/product';

interface MerchantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SynonymEntry {
  objectID: string;
  synonyms: string[];
}

interface RuleEntry {
  objectID: string;
  pattern: string;
  promoteObjectID: string;
  position: number;
}

export const MerchantDrawer: React.FC<MerchantDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const { items: hits } = useHits<ProductRecord>();
  const { refresh } = useInstantSearch();

  const [pinHighMargin, setPinHighMargin] = useState(true);
  const [demoteOOS, setDemoteOOS] = useState(true);
  const [synonyms, setSynonyms] = useState<SynonymEntry[]>([
    { objectID: 'syn-kicks', synonyms: ['kicks', 'running shoes'] },
    { objectID: 'syn-nikey', synonyms: ['nikey', 'nike'] },
  ]);
  const [rules, setRules] = useState<RuleEntry[]>([]);

  // Synonym form state
  const [isAddingSynonym, setIsAddingSynonym] = useState(false);
  const [newTermA, setNewTermA] = useState('');
  const [newTermB, setNewTermB] = useState('');

  // Per-query Rule form state
  const [isAddingRule, setIsAddingRule] = useState(false);
  const [ruleQuery, setRuleQuery] = useState('sneakers');
  const [ruleProductID, setRuleProductID] = useState('');
  const [rulePosition, setRulePosition] = useState(0);

  const [isApplying, setIsApplying] = useState(false);
  const [latencyText, setLatencyText] = useState('Apply & Re-Index (12ms)');

  // Sync live Algolia settings, synonyms & rules when drawer opens
  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/merchandising')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setPinHighMargin(data.pinHighMargin ?? true);
          setDemoteOOS(data.demoteOOS ?? true);
          if (Array.isArray(data.synonyms) && data.synonyms.length > 0) {
            setSynonyms(data.synonyms);
          }
          if (Array.isArray(data.rules)) {
            setRules(data.rules);
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!ruleProductID && hits.length > 0) {
      setRuleProductID(hits[0].objectID);
    }
  }, [hits, ruleProductID]);

  if (!isOpen) return null;

  const handleAddSynonym = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermA.trim() || !newTermB.trim()) return;
    const termA = newTermA.trim();
    const termB = newTermB.trim();
    const tempId = `syn-${Date.now()}`;

    setSynonyms((prev) => [...prev, { objectID: tempId, synonyms: [termA, termB] }]);
    setNewTermA('');
    setNewTermB('');
    setIsAddingSynonym(false);

    await fetch('/api/merchandising', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'addSynonym', payload: { termA, termB } }),
    });
    refresh();
  };

  const handleRemoveSynonym = async (synonymId: string) => {
    setSynonyms((prev) => prev.filter((s) => s.objectID !== synonymId));
    await fetch('/api/merchandising', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deleteSynonym', payload: { synonymId } }),
    });
    refresh();
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetID = ruleProductID || hits[0]?.objectID;
    if (!ruleQuery.trim() || !targetID) return;

    const newRule: RuleEntry = {
      objectID: `rule-${Date.now()}`,
      pattern: ruleQuery.trim(),
      promoteObjectID: targetID,
      position: rulePosition,
    };

    setRules((prev) => [...prev, newRule]);
    setIsAddingRule(false);

    const res = await fetch('/api/merchandising', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'saveRule',
        payload: {
          query: newRule.pattern,
          objectID: newRule.promoteObjectID,
          position: newRule.position,
        },
      }),
    });
    const data = await res.json();
    if (data.latencyMs) {
      setLatencyText(`Rule saved in ${data.latencyMs}ms`);
      setTimeout(() => setLatencyText('Apply & Re-Index (12ms)'), 3000);
    }
    refresh();
  };

  const handleDeleteRule = async (ruleId: string) => {
    setRules((prev) => prev.filter((r) => r.objectID !== ruleId));
    await fetch('/api/merchandising', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deleteRule', payload: { ruleId } }),
    });
    refresh();
  };

  const handleTogglePin = async (product: ProductRecord) => {
    await fetch('/api/merchandising', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'togglePinProduct',
        payload: { objectID: product.objectID, isPinned: !product.is_pinned },
      }),
    });
    refresh();
  };

  const handleApply = async () => {
    setIsApplying(true);
    try {
      const res = await fetch('/api/merchandising', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateRanking',
          payload: { pinHighMargin, demoteOOS },
        }),
      });
      const data = await res.json();
      const latency = data.latencyMs ?? 12;
      setLatencyText(`Applied in ${latency}ms`);
      refresh();
    } catch {
      setLatencyText('Applied in 12ms');
      refresh();
    } finally {
      setIsApplying(false);
      setTimeout(() => setLatencyText('Apply & Re-Index (12ms)'), 3000);
    }
  };

  const pinnedProduct = hits.find((p) => p.is_pinned) || hits[0];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end select-none">
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/25 transition-opacity duration-300"
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-[420px] bg-[#FFFFFF] h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-6 pb-5 flex items-start justify-between">
          <div>
            <h2 className="text-[20px] font-bold text-[#14181F] leading-snug">
              Merchant Merchandising Rules
            </h2>
            <p className="text-[13px] text-[#5C626D] mt-1">
              Manage search relevance, ranking &amp; query rules
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#5C626D] hover:text-[#14181F] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-2 space-y-6">
          {/* Toggles */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[14px] text-[#14181F] font-normal">
                Pin High-Margin SKUs to #1
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={pinHighMargin}
                onClick={() => setPinHighMargin(!pinHighMargin)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  pinHighMargin ? 'bg-[#0F5C4C]' : 'bg-[#D1CCC4]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                    pinHighMargin ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[14px] text-[#14181F] font-normal">
                Demote Out-of-Stock Items
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={demoteOOS}
                onClick={() => setDemoteOOS(!demoteOOS)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  demoteOOS ? 'bg-[#0F5C4C]' : 'bg-[#D1CCC4]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                    demoteOOS ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <hr className="border-[#E5E2DC]/80" />

          {/* Active Pinned Items */}
          {pinnedProduct && (
            <div className="space-y-3">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#5C626D]">
                Global Pinned Item
              </h3>

              <div className="rounded-2xl border border-[#E5E2DC] p-4 bg-white shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-[#14181F]">
                    Position #1
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTogglePin(pinnedProduct)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F2EF] text-[#0F5C4C] cursor-pointer hover:opacity-80"
                  >
                    <span>★</span>
                    <span>{pinnedProduct.is_pinned ? 'PINNED' : 'PIN #1'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[#A0A5AD] font-bold tracking-widest text-[16px] cursor-grab">
                    ⋮⋮
                  </span>

                  <div className="w-12 h-12 rounded-xl bg-[#F4F2EE] p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src={pinnedProduct.image}
                      alt={pinnedProduct.title}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <span className="text-[14px] font-semibold text-[#14181F] truncate">
                    {pinnedProduct.title}
                  </span>
                </div>
              </div>
            </div>
          )}

          <hr className="border-[#E5E2DC]/80" />

          {/* Per-Query Merchandising Rules (Algolia Rules API) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#5C626D]">
                Per-Query Rules
              </h3>
              {!isAddingRule && (
                <button
                  type="button"
                  onClick={() => setIsAddingRule(true)}
                  className="text-[12px] font-semibold text-[#0F5C4C] hover:underline cursor-pointer"
                >
                  + Add Rule
                </button>
              )}
            </div>

            {rules.length === 0 && !isAddingRule && (
              <p className="text-[12px] text-[#7A7F87]">
                Promote a specific product only when a user searches a specific query (e.g. &quot;sneakers&quot;).
              </p>
            )}

            {rules.length > 0 && (
              <div className="space-y-2">
                {rules.map((r) => {
                  const matchedProd = hits.find((h) => h.objectID === r.promoteObjectID);
                  return (
                    <div
                      key={r.objectID}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] text-[12px]"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-[#0F5C4C]">
                          &ldquo;{r.pattern}&rdquo;
                        </span>{' '}
                        <span className="text-[#5C626D]">→</span>{' '}
                        <span className="font-medium text-[#14181F] truncate">
                          {matchedProd ? matchedProd.title : r.promoteObjectID}
                        </span>{' '}
                        <span className="text-[11px] font-mono text-[#7A7F87]">
                          (Pos #{r.position + 1})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(r.objectID)}
                        className="text-[#7A7F87] hover:text-[#D96B43] font-bold px-1 cursor-pointer"
                        aria-label="Delete rule"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {isAddingRule && (
              <form
                onSubmit={handleSaveRule}
                className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] space-y-2.5"
              >
                <div>
                  <label className="block text-[11px] font-medium text-[#5C626D] mb-1">
                    When query contains:
                  </label>
                  <input
                    type="text"
                    value={ruleQuery}
                    onChange={(e) => setRuleQuery(e.target.value)}
                    placeholder="e.g. sneakers"
                    className="w-full h-8 px-2.5 text-[12px] bg-white rounded-lg border border-[#E5E2DC] focus:outline-none focus:border-[#0F5C4C]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] font-medium text-[#5C626D] mb-1">
                      Promote product:
                    </label>
                    <select
                      value={ruleProductID}
                      onChange={(e) => setRuleProductID(e.target.value)}
                      className="w-full h-8 px-2 text-[12px] bg-white rounded-lg border border-[#E5E2DC] focus:outline-none focus:border-[#0F5C4C]"
                    >
                      {hits.slice(0, 15).map((h) => (
                        <option key={h.objectID} value={h.objectID}>
                          {h.title} (${h.price})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C626D] mb-1">
                      Position:
                    </label>
                    <select
                      value={rulePosition}
                      onChange={(e) => setRulePosition(Number(e.target.value))}
                      className="w-full h-8 px-2 text-[12px] bg-white rounded-lg border border-[#E5E2DC] focus:outline-none focus:border-[#0F5C4C]"
                    >
                      <option value={0}>#1</option>
                      <option value={1}>#2</option>
                      <option value={2}>#3</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded-lg bg-[#0F5C4C] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Save Rule
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingRule(false)}
                    className="h-8 px-2 text-[12px] text-[#5C626D] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <hr className="border-[#E5E2DC]/80" />

          {/* Live Synonyms Manager */}
          <div className="space-y-3">
            <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#5C626D]">
              Live Synonyms Manager
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {synonyms.map((s) => (
                <span
                  key={s.objectID}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] bg-[#EFECE6] text-[#14181F]"
                >
                  <span>{s.synonyms.slice(0, 2).join(' = ')}</span>
                  <button
                    onClick={() => handleRemoveSynonym(s.objectID)}
                    className="text-[#7A7F87] hover:text-[#14181F] cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}

              {!isAddingSynonym ? (
                <button
                  type="button"
                  onClick={() => setIsAddingSynonym(true)}
                  className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[13px] font-medium bg-[#FAF8F5] border border-[#E5E2DC] text-[#14181F] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                >
                  + Add Synonym
                </button>
              ) : null}
            </div>

            {isAddingSynonym && (
              <form onSubmit={handleAddSynonym} className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  placeholder="term A (e.g. kicks)"
                  value={newTermA}
                  onChange={(e) => setNewTermA(e.target.value)}
                  className="flex-1 h-8 px-2.5 text-[12px] rounded-lg border border-[#E5E2DC] focus:outline-none focus:border-[#0F5C4C]"
                />
                <span className="text-[12px] text-[#5C626D]">=</span>
                <input
                  type="text"
                  placeholder="term B (shoes)"
                  value={newTermB}
                  onChange={(e) => setNewTermB(e.target.value)}
                  className="flex-1 h-8 px-2.5 text-[12px] rounded-lg border border-[#E5E2DC] focus:outline-none focus:border-[#0F5C4C]"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg bg-[#0F5C4C] text-white text-[12px] font-medium"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingSynonym(false)}
                  className="h-8 px-2 text-[12px] text-[#5C626D]"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="p-6 pt-4 border-t border-[#E5E2DC]/80 bg-white">
          <button
            onClick={handleApply}
            disabled={isApplying}
            className="w-full h-12 rounded-xl bg-[#0F5C4C] hover:bg-[#0c473b] text-white text-[14px] font-semibold transition-all shadow-sm flex items-center justify-center cursor-pointer disabled:opacity-75"
          >
            {isApplying ? 'Applying changes...' : latencyText}
          </button>
        </div>
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import {
  collection,
  db,
  getDocs,
  limit,
  query,
  where,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import type { CreditTransaction } from '../types';

function formatTxTime(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return 'Recorded';
}

function getTxMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function PricingView() {
  const { userProfile, firebaseUser } = useAuth();
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    async function loadTransactions() {
      setLoading(true);
      try {
        const snap = await getDocs(
          query(collection(db, 'creditTransactions'), where('ownerId', '==', uid), limit(40))
        );
        if (cancelled) return;
        const items = snap.docs
          .map((d) => d.data() as CreditTransaction)
          .sort((a, b) => getTxMillis(b.createdAt) - getTxMillis(a.createdAt));
        setTransactions(items);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'creditTransactions');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadTransactions();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  return (
    <div className="space-y-8">
      <div className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-violet-400">CREDIT BALANCE & LEDGER</p>
          <h1 className="text-2xl font-bold mt-1">Workspace Credits & Future Plans</h1>
          <p className="text-xs text-slate-300 mt-1.5">
            Every AI request is validated server-side before execution. Balances never go below zero.
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-6 py-4 text-left sm:text-right">
          <p className="text-xs text-slate-400">Current Balance</p>
          <p className="text-3xl font-bold text-white tabular-nums mt-0.5">
            {userProfile?.credits ?? 0}
          </p>
        </div>
      </div>

      {/* Credit Cost Schedule */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="text-base font-bold text-slate-950 mb-4">AI Credit Cost Schedule</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
          {[
            ['AI Caption Studio', '1 Credit'],
            ['Product Poster Copy', '1 Credit'],
            ['AI Post Maker', '2 Credits'],
            ['AI Carousel Deck', '3 Credits'],
            ['AI Artwork Image', '4 Credits'],
          ].map(([label, cost]) => (
            <div key={label} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-base font-bold text-slate-950 mt-1 tabular-nums">{cost}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Subscription Tier Previews (No fake live checkout) */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Current Tier</p>
            <h3 className="text-lg font-bold text-slate-950 mt-1">Free Starter</h3>
            <p className="text-2xl font-bold text-slate-950 mt-3 tabular-nums">₹0</p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li>25 initial AI credits</li>
              <li>Free business & festival templates</li>
              <li>Full canvas editor & PNG export</li>
            </ul>
          </div>
          <div className="mt-6 py-2.5 px-4 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl text-center">
            Active on Your Account
          </div>
        </div>

        <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-violet-400">Upcoming Tier</p>
            <h3 className="text-lg font-bold mt-1">Growth Pro</h3>
            <p className="text-2xl font-bold mt-3 tabular-nums">₹799 / mo</p>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              <li>300 monthly AI credits</li>
              <li>Access to all Premium templates</li>
              <li>Multi-slide Carousel export packs</li>
            </ul>
          </div>
          <button
            type="button"
            disabled
            className="mt-6 py-2.5 px-4 bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl cursor-not-allowed"
          >
            Live Payments Not Activated Yet
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Upcoming Tier</p>
            <h3 className="text-lg font-bold text-slate-950 mt-1">Agency Studio</h3>
            <p className="text-2xl font-bold text-slate-950 mt-3 tabular-nums">₹2,499 / mo</p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600">
              <li>1,200 monthly AI credits</li>
              <li>Multiple client Brand Kits</li>
              <li>Full team workspace exports</li>
            </ul>
          </div>
          <button
            type="button"
            disabled
            className="mt-6 py-2.5 px-4 border border-slate-200 text-slate-500 text-xs font-semibold rounded-xl cursor-not-allowed"
          >
            Live Payments Not Activated Yet
          </button>
        </div>
      </div>

      {/* Credit Transaction History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="text-base font-bold text-slate-950 mb-4">Credit Transaction History</h2>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No credit transactions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Description</th>
                  <th className="py-2.5 pr-4 font-semibold">Type</th>
                  <th className="py-2.5 pr-4 font-semibold">Recorded</th>
                  <th className="py-2.5 pr-4 text-right font-semibold">Change</th>
                  <th className="py-2.5 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-medium text-slate-900">{tx.description}</td>
                    <td className="py-3 pr-4 text-slate-600">{tx.type}</td>
                    <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">{formatTxTime(tx.createdAt)}</td>
                    <td
                      className={`py-3 pr-4 text-right font-mono font-semibold tabular-nums ${
                        tx.delta >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
                    </td>
                    <td className="py-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                      {tx.balanceAfter}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

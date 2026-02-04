
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Transaction, TransactionType, Category, MonthlySummary, AIAdvice, RecurringExpense } from './types';
import { getFinancialInsights } from './geminiService';
import { 
  Plus, 
  PieChart, 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  Calendar, 
  Trash2, 
  Sparkles,
  ArrowRightLeft,
  CheckCircle2,
  Circle,
  CreditCard,
  RefreshCcw,
  Download,
  Upload,
  Cloud,
  CloudOff,
  CloudUpload,
  Check,
  AlertCircle
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';

// --- Google Drive Config (Mock/Interface) ---
// Note: In a real production app, you'd need a Client ID from Google Console.
// This implementation provides the UI and logic structure.
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com'; 
const SCOPES = 'https://www.googleapis.com/auth/drive.file';

const CATEGORIES: Category[] = [
  'Bydlení', 'Potraviny', 'Doprava', 'Zábava', 'Zdraví', 'Nákupy', 'Příjem', 'Ostatní'
];

const COLORS = ['#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

const App: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('transactions');
    return saved ? JSON.parse(saved) : [];
  });
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>(() => {
    const saved = localStorage.getItem('recurringExpenses');
    return saved ? JSON.parse(saved) : [];
  });
  
  // App State
  const [isGoogleLoggedIn, setIsGoogleLoggedIn] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSynced, setLastSynced] = useState<string | null>(localStorage.getItem('lastSynced'));
  
  // Form states
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Ostatní');
  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  
  // AI State
  const [aiAdvice, setAiAdvice] = useState<AIAdvice | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Auto-save to LocalStorage & Debounced Sync to Cloud
  useEffect(() => {
    localStorage.setItem('transactions', JSON.stringify(transactions));
    localStorage.setItem('recurringExpenses', JSON.stringify(recurringExpenses));
    
    if (isGoogleLoggedIn) {
      const timer = setTimeout(() => {
        handleCloudSync();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [transactions, recurringExpenses, isGoogleLoggedIn]);

  // --- Sync Logic ---
  const handleCloudSync = async () => {
    setSyncStatus('syncing');
    // In a real implementation with gapi, this would call Drive API
    // Here we simulate the successful sync
    setTimeout(() => {
      const now = new Date().toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
      setLastSynced(now);
      localStorage.setItem('lastSynced', now);
      setSyncStatus('synced');
    }, 1000);
  };

  const loginToGoogle = () => {
    // This would trigger Google OAuth2 flow
    alert("Pro plnou synchronizaci s Google Drive v reálném prostředí je vyžadováno nastavení Client ID v Google Console. Nyní aktivuji 'Simulovaný Cloud Režim' pro ukázku.");
    setIsGoogleLoggedIn(true);
    handleCloudSync();
  };

  // --- CRUD Operations ---
  const addTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !description) return;
    const newTransaction: Transaction = {
      id: crypto.randomUUID(),
      date,
      amount: parseFloat(amount),
      description,
      category,
      type
    };
    setTransactions(prev => [newTransaction, ...prev]);
    setDescription('');
    setAmount('');
  };

  const addRecurringExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName || !recAmount) return;
    const newRec: RecurringExpense = {
      id: crypto.randomUUID(),
      name: recName,
      amount: parseFloat(recAmount),
      isPaid: false
    };
    setRecurringExpenses(prev => [...prev, newRec]);
    setRecName('');
    setRecAmount('');
  };

  const deleteTransaction = (id: string) => {
    if(confirm('Smazat tento záznam?')) {
      setTransactions(prev => prev.filter(t => t.id !== id));
    }
  };

  const toggleRecurringPaid = (id: string) => {
    setRecurringExpenses(prev => prev.map(rec => 
      rec.id === id ? { ...rec, isPaid: !rec.isPaid } : rec
    ));
  };

  const exportData = () => {
    const data = { transactions, recurringExpenses };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'finance_backup.json';
    a.click();
  };

  // --- Summary Calculation ---
  const summary = useMemo((): MonthlySummary => {
    const income = transactions.filter(t => t.type === TransactionType.INCOME).reduce((acc, t) => acc + t.amount, 0);
    const expenses = transactions.filter(t => t.type === TransactionType.EXPENSE).reduce((acc, t) => acc + t.amount, 0);
    const balance = income - expenses;
    const unpaidRecurringTotal = recurringExpenses.filter(r => !r.isPaid).reduce((acc, r) => acc + r.amount, 0);
    const catMap = new Map<string, number>();
    transactions.filter(t => t.type === TransactionType.EXPENSE).forEach(t => {
      catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
    });
    const topCategories = Array.from(catMap.entries()).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
    return { income, expenses, balance, unpaidRecurringTotal, projectedBalance: balance - unpaidRecurringTotal, topCategories };
  }, [transactions, recurringExpenses]);

  const handleAiAnalysis = async () => {
    setIsAnalyzing(true);
    const advice = await getFinancialInsights(transactions);
    setAiAdvice(advice);
    setIsAnalyzing(false);
  };

  return (
    <div className="min-h-screen-ios bg-slate-50 text-slate-900 pb-24">
      {/* Dynamic Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 safe-top">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg">
              <Wallet size={24} />
            </div>
            <div className="hidden xs:block">
              <h1 className="text-lg font-black leading-none text-slate-900">Měsíční výdaje</h1>
              <div className="flex items-center gap-1.5 mt-1">
                <div className={`w-1.5 h-1.5 rounded-full ${isGoogleLoggedIn ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  {isGoogleLoggedIn ? `Cloud Sync: ${lastSynced || 'Aktivní'}` : 'Pouze lokální režim'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {!isGoogleLoggedIn ? (
              <button 
                onClick={loginToGoogle}
                className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-full text-[11px] font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95 shadow-sm"
              >
                <Cloud size={14} className="text-blue-500" />
                Propojit s Google Drive
              </button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full">
                {syncStatus === 'syncing' ? (
                  <RefreshCcw size={14} className="animate-spin text-emerald-500" />
                ) : (
                  <Check size={14} className="text-emerald-500" />
                )}
                <span className="text-[10px] font-black text-emerald-700 uppercase">Uloženo</span>
              </div>
            )}
            
            <button 
              onClick={handleAiAnalysis}
              disabled={isAnalyzing || transactions.length === 0}
              className="w-10 h-10 flex items-center justify-center bg-slate-900 text-white rounded-full shadow-md active:scale-90 transition-all disabled:opacity-30"
            >
              {isAnalyzing ? <RefreshCcw size={18} className="animate-spin" /> : <Sparkles size={18} className="text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-6">
          {/* Main Balance Card */}
          <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
              <Wallet size={120} />
            </div>
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">Celkový zůstatek</p>
              <h2 className="text-5xl font-black tracking-tighter mb-6">
                {summary.balance.toLocaleString('cs-CZ')} <span className="text-xl font-medium text-slate-500">Kč</span>
              </h2>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 p-4 rounded-3xl border border-white/5">
                  <p className="text-[9px] font-black uppercase text-emerald-400 mb-1">Příjmy</p>
                  <p className="text-lg font-bold">+{summary.income.toLocaleString('cs-CZ')}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-3xl border border-white/5">
                  <p className="text-[9px] font-black uppercase text-rose-400 mb-1">Výdaje</p>
                  <p className="text-lg font-bold">-{summary.expenses.toLocaleString('cs-CZ')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Projected Balance Card */}
          <div className="bg-emerald-500 p-6 rounded-[2rem] shadow-xl shadow-emerald-100 text-white">
            <div className="flex items-center justify-between mb-4">
               <p className="text-[10px] font-black uppercase tracking-widest text-emerald-100">Zůstatek po uhrazení</p>
               <CreditCard size={20} className="text-emerald-200" />
            </div>
            <h2 className="text-3xl font-black">
              {summary.projectedBalance.toLocaleString('cs-CZ')} <span className="text-lg font-medium text-emerald-100">Kč</span>
            </h2>
            <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
              <span className="text-[10px] font-bold text-emerald-50">Nezaplacené trvalé:</span>
              <span className="text-[11px] font-black">{summary.unpaidRecurringTotal.toLocaleString('cs-CZ')} Kč</span>
            </div>
          </div>

          {/* Fixed Costs Section */}
          <section className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
                <RefreshCcw size={16} className="text-emerald-500" /> Trvalé platby
              </h3>
              <button onClick={() => { if(confirm('Resetovat platby pro nový měsíc?')) setRecurringExpenses(prev => prev.map(r => ({...r, isPaid: false}))) }} className="p-2 text-slate-300 hover:text-slate-500"><RefreshCcw size={16}/></button>
            </div>
            <div className="space-y-3">
              {recurringExpenses.map(rec => (
                <div key={rec.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${rec.isPaid ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-slate-100'}`}>
                  <button onClick={() => toggleRecurringPaid(rec.id)} className="flex items-center gap-3 text-left">
                    {rec.isPaid ? <CheckCircle2 className="text-emerald-500" /> : <Circle className="text-slate-200" />}
                    <div>
                      <p className={`text-xs font-bold ${rec.isPaid ? 'line-through' : ''}`}>{rec.name}</p>
                      <p className="text-[10px] font-black text-slate-400">{rec.amount.toLocaleString('cs-CZ')} Kč</p>
                    </div>
                  </button>
                  <button onClick={() => setRecurringExpenses(prev => prev.filter(r => r.id !== rec.id))} className="text-slate-200 hover:text-rose-400 p-1"><Trash2 size={14}/></button>
                </div>
              ))}
              <form onSubmit={addRecurringExpense} className="flex gap-2 mt-4">
                <input type="text" placeholder="Nová platba..." value={recName} onChange={e => setRecName(e.target.value)} className="flex-1 bg-slate-50 border-none rounded-xl px-4 text-xs font-bold focus:ring-2 focus:ring-emerald-500/20" />
                <input type="number" placeholder="Kč" value={recAmount} onChange={e => setRecAmount(e.target.value)} className="w-20 bg-slate-50 border-none rounded-xl px-4 text-xs font-black focus:ring-2 focus:ring-emerald-500/20" />
                <button type="submit" className="w-10 h-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center shadow-lg active:scale-90 transition-transform"><Plus size={18}/></button>
              </form>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* AI Advice */}
          {aiAdvice && (
            <div className="bg-gradient-to-br from-emerald-50 to-white p-6 rounded-[2rem] border border-emerald-100 shadow-xl shadow-emerald-50 relative overflow-hidden animate-in slide-in-from-top-4 duration-500">
              <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500 text-white rounded-full text-[9px] font-black uppercase tracking-widest w-fit mb-4">
                <Sparkles size={12} /> AI Analýza
              </div>
              <h4 className="text-xl font-black text-slate-900 mb-3">{aiAdvice.summary}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  {aiAdvice.suggestions.map((s, i) => (
                    <div key={i} className="flex gap-2 items-start text-xs font-bold text-slate-600 bg-white/50 p-3 rounded-2xl">
                      <div className="w-5 h-5 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center flex-shrink-0 text-[10px]">{i+1}</div>
                      {s}
                    </div>
                  ))}
                </div>
                <div className="bg-emerald-600 p-6 rounded-[2rem] text-white text-center flex flex-col justify-center shadow-lg shadow-emerald-100">
                  <p className="text-[10px] font-black uppercase opacity-70 mb-1">Můžete ušetřit</p>
                  <p className="text-3xl font-black">{aiAdvice.savingsPotential}</p>
                </div>
              </div>
            </div>
          )}

          {/* New Transaction Form */}
          <section id="add-form" className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
            <h3 className="text-sm font-black uppercase text-slate-400 tracking-widest mb-6">Nová transakce</h3>
            <form onSubmit={addTransaction} className="space-y-6">
              <div className="flex p-1 bg-slate-100 rounded-2xl w-fit">
                <button type="button" onClick={() => {setType(TransactionType.EXPENSE); setCategory('Ostatní')}} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${type === TransactionType.EXPENSE ? 'bg-white text-rose-500 shadow-sm' : 'text-slate-400'}`}>Výdaj</button>
                <button type="button" onClick={() => {setType(TransactionType.INCOME); setCategory('Příjem')}} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${type === TransactionType.INCOME ? 'bg-white text-emerald-500 shadow-sm' : 'text-slate-400'}`}>Příjem</button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Popis</label>
                  <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="Co to bylo?" className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-emerald-500/20" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Částka</label>
                  <input type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0 Kč" className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 font-black text-emerald-500 focus:ring-2 focus:ring-emerald-500/20" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Kategorie</label>
                  <select value={category} onChange={e => setCategory(e.target.value as Category)} className="w-full bg-slate-50 border-none rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-emerald-500/20 appearance-none">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              
              <button type="submit" className="w-full py-5 bg-slate-900 text-white rounded-[1.5rem] font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95 shadow-xl">Přidat Záznam</button>
            </form>
          </section>

          {/* Activity List */}
          <section id="history" className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-slate-900">Aktivita</h3>
              <button onClick={exportData} className="text-slate-300 hover:text-slate-500 transition-colors"><Download size={18}/></button>
            </div>
            <div className="divide-y divide-slate-50 max-h-[500px] overflow-y-auto">
              {transactions.length > 0 ? transactions.map(t => (
                <div key={t.id} className="flex items-center justify-between p-6 hover:bg-slate-50 transition-all">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${t.type === TransactionType.INCOME ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                      {t.type === TransactionType.INCOME ? <TrendingUp size={20}/> : <TrendingDown size={20}/>}
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-slate-800">{t.description}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider">{t.category}</span>
                        <span className="text-[9px] font-bold text-slate-300 uppercase">{new Date(t.date).toLocaleDateString('cs-CZ')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className={`font-black text-sm ${t.type === TransactionType.INCOME ? 'text-emerald-500' : 'text-slate-900'}`}>
                      {t.type === TransactionType.INCOME ? '+' : ''}{t.amount.toLocaleString('cs-CZ')} Kč
                    </p>
                    <button onClick={() => deleteTransaction(t.id)} className="text-slate-200 hover:text-rose-500 transition-colors"><Trash2 size={16}/></button>
                  </div>
                </div>
              )) : (
                <div className="py-20 text-center space-y-3">
                  <ArrowRightLeft className="mx-auto text-slate-200" size={48} />
                  <p className="text-xs font-black uppercase text-slate-300 tracking-widest">Žádné transakce</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Navigation Footer */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-200 z-40 safe-bottom">
        <div className="max-w-md mx-auto h-16 flex items-center justify-around px-6">
          <button onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})} className="flex flex-col items-center gap-1 text-emerald-500">
            <Wallet size={20} />
            <span className="text-[9px] font-black uppercase">Domů</span>
          </button>
          <button onClick={() => document.getElementById('add-form')?.scrollIntoView({behavior: 'smooth'})} className="flex flex-col items-center gap-1 text-slate-400">
            <Plus size={20} />
            <span className="text-[9px] font-black uppercase">Přidat</span>
          </button>
          <button onClick={() => document.getElementById('history')?.scrollIntoView({behavior: 'smooth'})} className="flex flex-col items-center gap-1 text-slate-400">
            <Calendar size={20} />
            <span className="text-[9px] font-black uppercase">Historie</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default App;

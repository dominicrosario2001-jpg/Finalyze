import { useState, useCallback, useEffect, useMemo } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "motion/react";
import { 
  Upload, 
  FileText, 
  Search, 
  AlertCircle, 
  TrendingUp, 
  CheckCircle2, 
  Loader2, 
  Trash2,
  Receipt,
  Calendar,
  Store,
  DollarSign,
  PieChart as PieChartIcon,
  Info,
  LayoutDashboard,
  Wallet,
  RefreshCcw,
  Plus,
  Settings2,
  ArrowRight,
  X,
  Lock,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";
import { analyzeBills, type AnalysisResult } from "@/src/lib/gemini";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Toaster, toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend,
  AreaChart,
  Area
} from "recharts";

type Category = "Food" | "Shopping" | "Health" | "Utilities" | "Travel" | "Subscriptions" | "Other";

interface Budget {
  category: Category;
  limit: number;
}

const DEFAULT_BUDGETS: Budget[] = [
  { category: "Food", limit: 500 },
  { category: "Shopping", limit: 300 },
  { category: "Health", limit: 200 },
  { category: "Utilities", limit: 400 },
  { category: "Travel", limit: 300 },
  { category: "Subscriptions", limit: 100 },
  { category: "Other", limit: 200 },
];

const COLORS = ["#3b82f6", "#f97316", "#22c55e", "#a855f7", "#06b6d4", "#ec4899", "#64748b"];

export default function App() {
  const [inputText, setInputText] = useState("");
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"analyze" | "dashboard" | "budgets">("analyze");
  const [budgets, setBudgets] = useState<Budget[]>(() => {
    const saved = localStorage.getItem("finalyze_budgets");
    return saved ? JSON.parse(saved) : DEFAULT_BUDGETS;
  });

  useEffect(() => {
    localStorage.setItem("finalyze_budgets", JSON.stringify(budgets));
  }, [budgets]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    acceptedFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setFiles(prev => [...prev, { file, preview: reader.result as string }]);
      };
      reader.readAsDataURL(file);
    });
    setInputText("");
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'],
      'application/pdf': ['.pdf']
    },
    multiple: true
  } as any);

  const handleAnalyze = async () => {
    if (!inputText && files.length === 0) {
      toast.error("Please provide bill text or upload images/PDFs.");
      return;
    }

    setIsAnalyzing(true);
    setResult(null);

    try {
      let contents: (string | { data: string; mimeType: string })[] = [];

      if (files.length > 0) {
        // Calculate total size
        const totalSize = files.reduce((acc, f) => acc + f.file.size, 0);
        const MAX_SIZE = 4 * 1024 * 1024; // 4MB limit for Vercel

        if (totalSize > MAX_SIZE) {
          toast.error("Total file size is too large.", {
            description: "Please upload smaller files or fewer documents. (Max 4MB total)",
            duration: 6000
          });
          setIsAnalyzing(false);
          return;
        }

        contents = files
          .filter(f => f.preview && f.preview.includes(","))
          .map(f => ({
            data: f.preview.split(",")[1],
            mimeType: f.file.type || (f.file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg")
          }));

        if (contents.length === 0) {
          toast.error("No valid file data found. Please try re-uploading.");
          setIsAnalyzing(false);
          return;
        }
      } else {
        contents = [inputText];
      }

      const analysis = await analyzeBills(contents);
      setResult(analysis);
      toast.success("Analysis complete!");
      setActiveTab("dashboard");
    } catch (error: any) {
      console.error(error);
      const errorMessage = error?.message || "An unknown error occurred";
      
      if (errorMessage.includes("no pages") || errorMessage.includes("password")) {
        toast.error("Analysis failed. This document might be password-protected or corrupted.", {
          description: "Please ensure the file is not encrypted and try again.",
          duration: 5000,
        });
      } else if (errorMessage.includes("413") || errorMessage.includes("too large")) {
        toast.error("Files are too large for processing.", {
          description: "Try uploading one document at a time or reducing file size.",
          duration: 5000,
        });
      } else if (errorMessage.includes("504") || errorMessage.includes("timeout")) {
        toast.error("Analysis timed out.", {
          description: "The document is too complex or the server is busy. Try a simpler document.",
          duration: 5000,
        });
      } else {
        toast.error("Analysis Failed", {
          description: errorMessage,
          duration: 5000,
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const clearAll = () => {
    setInputText("");
    setFiles([]);
    setResult(null);
    setActiveTab("analyze");
  };

  const chartData = useMemo(() => {
    if (!result) return [];
    const categoryTotals: Record<string, number> = {};
    result.items.forEach(item => {
      const amount = parseFloat(item.amount.replace(/[^0-9.]/g, "")) || 0;
      categoryTotals[item.category] = (categoryTotals[item.category] || 0) + amount;
    });
    return Object.entries(categoryTotals).map(([name, value]) => ({ name, value }));
  }, [result]);

  const budgetProgress = useMemo(() => {
    if (!result) return budgets.map(b => ({ ...b, spent: 0 }));
    return budgets.map(budget => {
      const spent = result.items
        .filter(item => item.category === budget.category)
        .reduce((acc, item) => acc + (parseFloat(item.amount.replace(/[^0-9.]/g, "")) || 0), 0);
      return { ...budget, spent };
    });
  }, [result, budgets]);

  const updateBudget = (category: Category, limit: number) => {
    setBudgets(prev => prev.map(b => b.category === category ? { ...b, limit } : b));
    toast.success(`Updated ${category} budget`);
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      Food: "bg-orange-100 text-orange-700 border-orange-200",
      Shopping: "bg-blue-100 text-blue-700 border-blue-200",
      Health: "bg-green-100 text-green-700 border-green-200",
      Utilities: "bg-purple-100 text-purple-700 border-purple-200",
      Travel: "bg-cyan-100 text-cyan-700 border-cyan-200",
      Subscriptions: "bg-pink-100 text-pink-700 border-pink-200",
      Other: "bg-slate-100 text-slate-700 border-slate-200",
    };
    return colors[category] || colors.Other;
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] font-sans text-slate-900 selection:bg-blue-100">
      <Toaster position="top-center" richColors />
      
      {/* Sidebar / Navigation */}
      <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 sm:bottom-auto sm:top-6 sm:left-auto sm:right-8 sm:translate-x-0">
        <nav className="flex items-center gap-1 rounded-full border border-slate-200/60 bg-white/90 p-1.5 shadow-2xl backdrop-blur-xl">
          <Button 
            variant={activeTab === "analyze" ? "default" : "ghost"} 
            size="sm" 
            className={`rounded-full transition-all ${activeTab === "analyze" ? "bg-slate-900 shadow-lg shadow-slate-200" : "text-slate-500 hover:text-slate-900"}`}
            onClick={() => setActiveTab("analyze")}
          >
            <Search className="mr-2 h-4 w-4" />
            Analyze
          </Button>
          <Button 
            variant={activeTab === "dashboard" ? "default" : "ghost"} 
            size="sm" 
            className={`rounded-full transition-all ${activeTab === "dashboard" ? "bg-slate-900 shadow-lg shadow-slate-200" : "text-slate-500 hover:text-slate-900"}`}
            onClick={() => setActiveTab("dashboard")}
            disabled={!result}
          >
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Dashboard
          </Button>
          <Button 
            variant={activeTab === "budgets" ? "default" : "ghost"} 
            size="sm" 
            className={`rounded-full transition-all ${activeTab === "budgets" ? "bg-slate-900 shadow-lg shadow-slate-200" : "text-slate-500 hover:text-slate-900"}`}
            onClick={() => setActiveTab("budgets")}
          >
            <Wallet className="mr-2 h-4 w-4" />
            Budgets
          </Button>
        </nav>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-lg shadow-slate-200">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900">Finalyze</h1>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-blue-600">AI Intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1 sm:flex">
              <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Secure Processing</span>
            </div>
            <Button variant="ghost" size="sm" onClick={clearAll} className="h-8 rounded-full text-slate-500 hover:bg-slate-100">
              <RefreshCcw className="mr-2 h-3 w-3" />
              Reset
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 pb-32 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {activeTab === "analyze" && (
            <motion.div 
              key="analyze"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid gap-8 lg:grid-cols-12"
            >
              {/* Left Column: Input */}
              <div className="space-y-6 lg:col-span-5">
                <div className="mb-8">
                  <h2 className="text-4xl font-black tracking-tight text-slate-900">Smart Analysis</h2>
                  <p className="mt-2 text-slate-500">Upload your bills and let our AI handle the rest.</p>
                </div>

                <Card className="overflow-hidden border-none shadow-2xl shadow-slate-200/50">
                  <CardContent className="space-y-6 p-6">
                    <div 
                      {...getRootProps()} 
                      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 transition-all ${
                        isDragActive ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <input {...getInputProps()} />
                      <div className="flex flex-col items-center text-center">
                        <div className="mb-4 rounded-2xl bg-slate-900 p-4 text-white shadow-xl shadow-slate-200">
                          <Upload className="h-8 w-8" />
                        </div>
                        <p className="text-lg font-bold text-slate-900">
                          {isDragActive ? "Drop files here" : "Upload Documents"}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">PDF, JPG, PNG (Multiple allowed)</p>
                      </div>
                    </div>

                    {files.length > 0 && (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {files.map((f, i) => (
                          <div key={i} className="group relative aspect-square overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm transition-all hover:shadow-md">
                            {f.file.type.startsWith("image/") ? (
                              <img src={f.preview} alt="Preview" className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center p-2">
                                <FileText className="h-8 w-8 text-slate-300" />
                                <span className="mt-1 truncate text-[9px] font-bold uppercase tracking-wider text-slate-400">{f.file.name}</span>
                              </div>
                            )}
                            <button 
                              onClick={() => removeFile(i)}
                              className="absolute top-1.5 right-1.5 rounded-full bg-slate-900/80 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        <div 
                          {...getRootProps()} 
                          className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 transition-all hover:border-slate-900 hover:bg-slate-50"
                        >
                          <Plus className="h-6 w-6 text-slate-300" />
                        </div>
                      </div>
                    )}

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-slate-100" />
                      </div>
                      <div className="relative flex justify-center text-[9px] font-black uppercase tracking-[0.3em]">
                        <span className="bg-white px-4 text-slate-300">Or Paste Text</span>
                      </div>
                    </div>

                    <Textarea 
                      placeholder="Paste bill details or raw text here..." 
                      className="min-h-[140px] resize-none rounded-2xl border-slate-100 bg-slate-50/50 p-4 text-sm focus:bg-white focus:ring-slate-900"
                      value={inputText}
                      onChange={(e) => {
                        setInputText(e.target.value);
                        if (e.target.value) setFiles([]);
                      }}
                    />

                    <Button 
                      className="h-14 w-full rounded-2xl bg-slate-900 text-lg font-black shadow-xl shadow-slate-200 transition-all hover:scale-[1.01] hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50" 
                      onClick={handleAnalyze}
                      disabled={isAnalyzing}
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="mr-3 h-6 w-6 animate-spin" />
                          Analyzing Data...
                        </>
                      ) : (
                        <>
                          <Zap className="mr-3 h-6 w-6 text-yellow-400 fill-yellow-400" />
                          Start Intelligence
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>

                <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
                  <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Privacy Guaranteed</p>
                    <p className="text-[10px] text-slate-400">Your documents are processed securely and never stored.</p>
                  </div>
                </div>
              </div>

              {/* Right Column: Bento Grid */}
              <div className="lg:col-span-7">
                <div className="grid h-full grid-cols-2 gap-6">
                  <div className="space-y-6">
                    <Card className="group relative h-64 overflow-hidden border-none bg-slate-900 text-white shadow-2xl">
                      <div className="absolute -right-4 -top-4 h-32 w-32 rounded-full bg-blue-500/20 blur-3xl transition-all group-hover:bg-blue-500/40" />
                      <CardHeader>
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white">
                          <TrendingUp className="h-6 w-6" />
                        </div>
                        <CardTitle className="mt-4 text-2xl font-black">Trend Analysis</CardTitle>
                        <CardDescription className="text-slate-400">Visualize your spending patterns over time with AI-driven insights.</CardDescription>
                      </CardHeader>
                    </Card>
                    <Card className="h-80 border-none bg-white shadow-xl shadow-slate-200/50 transition-all hover:shadow-2xl">
                      <CardHeader>
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
                          <PieChartIcon className="h-6 w-6" />
                        </div>
                        <CardTitle className="mt-4 text-xl font-black">Smart Categories</CardTitle>
                        <CardDescription>Automatic categorization of every line item for perfect organization.</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full w-[70%] bg-blue-500" />
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full w-[40%] bg-orange-500" />
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full w-[20%] bg-green-500" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="mt-12 space-y-6">
                    <Card className="h-80 border-none bg-white shadow-xl shadow-slate-200/50 transition-all hover:shadow-2xl">
                      <CardHeader>
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                          <RefreshCcw className="h-6 w-6" />
                        </div>
                        <CardTitle className="mt-4 text-xl font-black">Subscription Audit</CardTitle>
                        <CardDescription>Identify hidden recurring payments and save money on unused services.</CardDescription>
                      </CardHeader>
                      <CardContent className="flex justify-center">
                        <div className="relative h-24 w-24">
                          <div className="absolute inset-0 rounded-full border-4 border-purple-100" />
                          <div className="absolute inset-0 rounded-full border-4 border-purple-600 border-t-transparent animate-spin-slow" />
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="h-64 border-none bg-blue-600 text-white shadow-2xl shadow-blue-200">
                      <CardHeader>
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-white">
                          <Wallet className="h-6 w-6" />
                        </div>
                        <CardTitle className="mt-4 text-2xl font-black">Budget Control</CardTitle>
                        <CardDescription className="text-blue-100">Set limits and receive real-time alerts for every category.</CardDescription>
                      </CardHeader>
                    </Card>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "dashboard" && result && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-8"
            >
              {/* Summary Stats */}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-none shadow-sm transition-all hover:shadow-md">
                  <CardContent className="flex items-center gap-4 p-6">
                    <div className="rounded-2xl bg-blue-50 p-4 text-blue-600">
                      <Store className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Main Merchant</p>
                      <p className="text-lg font-black text-slate-900">{result.summary.merchant}</p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-sm transition-all hover:shadow-md">
                  <CardContent className="flex items-center gap-4 p-6">
                    <div className="rounded-2xl bg-purple-50 p-4 text-purple-600">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Analysis Date</p>
                      <p className="text-lg font-black text-slate-900">{result.summary.date}</p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-sm transition-all hover:shadow-md">
                  <CardContent className="flex items-center gap-4 p-6">
                    <div className="rounded-2xl bg-orange-50 p-4 text-orange-600">
                      <PieChartIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Items</p>
                      <p className="text-lg font-black text-slate-900">{result.items.length}</p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-none bg-slate-900 text-white shadow-2xl shadow-slate-200">
                  <CardContent className="flex items-center gap-4 p-6">
                    <div className="rounded-2xl bg-white/10 p-4 text-white">
                      <DollarSign className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Amount</p>
                      <p className="text-2xl font-black">{result.summary.total_amount}</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-8 lg:grid-cols-12">
                {/* Main Content Area */}
                <div className="space-y-8 lg:col-span-8">
                  {/* Trend Chart */}
                  <Card className="border-none shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-lg font-black">Spending Trend</CardTitle>
                        <CardDescription>Monthly spending overview across all documents.</CardDescription>
                      </div>
                      <div className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-green-700">
                        <TrendingUp className="h-4 w-4" />
                        <span className="text-xs font-bold">AI Generated</span>
                      </div>
                    </CardHeader>
                    <CardContent className="h-[350px] pt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={result.monthly_trend}>
                          <defs>
                            <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0f172a" stopOpacity={0.1}/>
                              <stop offset="95%" stopColor="#0f172a" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <XAxis 
                            dataKey="month" 
                            fontSize={10} 
                            fontWeight="bold" 
                            axisLine={false} 
                            tickLine={false}
                            tick={{ fill: '#64748b' }}
                          />
                          <YAxis 
                            fontSize={10} 
                            fontWeight="bold" 
                            axisLine={false} 
                            tickLine={false}
                            tick={{ fill: '#64748b' }}
                            tickFormatter={(value) => `$${value}`}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              borderRadius: '16px', 
                              border: 'none', 
                              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                              fontWeight: 'bold'
                            }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="amount" 
                            stroke="#0f172a" 
                            strokeWidth={3}
                            fillOpacity={1} 
                            fill="url(#colorAmount)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <div className="grid gap-8 md:grid-cols-2">
                    <Card className="border-none shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-base font-black">Category Breakdown</CardTitle>
                      </CardHeader>
                      <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={chartData}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={80}
                              paddingAngle={8}
                              dataKey="value"
                            >
                              {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip 
                              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            />
                            <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }}/>
                          </PieChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-base font-black">Spending Intensity</CardTitle>
                      </CardHeader>
                      <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartData}>
                            <XAxis dataKey="name" fontSize={10} fontWeight="bold" axisLine={false} tickLine={false} />
                            <YAxis fontSize={10} fontWeight="bold" axisLine={false} tickLine={false} />
                            <Tooltip 
                              cursor={{ fill: '#f1f5f9' }}
                              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                              {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Recurring Payments */}
                  <Card className="border-none shadow-sm">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-lg font-black">
                          <RefreshCcw className="h-5 w-5 text-purple-600" />
                          Recurring Subscriptions
                        </CardTitle>
                        <Badge variant="secondary" className="bg-purple-50 font-bold text-purple-700">
                          {result.recurring_payments.length} Detected
                        </Badge>
                      </div>
                      <CardDescription>AI-identified regular monthly charges and subscriptions.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {result.recurring_payments.map((sub, i) => (
                          <div key={i} className="flex flex-col rounded-2xl border border-slate-100 bg-slate-50/50 p-5 transition-all hover:border-purple-200 hover:bg-white hover:shadow-md">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{sub.estimated_frequency}</span>
                            <span className="mt-1 font-black text-slate-900">{sub.merchant}</span>
                            <span className="mt-3 text-xl font-black text-purple-600">{sub.amount}</span>
                          </div>
                        ))}
                        {result.recurring_payments.length === 0 && (
                          <div className="col-span-full py-12 text-center text-slate-400 italic">
                            No recurring payments detected.
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Line Items Table */}
                  <Card className="border-none shadow-sm overflow-hidden">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg font-black">Transaction History</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <ScrollArea className="h-[450px]">
                        <Table>
                          <TableHeader className="bg-slate-50 sticky top-0 z-10">
                            <TableRow>
                              <TableHead className="font-black text-[10px] uppercase tracking-widest">Description</TableHead>
                              <TableHead className="font-black text-[10px] uppercase tracking-widest">Category</TableHead>
                              <TableHead className="text-right font-black text-[10px] uppercase tracking-widest">Amount</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {result.items.map((item, idx) => (
                              <TableRow key={idx} className="hover:bg-slate-50/50 transition-colors">
                                <TableCell className="font-bold text-slate-700">{item.name}</TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={`rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-wider ${getCategoryColor(item.category)}`}>
                                    {item.category}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right font-mono font-black text-slate-900">{item.amount}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>

                {/* Right Column: Insights & Explanation */}
                <div className="space-y-8 lg:col-span-4">
                  <Card className="border-none bg-slate-900 text-white shadow-2xl">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg font-black">
                        <Zap className="h-5 w-5 text-yellow-400 fill-yellow-400" />
                        AI Intelligence
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-slate-300 font-medium">
                        {result.simple_explanation}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-none shadow-sm">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg font-black text-red-600">
                        <AlertCircle className="h-5 w-5" />
                        Anomalies Detected
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-4">
                        {result.issues.map((issue, idx) => (
                          <li key={idx} className="flex gap-4 rounded-xl bg-red-50/50 p-3 text-sm font-medium text-slate-700">
                            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-red-500 shadow-lg shadow-red-200" />
                            {issue}
                          </li>
                        ))}
                        {result.issues.length === 0 && (
                          <li className="text-center py-8 text-sm text-slate-400 italic">No anomalies detected.</li>
                        )}
                      </ul>
                    </CardContent>
                  </Card>

                  <Card className="border-none shadow-sm">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg font-black text-green-600">
                        <TrendingUp className="h-5 w-5" />
                        Strategic Insights
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-4">
                        {result.insights.map((insight, idx) => (
                          <li key={idx} className="flex gap-4 rounded-xl bg-green-50/50 p-3 text-sm font-medium text-slate-700">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                            {insight}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>

                  <div className="rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-8 text-white shadow-2xl shadow-blue-200">
                    <h3 className="text-xl font-black">Ready to Save?</h3>
                    <p className="mt-2 text-sm text-blue-100">Our AI suggests you could save up to 15% by optimizing your subscriptions.</p>
                    <Button className="mt-6 w-full rounded-xl bg-white text-blue-700 font-black hover:bg-blue-50">
                      View Optimization Plan
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "budgets" && (
            <motion.div 
              key="budgets"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="mx-auto max-w-4xl space-y-8"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-3xl font-black tracking-tight text-slate-900">Monthly Budgets</h2>
                  <p className="text-slate-500">Track your spending against your goals.</p>
                </div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button className="rounded-full bg-blue-600 shadow-lg shadow-blue-200">
                      <Settings2 className="mr-2 h-4 w-4" />
                      Configure Budgets
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Budget Settings</DialogTitle>
                      <DialogDescription>Set your monthly spending limits for each category.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      {budgets.map((b) => (
                        <div key={b.category} className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor={b.category} className="text-right text-xs font-bold uppercase tracking-wider">
                            {b.category}
                          </Label>
                          <Input
                            id={b.category}
                            type="number"
                            className="col-span-3"
                            value={b.limit}
                            onChange={(e) => updateBudget(b.category, parseFloat(e.target.value) || 0)}
                          />
                        </div>
                      ))}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="grid gap-6">
                {budgetProgress.map((b) => {
                  const percent = Math.min((b.spent / b.limit) * 100, 100);
                  const isOver = b.spent > b.limit;
                  const isNear = b.spent > b.limit * 0.8 && !isOver;

                  return (
                    <Card key={b.category} className={`overflow-hidden border-none shadow-sm transition-all hover:shadow-md ${isOver ? "ring-2 ring-red-500" : ""}`}>
                      <CardContent className="p-6">
                        <div className="mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`rounded-xl p-2.5 ${getCategoryColor(b.category)}`}>
                              <Store className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="font-bold text-slate-900">{b.category}</h3>
                              <p className="text-xs text-slate-400">Monthly Limit: ${b.limit}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`text-lg font-black ${isOver ? "text-red-600" : isNear ? "text-orange-500" : "text-slate-900"}`}>
                              ${b.spent.toFixed(2)}
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Spent so far</p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Progress value={percent} className={`h-3 ${isOver ? "bg-red-100" : isNear ? "bg-orange-100" : "bg-slate-100"}`} />
                          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                            <span className={isOver ? "text-red-600" : isNear ? "text-orange-600" : "text-blue-600"}>
                              {percent.toFixed(0)}% Utilized
                            </span>
                            <span className="text-slate-400">
                              ${Math.max(b.limit - b.spent, 0).toFixed(2)} Remaining
                            </span>
                          </div>
                        </div>
                        {isOver && (
                          <Alert variant="destructive" className="mt-4 border-none bg-red-50 text-red-800">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle className="text-xs font-bold uppercase tracking-wider">Budget Exceeded</AlertTitle>
                            <AlertDescription className="text-xs">
                              You have exceeded your {b.category} budget by ${(b.spent - b.limit).toFixed(2)}.
                            </AlertDescription>
                          </Alert>
                        )}
                        {isNear && (
                          <Alert className="mt-4 border-none bg-orange-50 text-orange-800">
                            <AlertCircle className="h-4 w-4 text-orange-600" />
                            <AlertTitle className="text-xs font-bold uppercase tracking-wider">Budget Warning</AlertTitle>
                            <AlertDescription className="text-xs">
                              You've used over 80% of your {b.category} budget.
                            </AlertDescription>
                          </Alert>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-2 opacity-50">
              <Receipt className="h-5 w-5" />
              <span className="text-sm font-bold tracking-tight">Finalyze Intelligence</span>
            </div>
            <p className="text-xs font-medium text-slate-400">
              &copy; {new Date().getFullYear()} Finalyze AI. Securely processing your financial data.
            </p>
            <div className="flex gap-6">
              <a href="#" className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600">Privacy</a>
              <a href="#" className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600">Terms</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

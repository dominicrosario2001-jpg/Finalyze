export interface AnalysisResult {
  summary: {
    merchant: string;
    date: string;
    total_amount: string;
  };
  items: {
    name: string;
    amount: string;
    category: "Food" | "Shopping" | "Health" | "Utilities" | "Travel" | "Subscriptions" | "Other";
  }[];
  insights: string[];
  issues: string[];
  recurring_payments: {
    merchant: string;
    estimated_frequency: string;
    amount: string;
  }[];
  monthly_trend: {
    month: string;
    amount: number;
  }[];
  simple_explanation: string;
}

export async function analyzeBills(contents: (string | { data: string; mimeType: string })[]): Promise<AnalysisResult> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ contents }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.error || `Server error (${response.status})`;
    throw new Error(message);
  }

  return response.json();
}
